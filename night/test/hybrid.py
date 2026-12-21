"""Run with the semantic venv's python night/test/hybrid.py after build.py --vectors."""
import hashlib
import json
from math import ceil, log2
from pathlib import Path
from statistics import mean, median
import sys
from time import perf_counter

import lancedb

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "semantic"))
from build import DB, MODEL, SIZE, encoder
from search import Filters, MODES, Search, rules


def score(ids, relevant):
    hits = [i for i, appid in enumerate(ids[:20]) if appid in relevant]
    dcg = sum(1 / log2(i + 2) for i in hits if i < 10)
    ideal = sum(1 / log2(i + 2) for i in range(min(10, len(relevant))))
    return len(hits) / len(relevant), dcg / ideal, not ids


def check_results(ids, rows, f, fits, aliases):
    if len(ids) > 20 or len(set(ids)) != len(ids):
        raise ValueError("Invalid result count or duplicates")
    for i in ids:
        row = rows[i]
        price = row["price"]
        if f.budget is not None:
            if price is None or (price == 0 and not (row["flags"] & 64)):
                raise ValueError(f"Unknown price for {i}")
            if price >= f.budget + int(f.inclusive):
                raise ValueError(f"Over budget: {i}")
        if f.exclude and (row["flags"] < 128 or not aliases.intersection(row["tags"]) or
                          any(tag in row["tags"] for tag in f.exclude)):
            raise ValueError(f"Exclusion violated: {i}")
        if f.players is not None and i not in fits[f.players]:
            raise ValueError(f"Unverified player count: {i}")


def check_boundaries(search):
    # Exercise ties and missing data even if these games never rank in the top 20.
    for i, row in search.rows.items():
        price = row["price"]
        if price is None or (price == 0 and not row["flags"] & 64):
            if search.eligible(i, Filters(budget=3000)):
                raise ValueError(f"Unknown price passed: {i}")
        elif (search.eligible(i, Filters(budget=price)) or
              not search.eligible(i, Filters(budget=price, inclusive=True))):
            raise ValueError(f"Wrong price boundary: {i}")
        if "Horror" in row["tags"] and search.eligible(i, Filters(exclude=("Horror",))):
            raise ValueError(f"Excluded game passed: {i}")
    if search.eligible(620, Filters(players=4)) or not search.eligible(739630, Filters(players=4)):
        raise ValueError("Wrong verified party size")


def main():
    cases = json.loads((HERE / "experience.json").read_text(encoding="utf-8"))["queries"]
    questions = [case["query"] for case in cases]
    references = {i for case in cases for i in case["relevant"]}
    db = lancedb.connect(str(DB))
    table = db.open_table("hybrid")
    pilot = db.open_table("games").to_arrow().sort_by("appid")
    if not table.to_arrow().drop(["vector"]).sort_by("appid").equals(pilot):
        raise ValueError("Metadata differs from M1")
    rows = {r["appid"]: r for r in pilot.to_pylist()}
    if (len(cases) != 30 or len(set(questions)) != 30 or len(references) != 75 or
            len(pilot) != SIZE or len(rows) != SIZE or references - rows.keys()):
        raise ValueError("Unexpected fixture or pilot")
    digest = hashlib.sha256(",".join(map(str, sorted(rows))).encode()).hexdigest()
    print(MODEL, len(rows), "games,", len(references), "references, AppID SHA256", digest)
    print("Missing descriptions", sum(not r["description"] for r in rows.values()))
    directory = DB / "hybrid.lance"
    if {tuple(i.columns) for i in table.list_indices()} != {("text",), ("vector",)}:
        raise ValueError("Missing hybrid index")
    print("Hybrid table bytes", sum(p.stat().st_size for p in directory.rglob("*") if p.is_file()))
    for folder in (directory / "_indices").iterdir():
        files = [p for p in folder.rglob("*") if p.is_file()]
        print("Index files", [p.name for p in files], sum(p.stat().st_size for p in files))

    # Separate probes never enter relevance or latency averages.
    probes = ["horror games under $15", "adventure games without horror",
              "multiplayer games for 4 players", "games under $0"]
    filters, fits, aliases = rules(questions + probes)
    if ([f.budget for f in filters[:30] if f.budget is not None] != [3000, 1500, 1500]
            or [f.players for f in filters[:30] if f.players is not None] != [4]
            or any(f.inclusive for f in filters if f.budget is not None)
            or filters[-4].budget != 1500 or filters[-3].exclude != ("Horror",)
            or filters[-2].players != 4 or filters[-1].budget != 0
            or 620 in fits[4] or 739630 not in fits[4]):
        raise ValueError("Hard-filter interpretation changed")
    search = Search(table, encoder(), fits, aliases)
    check_boundaries(search)
    scores = {mode: [] for mode in MODES}
    timings = {mode: [] for mode in MODES}
    for mode in MODES:
        search.search("puzzle adventure", mode)  # warm caches before timing
    for n, (q, f) in enumerate(zip(questions + probes, filters, strict=True)):
        # Rotate which mode runs first to distribute cache effects.
        offset = n % len(MODES)
        for mode in MODES[offset:] + MODES[:offset]:
            start = perf_counter()
            ids = search.search(q, mode, f)
            ms = (perf_counter() - start) * 1000
            check_results(ids, rows, f, fits, aliases)
            if n >= len(cases):
                if bool(ids) != (f.budget != 0):
                    raise ValueError(f"Unexpected probe result: {mode} {q} {ids}")
                print(mode, q, len(ids), "passed")
                continue
            result = score(ids, cases[n]["relevant"])
            scores[mode].append(result)
            timings[mode].append(ms)
            print(n + 1, mode, ids, result, round(ms, 2), "ms")
    for mode in MODES:
        recall, ndcg, empty = map(mean, zip(*scores[mode]))
        times = sorted(timings[mode])
        print(f"{mode} n={len(times)} Recall@20 {recall:.2%} NDCG@10 {ndcg:.2%} "
              f"empty {empty:.2%} mean {mean(times):.2f} ms median {median(times):.2f} ms "
              f"p95 {times[ceil(.95 * len(times)) - 1]:.2f} ms")
    print("M0 full catalog (different pool): 16.67% / 13.91% / 73.33%")


if __name__ == "__main__":
    main()
