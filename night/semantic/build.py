"""Offline staged build. Repeat .venv/m2/Scripts/python build.py --staged-50k to resume."""
import gzip
import hashlib
import json
import os
import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from time import perf_counter

os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", LANCEDB_DISABLE_TELEMETRY="1")

import lancedb
from lancedb.index import FTS
import pyarrow as pa

HERE = Path(__file__).resolve().parent
DB = HERE / "pilot.lancedb"
SIZE = 10_000
STAGED = HERE / "staged-50k.lancedb"
STAGED_SIZE = 50_000
MODEL = "BAAI/bge-small-en-v1.5"


def encoder():
    from fastembed import TextEmbedding
    return TextEmbedding(model_name=MODEL, cache_dir=str(HERE / ".venv" / "models"),
                         threads=8, local_files_only=True)


def checkpoint_vectors(data, model, path, batch=32):
    """Commit each encoder batch, binding cached vectors to model, ID and exact input."""
    import numpy as np

    ids = data["appid"].to_pylist()
    texts = data["text"].to_pylist()
    if len(set(ids)) != len(ids) or not all(texts):
        raise ValueError("Duplicate ID or missing document")
    keys = [hashlib.sha256((MODEL + "\0" + t).encode()).digest() for t in texts]
    vectors = np.empty((len(ids), 384), dtype=np.float32)
    with closing(sqlite3.connect(path)) as cache:
        cache.execute("PRAGMA synchronous=FULL")
        cache.execute("CREATE TABLE IF NOT EXISTS vectors "
                      "(appid INTEGER PRIMARY KEY, digest BLOB NOT NULL, value BLOB NOT NULL)")
        positions = {i: n for n, i in enumerate(ids)}
        for i, digest, blob in cache.execute("SELECT * FROM vectors"):
            if i in positions and keys[positions[i]] == digest:
                vectors[positions.pop(i)] = np.frombuffer(blob, dtype=np.float32)
        order = sorted(positions.values(), key=lambda n: len(texts[n]))
        print("Pending embeddings", len(order), flush=True)
        for start in range(0, len(order), batch):
            group = order[start:start + batch]
            output = model.embed([texts[n] for n in group], batch_size=batch)
            for n, vector in zip(group, output, strict=True):
                vectors[n] = vector
            if not np.allclose(np.linalg.norm(vectors[group], axis=1), 1, atol=1e-4):
                raise ValueError("Invalid embedding batch")
            with cache:
                cache.executemany("INSERT OR REPLACE INTO vectors VALUES (?, ?, ?)",
                                  [(ids[n], keys[n], vectors[n].tobytes()) for n in group])
            if start % (batch * 32) == 0:
                print("Committed", start + len(group), flush=True)
    if not np.allclose(np.linalg.norm(vectors, axis=1), 1, atol=1e-4):
        raise ValueError("Invalid checkpoint")
    return pa.FixedSizeListArray.from_arrays(pa.array(vectors.ravel()), 384)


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
    if not len(required) <= STAGED_SIZE <= len(games):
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
        target = round(STAGED_SIZE * population / len(games))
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
    if len(data) != STAGED_SIZE or len(required) != 75:
        raise ValueError("Unexpected sample or fixture")
    model = encoder()
    ready = perf_counter()
    vectors = checkpoint_vectors(data, model, HERE / "staged-50k.sqlite")
    encoded = perf_counter()
    db = lancedb.connect(str(STAGED))
    table = db.create_table("hybrid", data.append_column("vector", vectors), mode="overwrite")
    table.create_index("text", config=FTS())
    stored = table.to_arrow()
    if not stored.drop(["vector"]).equals(data) or not stored["vector"].equals(pa.chunked_array([vectors])):
        raise ValueError("Stored data differs from source")
    print(f"Setup {ready-start:.2f}s, embeddings + checkpoints {encoded-ready:.2f}s, "
          f"total through verification {perf_counter()-start:.2f}s")


if __name__ == "__main__":
    if sys.argv[1:] != ["--staged-50k"] or sys.version_info[:2] != (3, 12):
        raise SystemExit("Usage: Python 3.12 build.py --staged-50k")
    main()
