"""Offline pilot retrieval. No relevance judgments or application state needed."""
from collections import defaultdict
from dataclasses import dataclass
from itertools import islice
import json
import re
import subprocess

from build import HERE, PARTITIONS, SIZE

MODES = ("lexical", "vector", "hybrid")
DEPTH = 100
FREE_FLAG = 1 << 6  # catalog.js
THEME_MASK = ~((FREE_FLAG << 1) - 1)
COUNTS = "zero one two three four five six seven eight nine ten eleven twelve".split()


@dataclass(frozen=True)
class Filters:
    budget: int | None = None  # cents per copy
    inclusive: bool = False
    exclude: tuple[str, ...] = ()
    players: int | None = None


def rules(questions):
    # Read the app's local parser and checked PC modes once, outside retrieval.
    script = """
    import {parseLocal, aliases} from './search.js'
    import {verifiedFit, modes} from './match.js'
    import {readFileSync} from 'node:fs'
    const questions = JSON.parse(readFileSync(0, 'utf8'))
    const fits = Array.from({length: 13}, (_, n) =>
      Object.keys(modes).map(Number).filter(id => verifiedFit(id, n)))
    console.log(JSON.stringify([questions.map(q => parseLocal(q)), fits, Object.keys(aliases)]))
    """
    result = subprocess.run(["node", "--input-type=module", "-e", script],
                            cwd=HERE.parent / "public", input=json.dumps(questions),
                            capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(result.stderr)
    parsed, fits, aliases = json.loads(result.stdout)
    filters = []
    for q, f in zip(questions, parsed, strict=True):
        count = re.search(r"\b(\d+|" + "|".join(COUNTS) + r")[ -](players?|friends?)\b", q.lower())
        players = None
        if count:
            players = int(count[1]) if count[1].isdigit() else COUNTS.index(count[1])
            if count[2].startswith("friend"):
                players += 1  # Include the person asking.
        filters.append(Filters(f["budget"], f["inclusive"], tuple(f["exclude"]), players))
    return filters, {n: set(ids) for n, ids in enumerate(fits)}, set(aliases)


def fuse(*lists):
    scores = defaultdict(float)
    for ids in lists:
        for rank, appid in enumerate(ids, 1):
            scores[appid] += 1 / (60 + rank)
    return sorted(scores, key=lambda i: (-scores[i], i))


class Search:
    def __init__(self, table, model, fits, aliases):
        self.table = table
        self.model = model
        self.fits = fits
        self.aliases = aliases
        self.rows = {r["appid"]: r for r in table.to_arrow().select(
            ["appid", "price", "flags", "tags"]).to_pylist()}

    def eligible(self, i, f):
        row = self.rows[i]
        if f.budget is not None:
            price = row["price"]
            if price is None or (price == 0 and not row["flags"] & FREE_FLAG):
                return False
            if price > f.budget or (price == f.budget and not f.inclusive):
                return False
        if f.exclude:
            tags = set(row["tags"])
            if (not row["flags"] & THEME_MASK or not tags.intersection(self.aliases)
                    or tags.intersection(f.exclude)):
                return False
        return f.players is None or i in self.fits.get(f.players, ())

    def search(self, question, mode, filters=Filters()):
        if mode not in MODES:
            raise ValueError(mode)
        constrained = filters.budget is not None or filters.exclude or filters.players is not None

        def ranked(query, field, sign):
            # Exhaust constrained lists so filtering never starves the top 100.
            rows = query.select(["appid"]).limit(SIZE if constrained else DEPTH).to_list()
            rows.sort(key=lambda r: (sign * r[field], r["appid"]))
            allowed = (r["appid"] for r in rows
                       if not constrained or self.eligible(r["appid"], filters))
            return list(islice(allowed, DEPTH))

        if mode != "vector":
            terms = " ".join(re.findall(r"[a-z]+", question.lower()))
            lexical = ranked(self.table.search(terms, query_type="fts", fts_columns="text"),
                             "_score", -1)
            if mode == "lexical":
                return lexical[:20]
        vector = next(iter(self.model.query_embed(
            "Represent this sentence for searching relevant passages: " + question)))
        query = self.table.search(vector).distance_type("cosine").nprobes(PARTITIONS)
        semantic = ranked(query, "_distance", 1)
        return semantic[:20] if mode == "vector" else fuse(lexical, semantic)[:20]
