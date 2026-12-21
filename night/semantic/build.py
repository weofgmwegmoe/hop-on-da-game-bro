r"""Build the local pilot. From night/semantic in PowerShell run
    python -m venv .venv
    .\.venv\Scripts\python -m pip install -r requirements.txt
    .\.venv\Scripts\python build.py
Requires the local public/descriptions.bin produced by Import-Descriptions.cmd.
"""
import gzip
import hashlib
import json
from pathlib import Path
from time import perf_counter

import lancedb
from lancedb.index import BTree, FTS
import pyarrow as pa

HERE = Path(__file__).resolve().parent
DB = HERE / "pilot.lancedb"
SIZE = 10_000


def load(name):
    with gzip.open(HERE.parent / "public" / name, "rt", encoding="utf-8") as f:
        return json.load(f)


def by_appid(rows):
    result = {row[0]: row for row in rows}
    if len(result) != len(rows) or any(type(i) is not int or i <= 0 for i in result):
        raise ValueError("Invalid or duplicate AppID")
    return result


def prepare():
    fixture = json.loads((HERE.parent / "test/experience.json").read_text(encoding="utf-8"))
    required = {i for query in fixture["queries"] for i in query["relevant"]}
    catalog = load("games.bin")
    discovery = load("discovery.bin")
    descriptions = load("descriptions.bin")
    if discovery["version"] != 1 or discovery["revision"] != descriptions["revision"]:
        raise ValueError("Check discovery format and description revision")
    games = by_appid(catalog["rows"])
    metadata = by_appid(discovery["rows"])
    excerpts = {int(k): v.strip() for k, v in descriptions["items"].items() if v.strip()}
    if not required or required - games.keys():
        raise ValueError(f"Check frozen references. Missing {sorted(required - games.keys())}")
    if not len(required) <= SIZE <= len(games):
        raise ValueError("Pilot size incompatible with reference or catalog count")

    def reviews(i):
        row = metadata.get(i)
        return row[2] + row[3] if row and row[2] is not None else None

    # Charge references to their review tier. Round cumulative quotas so the
    # total stays exact. Within tiers, sample at equal intervals by excerpt
    # availability and review count, breaking ties independently of file order.
    def order(i):
        return i in excerpts, reviews(i) or 0, hashlib.sha256(str(i).encode()).digest()

    tiers = {n: [] for n in (1000, 100, 10, 1, 0)}
    for i in games:
        count = reviews(i) or 0
        threshold = next(n for n in tiers if count >= n)
        tiers[threshold].append(i)
    selected = set(required)
    population = allocated = 0
    for tier in tiers.values():
        population += len(tier)
        target = round(SIZE * population / len(games))
        pool = sorted((i for i in tier if i not in required), key=order)
        slots = target - allocated - (len(tier) - len(pool))
        if not 0 <= slots <= len(pool):
            raise ValueError("Frozen references incompatible with review quotas")
        for j in range(slots):
            selected.add(pool[(2 * j + 1) * len(pool) // (2 * slots)])
        allocated = target

    rows = []
    for i in sorted(selected):
        _, title, price, flags = games[i]
        keys = metadata[i][1] if i in metadata else []
        tags = [discovery["labels"][k] for k in keys]
        tags.extend(t for bit, t in enumerate(catalog["tags"]) if flags & (1 << bit))
        tags = list(dict.fromkeys(tags))
        description = excerpts.get(i)
        rows.append(dict(appid=i, title=title, price=price, flags=flags,
                         tags=tags, description=description, reviews=reviews(i),
                         text="\n".join(filter(None, [title, ", ".join(tags), description]))))
    print(f"Catalog {catalog['date']}, revision {discovery['revision']}, "
          f"{len(games)} games, {len(fixture['queries'])} queries")
    for name, ids in (("catalog", games), ("pilot", selected)):
        print(name, "description %", round(100 * sum(i in excerpts for i in ids) / len(ids), 2),
              "1000+ reviews %", round(100 * sum((reviews(i) or 0) >= 1000 for i in ids) / len(ids), 2))
    return pa.Table.from_pylist(rows), required


def main():
    start = perf_counter()
    data, required = prepare()
    db = lancedb.connect(str(DB))
    ready = perf_counter()
    table = db.create_table("games", data, mode="overwrite")
    written = perf_counter()
    table.create_index("appid", config=BTree())
    keyed = perf_counter()
    table.create_index("text", config=FTS())
    indexed = perf_counter()

    table = lancedb.connect(str(DB)).open_table("games")
    stored = table.to_arrow().sort_by("appid")
    ids = stored["appid"].to_pylist()
    if len(ids) != SIZE or len(set(ids)) != SIZE or required.difference(ids):
        raise ValueError("Incorrect pilot size, duplicate IDs or missing references")
    if stored.to_pylist() != data.to_pylist():
        raise ValueError("Stored metadata differs from input")
    indices = table.list_indices()
    if {tuple(index.columns) for index in indices} != {("appid",), ("text",)}:
        raise ValueError(f"Unexpected indices {indices}")
    for index in indices:
        stats = table.index_stats(index.name)
        if stats.num_indexed_rows != SIZE or stats.num_unindexed_rows:
            raise ValueError(f"Incomplete index {stats}")
    print(f"{len(set(ids))} unique AppIDs, {len(required)} reference AppIDs verified")
    print("Sorted AppID SHA256", hashlib.sha256(",".join(map(str, ids)).encode()).hexdigest())
    rows = stored.to_pylist()
    for group, subset in (("pilot", rows), ("references", [r for r in rows if r["appid"] in required])):
        print(group, {field: sum(bool(r[field]) for r in subset)
                      for field in ("title", "tags", "description", "reviews")},
              "known prices", sum(r["price"] is not None for r in subset))
    size = sum(p.stat().st_size for p in DB.rglob("*") if p.is_file())
    print(f"{size:,} bytes in {DB}")
    print(f"Prepare {ready-start:.3f}s, write {written-ready:.3f}s, "
          f"AppID index {keyed-written:.3f}s, full-text index {indexed-keyed:.3f}s, "
          f"{SIZE/(indexed-written):,.0f} rows/s indexing, "
          f"total including verification {perf_counter()-start:.3f}s")


if __name__ == "__main__":
    main()
