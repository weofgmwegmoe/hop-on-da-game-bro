"""Offline pilot retrieval. No relevance judgments or application state needed."""
from collections import defaultdict
from dataclasses import dataclass
from math import log10
from time import perf_counter
import json
import re
import subprocess

from build import HERE


def policy():
    source = (HERE.parent / "public/content-policy.js").read_text(encoding="utf8")
    patterns = dict(re.findall(r"^export const (\w+)=/(.+)/i$", source, re.M))
    if patterns.keys() != {"adultTag", "adultTitle", "softwareTag", "softwareTitle"}:
        raise ValueError("Unexpected shared content policy")
    return {key: re.compile(value, re.I | re.ASCII) for key, value in patterns.items()}


POLICY = policy()


def flagged(row, kind):
    return bool(POLICY[kind + "Title"].search(row["title"])) or any(
        POLICY[kind + "Tag"].fullmatch(tag) for tag in row["tags"])


MODES = ("lexical", "vector", "hybrid")
DEPTH = 100
FREE_FLAG = 1 << 6  # catalog.js
THEME_MASK = ~((FREE_FLAG << 1) - 1)
COUNTS = "zero one two three four five six seven eight nine ten eleven twelve".split()
PARTY = re.compile(r"\b(\d+|" + "|".join(COUNTS) + r")[ -](players?|friends?)\b")
# Mirror parseLocal's budgetPattern. Only remove prices that it recognized.
BUDGET = re.compile(
    r"(?:\b(?:under|less than|below|up to|at most|budget(?: of)?|no more than|within|"
    r"cheaper than)\s*\$?|\$)\s*\d+(?:\.\d{1,2})?(?![\d.])(?: each| per (?:person|copy|player))?")
STOP = set("""
    a an the and or but of to in for with by on at from as is are be that where what how
    i me my myself we us our you them its it this something anything some any can could
    would should will want like please hey give let find suggest recommend show looking
    game games play playing tonight really good great get feels feel makes make
""".split())
MIN_BM25 = 0.5  # Common tags such as multiplayer have low inverse document frequency.
MIN_PEAK = 0.62  # Reject weak neighborhoods before applying any popularity bonus.
MIN_COSINE = 0.56
LEXICAL_WEIGHT = 0.6


@dataclass(frozen=True)
class Filters:
    budget: int | None = None  # cents per copy
    inclusive: bool = False
    exclude: tuple[str, ...] = ()
    players: int | None = None
    adult: bool = False
    software: bool = False


def rules(questions):
    # Read the app's local parser and checked PC modes once, outside retrieval.
    script = """
    import {parseLocal, aliases} from './search.js'
    import {verifiedFit, modes} from './match.js'
    import {readFileSync} from 'node:fs'
    const questions = JSON.parse(readFileSync(0, 'utf8'))
    const fits = Array.from({length: 13}, (_, n) =>
      Object.keys(modes).map(Number).filter(id => verifiedFit(id, n)))
    console.log(JSON.stringify([questions.map(q => parseLocal(q)), fits, aliases]))
    """
    result = subprocess.run(["node", "--input-type=module", "-e", script],
                            cwd=HERE.parent / "public", input=json.dumps(questions),
                            capture_output=True, encoding="utf-8")
    if result.returncode:
        raise RuntimeError(result.stderr)
    parsed, fits, aliases = json.loads(result.stdout)
    filters = []
    for q, f in zip(questions, parsed, strict=True):
        count = PARTY.search(q.lower())
        players = None
        if count:
            players = int(count[1]) if count[1].isdigit() else COUNTS.index(count[1])
            if count[2].startswith("friend"):
                players += 1  # Include the person asking.
        filters.append(Filters(f["budget"], f["inclusive"], tuple(f["exclude"]), players))
    return filters, {n: set(ids) for n, ids in enumerate(fits)}, aliases


