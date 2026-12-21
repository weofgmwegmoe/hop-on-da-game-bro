"""One offline paired Chrome pass. Keep request fixtures in a temporary directory."""
from collections import Counter
from gzip import open as gunzip
import json
import os
from pathlib import Path
from statistics import mean
import subprocess
from tempfile import TemporaryDirectory

from staged import CASES, KEYWORDS, Pilot, STAGED, STAGED_SIZE, TEST, score

ARMS = ("10k", "50k", "wide")


def replay(arm, report):
    os.environ.update(HOP_LOCAL_SMOKE="1", HOP_TEST_RANK=arm)
    pilot = Pilot() if arm == "10k" else Pilot(STAGED, STAGED_SIZE)
    counts = Counter()
    metrics = []
    for row, case in zip(report["records"], CASES, strict=True):
        assert row["query"] == case["query"]
        trace = {}
        result = pilot.rank(row["payload"], trace=trace)["ids"] if row.get("payload") else []
        assert result == row["service"], row["query"]
        refs = set(case["relevant"])
        lex, vec, kept_l, kept_v, eligible, fused = (
            refs.intersection(trace.get(k, [])) for k in
            ("_score", "_distance", "lexical", "vector", "eligible", "fusion"))
        raw = lex | vec
        kept = kept_l | kept_v
        rejected = raw.intersection(trace.get("rejected", set()))
        weighted = refs.intersection(result[:20])
        final = refs.intersection(row["ids"][:20])
        stages = dict(refs=refs, lexical=lex, vector=vec, raw=raw,
                      lexicalKept=kept_l, vectorKept=kept_v, hard=rejected,
                      peakOrDepth=raw-kept-rejected, without=kept-eligible,
                      eligible=eligible, fusion=fused, review=weighted, chrome=final)
        for name, ids in stages.items():
            counts[name] += len(ids)
        for name, before, after in (("fusion", eligible, fused), ("review", fused, weighted),
                                    ("chrome", weighted, final)):
            counts[name+"Lost"] += len(before-after)
            counts[name+"Gained"] += len(after-before)
        metrics.append(score(row["ids"], case["relevant"]))
    recall, ndcg, _ = map(mean, zip(*metrics))
    print(arm, dict(counts), recall, ndcg, report["p95"], flush=True)
    trace = {}
    pilot.rank(dict(query="multiplayer for 4 players under $60 without horror",
                    players=4, budget=6000, exclude=["Horror"]), trace=trace)
    print(arm, "fetch/order ms", trace["_score_ms"], trace["_distance_ms"])
    return recall, ndcg, report["p95"]


def main():
    assert __debug__
    reports = {}
    with TemporaryDirectory() as folder:
        for arm in ARMS:
            path = Path(folder) / (arm + ".json")
            env = dict(os.environ, HOP_TEST_50K=str(int(arm != "10k")),
                       HOP_TEST_RANK=arm, HOP_REPORT=str(path), HOP_TEST_NO_PYTHON="")
            subprocess.run(["node", "test/semantic.mjs", "--benchmark"], cwd=TEST.parent,
                           env=env, check=True)
            reports[arm] = json.loads(path.read_text(encoding="utf8"))
    base, old, new = [replay(a, reports[a]) for a in ARMS]
    with gunzip(TEST.parent / "public/discovery.bin") as stream:
        reviews = {i: (pos or 0, neg or 0) for i, _, pos, neg, *_ in json.load(stream)["rows"]}
    sanity = []
    for q, ids in zip(KEYWORDS, reports["wide"]["probes"], strict=True):
        votes = [reviews.get(i, (0, 0)) for i in ids]
        print(q, votes)
        sanity.append(sum(p+n >= 100 and p >= n for p, n in votes) >= 3)
    print("Popularity check", all(sanity))
    # Five absolute points on each measure vs staged baseline, M5 within rounding.
    assert base[0] >= .32215 and base[1] >= .21405
    assert min(new[i]-old[i] for i in range(2)) >= .05
    assert max(base[2], new[2]) <= 750
    assert all(sanity)


if __name__ == "__main__":
    main()
