"""Offline M7 regression and exact-label benchmark. Run under Python 3.12."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict
import hashlib
import os
from http.client import HTTPConnection
import json
from math import ceil, log10
from pathlib import Path
import sqlite3
from statistics import mean
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Barrier, Thread
from time import perf_counter
from unittest import TestCase

TEST = Path(__file__).resolve().parent
sys.path.insert(0, str(TEST.parent / "semantic"))
from build import DB, HERE, STAGED, STAGED_SIZE, checkpoint_vectors
from server import Pilot, loopback
from search import Eligibility, Filters, rules
from hybrid import check_results, score
import numpy as np
import pyarrow as pa

CASES = json.loads((TEST / "experience.json").read_text(encoding="utf8"))["queries"]
KEYWORDS = "zombie vampire dinosaur pirate cooking detective platform".split()


def checkpoint_test():
    class Synthetic:
        def __init__(self, stop=None):
            self.seen = []
            self.stop = stop

        def embed(self, texts, batch_size):
            for text in texts:
                if len(self.seen) == self.stop:
                    raise InterruptedError
                self.seen.append(text)
                vector = np.zeros(384, dtype=np.float32)
                vector[int(text)] = 1
                yield vector

    data = pa.table({"appid": list(range(1, 18)), "text": list(map(str, reversed(range(17))))})
    with TemporaryDirectory() as folder:
        path = Path(folder) / "resume.sqlite"
        with TestCase().assertRaises(InterruptedError):
            checkpoint_vectors(data, Synthetic(stop=10), path, batch=4)
        model = Synthetic()
        resumed = checkpoint_vectors(data, model, path, batch=4)
        full = checkpoint_vectors(data, Synthetic(), Path(folder) / "full.sqlite", batch=4)
        assert len(model.seen) == 9 and len(resumed) == len(full) == 17 and full.equals(resumed)
        cache = sqlite3.connect(path)
        try:
            ids = [i for i, in cache.execute("SELECT appid FROM vectors ORDER BY appid")]
            assert ids == data["appid"].to_pylist()
        finally:
            cache.close()
    print("Resume OK, 8 committed + 9 recovered, identical embeddings")


def parity(pilot):
    # Use the real browser predicate over every staged title/tag pair and edge cases.
    rows = [(r["title"], r["tags"]) for r in pilot.rows.values()]
    rows.extend([("test", ["Adults Content"]), ("test", ["NSFW"]), ("Video Editor", []),
                 ("test", ["Utilities"]), ("Sex Simulator", ["Software"]), ("Sport", [])])
    script = """
    import {contentAllowed} from './content-policy.js'
    import {readFileSync} from 'node:fs'
    const rows=JSON.parse(readFileSync(0,'utf8'))
    console.log(JSON.stringify(rows.map(([title,tags])=>
      [{},{adult:true},{software:true},{adult:true,software:true}]
       .map(f=>contentAllowed(title,tags,f)))))
    """
    result = subprocess.run(["node", "--input-type=module", "-e", script], cwd=HERE.parent / "public",
                            input=json.dumps(rows), capture_output=True, encoding="utf8", check=True)
    expected = json.loads(result.stdout)
    assert expected[-6:] == [[False, True, False, True]] * 2 + [[False, False, True, True]] * 2 + [
        [False, False, False, True], [True] * 4]
    synthetic = [dict(appid=i, title=title, tags=tags, price=None, flags=0)
                 for i, (title, tags) in enumerate(rows[-6:], 1)]
    for policy, ids, answers in [(pilot.policy, list(pilot.rows), expected[:-6]),
                                 (Eligibility(synthetic), list(range(1, 7)), expected[-6:])]:
        for n, f in enumerate((Filters(), Filters(adult=True), Filters(software=True),
                               Filters(adult=True, software=True))):
            assert policy.allowed(ids, f) == {i for i, js in zip(ids, answers, strict=True) if js[n]}
    # Recompute ordinary two-term fusion on each eligible pool. Opt-in changes rank positions.
    for kind, query in (("adult", "sexual content"), ("software", "video production")):
        pools = []
        for enabled in (False, True):
            flags = {kind: enabled}
            f = Filters(**flags)
            ids = pilot.rank({"query": query, **flags})["ids"]
            ranks = defaultdict(float)
            wide = os.getenv("HOP_TEST_RANK") == "wide" and os.getenv("HOP_LOCAL_SMOKE") == "1"
            for candidates in pilot.candidates(query, "hybrid", f, depth=500 if wide else 100):
                for rank, i in enumerate(candidates, 1):
                    ranks[i] += 0.5 / ((150 if wide else 60) + rank)
            for i in ranks:
                count = pilot.rows[i]["reviews"] or 0
                if wide:
                    ranks[i] *= (1 + min(5, log10(1 + count))) ** 2
                    continue
                ranks[i] *= 1 + min(4, log10(1 + count)) * 0.1
                if count < 10:
                    ranks[i] *= 0.65
            assert ids == sorted(ranks, key=lambda i: (-ranks[i], i))[:200]
            assert all(pilot.eligible(i, f) for i in ids)
            pools.append(set(ranks))
        assert any(not pilot.eligible(i, Filters()) for i in pools[1] - pools[0])
    print("Policy parity OK", len(rows), "rows x 4 settings, opt-in ranking OK")


def concurrency(pilot):
    barrier = Barrier(5, timeout=5)

    class Overlap:
        def rank(self, data):
            barrier.wait()  # A serialized handler cannot pass.
            return pilot.rank(data)

    with loopback() as server:
        server.pilot = Overlap()
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()

        def client(query):
            start = perf_counter()
            conn = HTTPConnection(*server.server_address, timeout=8)
            try:
                conn.request("POST", "/search", json.dumps(dict(query=query)))
                response = conn.getresponse()
                assert response.status == 200 and response.getheader("Content-Type") == "application/json"
                body = json.loads(response.read())
                assert body["size"] == STAGED_SIZE and body["ids"]
                assert all(i in pilot.rows for i in body["ids"])
                return round(1000 * (perf_counter() - start), 2)
            finally:
                conn.close()

        try:
            with ThreadPoolExecutor(5) as pool:
                print("Concurrent HTTP 200 ms", list(pool.map(client, KEYWORDS[:5])))
        finally:
            server.shutdown()
            thread.join()


def integrity(pilot):
    refs = {i for q in CASES for i in q["relevant"]}
    ids = pilot.table.to_arrow()["appid"].to_pylist()
    assert len(ids) == len(set(ids)) == 50_000 and len(refs) == 75 and refs <= set(ids)
    indexes = pilot.table.list_indices()
    assert len(indexes) == 1 and list(indexes[0].columns) == ["text"]
    stats = pilot.table.index_stats(indexes[0].name)
    assert stats.num_indexed_rows == len(ids) and stats.num_unindexed_rows == 0
    print("Unique", len(ids), "references", len(refs), "FTS only", stats)
    print("Database bytes", sum(p.stat().st_size for p in STAGED.rglob("*") if p.is_file()),
          "checkpoint bytes", (HERE / "staged-50k.sqlite").stat().st_size)


def probes(pilot):
    queries = ["horror games under $15", "adventure without scary and no shooters",
               "multiplayer games for 4 players", "multiplayer for 4 players under $60 without horror",
               "adventure games under $0"]
    filters, fits, aliases = rules(queries)
    assert filters == [Filters(1500), Filters(inclusive=True, exclude=("Horror", "Shooter")),
                       Filters(inclusive=True, players=4), Filters(6000, False, ("Horror",), 4), Filters(0)]
    for q, f in zip(queries, filters, strict=True):
        start = perf_counter()
        ids = pilot.rank(dict(query=q, **asdict(f)))["ids"]
        print(q, len(ids), round(1000 * (perf_counter() - start), 2), "ms")
        assert bool(ids) == (f.budget != 0) and len(ids) == len(set(ids))
        for n in range(0, len(ids), 20):
            check_results(ids[n:n+20], pilot.rows, f, fits, aliases)
    print("Hard-filter violations 0")


def held_out_labels():
    # Lock the same 20 labels per frequency tercile before either ranking run.
    import lancedb
    from collections import Counter
    import re

    counts = Counter()
    table = lancedb.connect(str(DB)).open_table("hybrid")
    for tags in table.to_arrow()["tags"].to_pylist():
        counts.update(tags)
    existing = " ".join([q["query"] for q in CASES] + KEYWORDS).lower()
    labels = sorted((count, tag) for tag, count in counts.items()
                    if count >= 10 and re.fullmatch("[a-zA-Z ]+", tag)
                    and tag.lower().rstrip("s") not in existing
                    and not any(word in tag.lower() for word in KEYWORDS))
    selected = []
    for k in range(3):
        band = labels[k*len(labels)//3:(k+1)*len(labels)//3]
        band.sort(key=lambda pair: hashlib.sha256(("M7/" + pair[1]).encode()).digest())
        selected.extend(tag for _, tag in band[:20])
    assert len(set(selected)) == 60
    return selected


def benchmark(pilot, cases, name):
    queries = [q["query"] for q in cases]
    filters, fits, aliases = rules(queries)
    pilot.rank({"query": "puzzle adventure"})
    results, times = [], []
    for case, f in zip(cases, filters, strict=True):
        q = case["query"]
        start = perf_counter()
        ids = pilot.rank(dict(query=q, **asdict(f)))["ids"][:20]
        times.append(1000 * (perf_counter() - start))
        check_results(ids, pilot.rows, f, fits, aliases)
        if not ids:
            print("Empty", name, q)
        results.append(score(ids, case["relevant"]))
    recall, ndcg, empty = map(mean, zip(*results))
    print(f"{pilot.size} {name} n={len(times)} recall {recall:.2%} NDCG {ndcg:.2%} "
          f"empty {empty:.2%} mean {mean(times):.2f} ms P95 {sorted(times)[ceil(.95*len(times))-1]:.2f} ms")


def memory(label):
    if sys.platform == "win32":
        import ctypes as c

        class Counters(c.Structure):
            _fields_ = [("cb", c.c_uint32), ("faults", c.c_uint32), ("peak", c.c_size_t),
                        ("working", c.c_size_t), ("other", c.c_size_t * 6)]

        counters = Counters()
        if not c.windll.psapi.GetProcessMemoryInfo(c.c_void_p(-1), c.byref(counters), c.sizeof(counters)):
            raise c.WinError()
        print(label, "working set bytes", counters.working, "peak", counters.peak)


def run(staged, labels):
    pilot = Pilot(STAGED, STAGED_SIZE) if staged else Pilot()
    memory("Loaded")
    benchmark(pilot, CASES, "frozen service")
    memory("Frozen")
    if staged:
        concurrency(pilot)
        memory("Overlapping")
        probes(pilot)
        memory("Filtered")
        integrity(pilot)
        parity(pilot)
    positives = defaultdict(set)
    for i, row in pilot.rows.items():
        if pilot.eligible(i, Filters()):
            for tag in row["tags"]:
                positives[tag].add(i)
    cases = [dict(query=q, relevant=positives[q]) for q in labels if positives[q]]
    print("No eligible positives", [q for q in labels if not positives[q]])
    benchmark(pilot, cases, "held-out exact tags")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions required")
    if len(sys.argv) == 1:
        checkpoint_test()
        labels = held_out_labels()
        print("Locked labels", labels, flush=True)
        for arm in ("10k", "50k"):
            subprocess.run([sys.executable, "-u", __file__, arm, json.dumps(labels)], check=True)
    else:
        run(sys.argv[1] == "50k", json.loads(sys.argv[2]))
