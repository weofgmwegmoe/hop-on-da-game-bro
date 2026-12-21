"""Offline pilot retrieval. No relevance judgments or application state needed."""
from collections import defaultdict
from dataclasses import asdict, dataclass, field, replace
from math import log10
from typing import Callable
from time import perf_counter
import json
from threading import Lock
from weakref import finalize
import subprocess

from build import HERE


MODES = ("lexical", "vector", "hybrid")
MIN_BM25 = 0.5  # Common tags such as multiplayer have low inverse document frequency.
MIN_PEAK = 0.62  # Reject weak neighborhoods before applying any popularity bonus.
MIN_COSINE = 0.56


def review_boost(score, count, prose):
    boost = score * (1 + min(4, log10(1 + count)) * (0.10 if prose else 0.05))
    return boost * 0.65 if prose and count < 10 else boost


def wide_boost(score, count, prose):
    return score * (1 + min(5, log10(1 + count))) ** 2


@dataclass(frozen=True)
class Ranking:
    depth: int
    offset: int
    weight: float
    boost: Callable[[float, int, bool], float]


DEFAULT = Ranking(depth=100, offset=60, weight=0.5, boost=review_boost)
WIDE = Ranking(depth=500, offset=150, weight=0.5, boost=wide_boost)


@dataclass(frozen=True)
class Filters:
    budget: int | None = None  # cents per copy
    inclusive: bool = False
    exclude: tuple[str, ...] = ()
    players: int | None = None
    adult: bool = False
    software: bool = False
    terms: str | None = field(default=None, compare=False)


def node_json(script, data):
    result = subprocess.run(["node", "--input-type=module", "-e", script],
                            cwd=HERE.parent / "public", input=json.dumps(data),
                            capture_output=True, encoding="utf-8", check=True, timeout=10)
    return json.loads(result.stdout)


def _rules(questions):
    # Read the app's local parser and checked PC modes once, outside retrieval.
    script = """
    import {freeFlag,themeMask} from './catalog.js'
    import {parseLocal, aliases, semanticInput} from './search.js'
    import {verifiedFit, modes} from './match.js'
    import {readFileSync} from 'node:fs'
    const questions = JSON.parse(readFileSync(0, 'utf8'))
    const fits = Array.from({length: 13}, (_, n) =>
      Object.keys(modes).map(Number).filter(id => verifiedFit(id, n)))
    console.log(JSON.stringify([questions.map(q => ({...parseLocal(q),...semanticInput(q)})), fits, aliases, freeFlag, themeMask]))
    """
    parsed, fits, aliases, free, mask = node_json(script, questions)
    filters = [Filters(f["budget"], f["inclusive"], tuple(f["exclude"]), f["players"],
                       terms=f["terms"]) for f in parsed]
    return filters, {n: set(ids) for n, ids in enumerate(fits)}, aliases, free, mask


_, FITS, ALIASES, FREE_FLAG, THEME_MASK = _rules([])


def rules(questions):
    return _rules(questions)[:3] if questions else ([], FITS, ALIASES)


def clean_query(question, filters, aliases):
    if filters.terms is not None:
        return filters.terms
    return rules([question])[0][0].terms


def fuse(lexical, semantic, rows, lexical_weight=None, *, profile=DEFAULT,
         prose=False, blocked=(), limit=20, trace=None):
    if lexical_weight is None:
        lexical_weight = profile.weight
    scores = defaultdict(float)
    for ids, weight in ((lexical, lexical_weight), (semantic, 1 - lexical_weight)):
        for rank, appid in enumerate(ids, 1):
            scores[appid] += weight / (profile.offset + rank)
    for i in blocked:
        scores.pop(i, None)

    def ordered():
        return sorted(scores, key=lambda i: (-scores[i], i))

    if trace is not None:
        trace.update(lexical=lexical, vector=semantic, eligible=list(scores), fusion=ordered()[:20])
    for i in scores:
        scores[i] = profile.boost(scores[i], rows[i]["reviews"] or 0, prose)
    return ordered()[:limit]


def stop_bridge(proc):
    proc.stdin.close()
    proc.wait(timeout=5)
    proc.stdout.close()


class Eligibility:
    """One local JS interpreter per pilot. Only the pipe exchange is serialized."""
    def __init__(self, rows):
        self.lock = Lock()
        self.proc = subprocess.Popen(["node", str(HERE / "eligibility.mjs")],
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     text=True, encoding="utf8")
        finalize(self, stop_bridge, self.proc)
        for offset in range(0, len(rows), 1000):
            count = self.request(batch=rows[offset:offset + 1000])
            if count != min(offset + 1000, len(rows)):
                raise ValueError("Incomplete eligibility data")

    def request(self, **payload):
        message = json.dumps(payload) + "\n"
        with self.lock:
            self.proc.stdin.write(message)
            self.proc.stdin.flush()
            return json.loads(self.proc.stdout.readline())

    def allowed(self, ids, filters):
        fields = asdict(filters)
        del fields["terms"]
        return set(self.request(ids=ids, filters=fields))


class Search:
    def __init__(self, table, model, fits, aliases):
        self.table = table
        self.model = model
        self.fits = fits
        self.aliases = aliases
        self.rows = {r["appid"]: r for r in table.to_arrow().select(
            ["appid", "title", "price", "flags", "tags", "reviews", "text"]).to_pylist()}

        self.policy = Eligibility(list(self.rows.values()))
        self.default_ids = self.policy.allowed(list(self.rows), Filters())

    def eligible(self, i, f):
        if f == Filters():
            return i in self.default_ids
        return i in self.policy.allowed([i], f)

    def candidates(self, question, mode, filters, *, depth=DEFAULT.depth, trace=None):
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
            if depth > DEFAULT.depth:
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
            if filters == Filters():
                eligible = self.default_ids
            else:
                pairs = list(pairs)
                eligible = self.policy.allowed([i for i, v in pairs if similarity(v) >= floor], filters)
            allowed = []
            for appid, value in pairs:
                if similarity(value) < (floor if allowed else peak):
                    break
                if appid in eligible:
                    allowed.append(appid)
                    if len(allowed) == depth:
                        break
                elif trace is not None:
                    trace.setdefault("rejected", set()).add(appid)
            if trace is not None and not allowed and peak > floor:
                trace["weak"] = trace[field]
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

    def search(self, question, mode, filters=Filters(), *, profile=DEFAULT, blocked=(), limit=20,
               trace=None, channels=None):
        if filters.terms is None:
            filters = replace(filters, terms=clean_query(question, filters, self.aliases))
        lexical, semantic = self.candidates(question, mode, filters,
                                            depth=profile.depth, trace=trace)
        terms = filters.terms
        if channels is not None:
            channels.update(lexical=bool(lexical), vector=bool(semantic))
        if blocked:
            blocked = self.policy.request(ids=list(set(lexical + semantic)), without=blocked)
        return fuse(lexical, semantic, self.rows, profile=profile, prose=len(terms.split()) >= 2,
                    blocked=blocked, limit=limit, trace=trace)
