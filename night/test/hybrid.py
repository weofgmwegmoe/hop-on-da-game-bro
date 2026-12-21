"""Run with the semantic venv's python night/test/hybrid.py against the original 10k pilot."""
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
from search import FREE_FLAG, THEME_MASK, Filters, MODES, Search, clean_query, fuse, rules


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
            if price is None or (price == 0 and not (row["flags"] & FREE_FLAG)):
                raise ValueError(f"Unknown price for {i}")
            if price >= f.budget + int(f.inclusive):
                raise ValueError(f"Over budget: {i}")
        if f.exclude and (not row["flags"] & THEME_MASK or not set(aliases).intersection(row["tags"]) or
                          any(tag in row["tags"] for tag in f.exclude)):
            raise ValueError(f"Exclusion violated: {i}")
        if f.players is not None and i not in fits[f.players]:
            raise ValueError(f"Unverified player count: {i}")


def check_boundaries(search):
    # Exercise ties and missing data even if these games never rank in the top 20.
    for i, row in search.rows.items():
        price = row["price"]
        if price is None or (price == 0 and not row["flags"] & FREE_FLAG):
            if search.eligible(i, Filters(budget=3000)):
                raise ValueError(f"Unknown price passed: {i}")
        elif (search.eligible(i, Filters(budget=price)) or
              not search.eligible(i, Filters(budget=price, inclusive=True, adult=True, software=True))):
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
    # Question, expected content, expected constraints, should return hits.
    probes = [
        ("horror games under $15", "horror", Filters(1500), True),
        ("adventure games without horror", "adventure", Filters(inclusive=True, exclude=("Horror",)), True),
        ("multiplayer games for 4 players", "multiplayer", Filters(inclusive=True, players=4), True),
        ("adventure games under $0", "adventure", Filters(0), False),
        ("multiplayer for 4 players under $60 without horror", "multiplayer",
         Filters(6000, False, ("Horror",), 4), True),
        ("adventure without scary and no shooters", "adventure",
         Filters(inclusive=True, exclude=("Horror", "Shooter")), True),
        ("please give me a game", "", Filters(inclusive=True), False),
        ("zxqvplm blorptastic", "zxqvplm blorptastic", Filters(inclusive=True), False),
        ("asdfghjkl", "asdfghjkl", Filters(inclusive=True), False),
    ]
    inputs = questions + [p[0] for p in probes]
    filters, fits, aliases = rules(inputs)
    for (q, terms, expected, _), f in zip(probes, filters[len(cases):], strict=True):
        if f != expected or clean_query(q, f, aliases) != terms:
            raise ValueError(f"Unexpected probe interpretation: {q} {f}")
    example = "please recommend a 3d souls-like game with three friends up to $19.99 each no horror"
    if clean_query(example, Filters(1999, True, ("Horror",), 4), aliases) != "3d souls-like":
        raise ValueError("Lost digits or hyphens, or retained constraints")
    if ([f.budget for f in filters[:30] if f.budget is not None] != [3000, 1500, 1500]
            or [f.players for f in filters[:30] if f.players is not None] != [4]
            or any(f.inclusive for f in filters[:30] if f.budget is not None)
            or 620 in fits[4] or 739630 not in fits[4]):
        raise ValueError("Hard-filter interpretation changed")
    search = Search(table, encoder(), fits, aliases)
    check_boundaries(search)
    scores = {mode: [] for mode in MODES}
    comparisons = {weight: [] for weight in (0.4, 0.5, 0.6)}
    timings = {mode: [] for mode in MODES}
    for mode in MODES:
        search.search("puzzle adventure", mode)  # warm caches before timing
    for n, (q, f) in enumerate(zip(inputs, filters, strict=True)):
        # Rotate which mode runs first to distribute cache effects.
        offset = n % len(MODES)
        for mode in MODES[offset:] + MODES[:offset]:
            start = perf_counter()
            ids = search.search(q, mode, f)
            ms = (perf_counter() - start) * 1000
            check_results(ids, rows, f, fits, aliases)
            if n >= len(cases):
                if bool(ids) != probes[n - len(cases)][3]:
                    raise ValueError(f"Unexpected probe result: {mode} {q} {ids}")
                print(mode, q, len(ids), "passed")
                continue
            result = score(ids, cases[n]["relevant"])
            scores[mode].append(result)
            timings[mode].append(ms)
            print(n + 1, mode, ids, result, round(ms, 2), "ms")
        if n < len(cases):
            lexical, semantic = search.candidates(q, "hybrid", f)
            for weight, results in comparisons.items():
                ids = fuse(lexical, semantic, rows, weight,
                           prose=len(clean_query(q, f, aliases).split()) >= 2)
                check_results(ids, rows, f, fits, aliases)
                results.append(score(ids, cases[n]["relevant"]))
    for weight, results in comparisons.items():
        recall, ndcg, empty = map(mean, zip(*results))
        print(f"Lexical weight {weight} Recall@20 {recall:.2%} NDCG@10 {ndcg:.2%} empty {empty:.2%}")
    for mode in MODES:
        recall, ndcg, empty = map(mean, zip(*scores[mode]))
        times = sorted(timings[mode])
        print(f"{mode} n={len(times)} Recall@20 {recall:.2%} NDCG@10 {ndcg:.2%} "
              f"empty {empty:.2%} mean {mean(times):.2f} ms median {median(times):.2f} ms "
              f"p95 {times[ceil(.95 * len(times)) - 1]:.2f} ms")
    print("M0 full catalog (different pool): 16.67% / 13.91% / 73.33%")


if __name__ == "__main__":
    main()