def clean_query(question, filters, aliases):
    text = " ".join(question.lower().replace("™", "").replace("®", "").split())
    if filters.budget is not None:
        text = BUDGET.sub(" ", text, count=1)
    if filters.players is not None:
        text = PARTY.sub(" ", text, count=1)
    for tag in filters.exclude:
        text = re.sub(r"\b(?:anything but|no|not|avoid|without|except|exclude|excluding|"
                      r"nothing|isn['’]?t)\s+(?:too\s+|any\s+)?(?:" + aliases[tag] + r")\b",
                      " ", text)
    words = re.findall(r"[^\W_]+(?:-[^\W_]+)*", text)
    return " ".join(w for w in words if w not in STOP)


def fuse(lexical, semantic, rows, lexical_weight=LEXICAL_WEIGHT):
    # Weighted reciprocal ranks. Review volume can boost gated hits by at most
    # 20%, saturating at 10k reviews. Missing counts confer no bonus.
    scores = defaultdict(float)
    for ids, weight in ((lexical, lexical_weight), (semantic, 1 - lexical_weight)):
        for rank, appid in enumerate(ids, 1):
            scores[appid] += weight / (60 + rank)
    for i in scores:
        scores[i] *= 1 + min(0.20, 0.05 * log10(1 + (rows[i]["reviews"] or 0)))
    return sorted(scores, key=lambda i: (-scores[i], i))[:20]


class Search:
    def __init__(self, table, model, fits, aliases):
        self.table = table
        self.model = model
        self.fits = fits
        self.aliases = aliases
        self.rows = {r["appid"]: r for r in table.to_arrow().select(
            ["appid", "title", "price", "flags", "tags", "reviews"]).to_pylist()}

    def eligible(self, i, f):
        row = self.rows[i]
        if (not f.adult and flagged(row, "adult")) or (not f.software and flagged(row, "software")):
            return False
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

    def candidates(self, question, mode, filters, *, depth=DEPTH, trace=None):
        if mode not in MODES:
            raise ValueError(mode)
        terms = clean_query(question, filters, self.aliases)
        if not terms:
            return [], []
        constrained = filters.budget is not None or filters.exclude or filters.players is not None

        def ranked(query, field, similarity, floor, peak):
            # Exhaust constrained lists so filtering never starves the requested depth.
            start = perf_counter()
            source = query.select(["appid", field]).limit(len(self.rows) if constrained else depth)
            if depth > DEPTH:
                import numpy as np
                batch = source.to_arrow()
                fetched = perf_counter()
                ids = batch["appid"].to_numpy()
                values = batch[field].to_numpy()
                keys = values if field == "_distance" else -values
                order = np.lexsort((ids, keys))
                pairs = zip(ids[order].tolist(), values[order].tolist())
            else:
                rows = source.to_list()
                fetched = perf_counter()
                rows.sort(key=lambda r: (-similarity(r[field]), r["appid"]))
                pairs = ((r["appid"], r[field]) for r in rows)
            ordered = perf_counter()
            if trace is not None:
                pairs = list(pairs)
                trace[field] = [i for i, v in pairs if similarity(v) >= floor]
                trace[field + "_ms"] = [1000*(fetched-start), 1000*(ordered-fetched)]
            allowed = []
            for appid, value in pairs:
                if similarity(value) < (floor if allowed else peak):
                    break
                if self.eligible(appid, filters):
                    allowed.append(appid)
                    if len(allowed) == depth:
                        break
                elif trace is not None:
                    trace.setdefault("rejected", set()).add(appid)
            return allowed

        lexical, semantic = [], []
        if mode != "vector":
            lexical = ranked(self.table.search(terms, query_type="fts", fts_columns="text"),
                             "_score", float, MIN_BM25, MIN_BM25)
        if mode != "lexical":
            vector = next(iter(self.model.query_embed(
                "Represent this sentence for searching relevant passages: " + terms)))
            # Exact flat cosine over cached vectors. No IVF approximation.
            query = self.table.search(vector).distance_type("cosine").bypass_vector_index()
            semantic = ranked(query, "_distance", lambda d: 1 - d, MIN_COSINE, MIN_PEAK)
        return lexical, semantic

    def search(self, question, mode, filters=Filters()):
        lexical, semantic = self.candidates(question, mode, filters)
        return fuse(lexical, semantic, self.rows)
