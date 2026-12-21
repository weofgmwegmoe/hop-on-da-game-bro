"""Read-only loopback pilot, owned by start-local.mjs."""
import json
import os
import re
import sys
import threading
from collections import defaultdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from math import log10

if sys.version_info[:2] != (3, 12):
    raise SystemExit("Python 3.12 required")

os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", LANCEDB_DISABLE_TELEMETRY="1")
import lancedb
from build import DB, SIZE, STAGED, STAGED_SIZE, encoder
from search import Filters, Search, clean_query, rules


def forms(word):
    stems = {word}
    if len(word) > 3 and re.search(r"[^sui]s$", word):
        stems.add(word[:-1])
    if re.search(r"(?:ch|sh|ss|x|z)es$", word):
        stems.add(word[:-2])
    if re.search(r"[^aeiou]ies$", word):
        stems.add(word[:-3] + "y")
    return stems | {stem + suffix for stem in stems for suffix in ("s", "es")} | {
        stem[:-1] + "ies" for stem in stems if stem.endswith("y")}


class Pilot(Search):
    def __init__(self, db=DB, size=SIZE):
        self.size = size
        if not db.is_dir():
            raise FileNotFoundError(db)
        table = lancedb.connect(str(db)).open_table("hybrid")
        _, fits, aliases = rules([])
        super().__init__(table, encoder(), fits, aliases)
        if len(self.rows) != size or table.count_rows() != size:
            raise ValueError("Unexpected pilot size")
        self.text = {r["appid"]: r["text"] for r in table.to_arrow().select(
            ["appid", "text"]).to_pylist()}

    def rank(self, data, *, trace=None):
        query = data["query"]
        if not isinstance(query, str) or not 0 < len(query) <= 160:
            raise ValueError()
        filters = Filters(data.get("budget"), data.get("inclusive", False),
                          tuple(data.get("exclude", [])), data.get("players"),
                          data.get("adult") is True, data.get("software") is True)
        if any(tag not in self.aliases for tag in filters.exclude):
            raise ValueError()
        experiment = os.getenv("HOP_TEST_RANK") if os.getenv("HOP_LOCAL_SMOKE") == "1" else None
        # Expand both channels before applying a bounded log-volume prior.
        # Keep the gateway limit and the original 10k path unchanged.
        wide = self.size == STAGED_SIZE and experiment == "wide"
        depth = 500 if wide else 100
        lexical, vector = self.candidates(query, "hybrid", filters, depth=depth, trace=trace)
        if trace is not None:
            trace.update(lexical=lexical, vector=vector)
        # Rank the whole gated union before the browser applies picker and
        # library constraints. Only smoke runs can select comparison profiles.
        vibe = len(clean_query(query, filters, self.aliases).split()) >= 2
        weight = 0.5
        if experiment in ("base", "light", "none"):
            weight = 0.4 if vibe else 0.6
        elif experiment in ("40", "50", "60"):
            weight = int(experiment) / 100
        scores = defaultdict(float)
        for ids, share in ((lexical, weight), (vector, 1 - weight)):
            for rank, i in enumerate(ids, 1):
                scores[i] += share / ((150 if wide else 60) + rank)
        blocked = data.get("without", [])
        if not isinstance(blocked, list) or any(not isinstance(t, str) or not t for t in blocked):
            raise ValueError()
        for i in list(scores):
            if blocked:
                words = self.text[i].lower()
                tokens = re.findall(r"[^\W_]+", words)
                recorded = set(tokens) | {a + b for a, b in zip(tokens, tokens[1:])}
                if any(forms(t) & recorded for t in blocked):
                    del scores[i]
                    continue
        if trace is not None:
            trace["eligible"] = list(scores)
            trace["fusion"] = sorted(scores, key=lambda i: (-scores[i], i))[:20]
        for i in scores:
            # Log volume saturates at 10k reviews. Discount weak evidence
            # only on prose, never promote a hit below the retrieval floors.
            if experiment == "none":
                continue
            count = self.rows[i]["reviews"] or 0
            if wide:
                scores[i] *= (1 + min(5, log10(1 + count))) ** 2
                continue
            if experiment == "light":
                scores[i] *= 1 + min(4, log10(1 + count)) * 0.05
                continue
            scores[i] *= 1 + min(4, log10(1 + count)) * (0.10 if vibe else 0.05)
            if vibe and count < 10:
                scores[i] *= 0.65
        return {"size": self.size, "ids": sorted(scores, key=lambda i: (-scores[i], i))[:200],
                "lexical": bool(lexical), "vector": bool(vector)}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Never log prompts.

    def do_POST(self):
        if self.path != "/search" or self.headers.get("Origin") or self.headers.get(
                "Host") != f"127.0.0.1:{self.server.server_port}":
            return self.send_error(403)
        try:
            self.connection.settimeout(3)
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4096:
                return self.send_error(400)
            body = json.dumps(self.server.pilot.rank(json.loads(self.rfile.read(length)))).encode()
        except (ValueError, TypeError, KeyError, AttributeError):
            return self.send_error(400)
        except Exception:
            return self.send_error(503)
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def loopback():
    return ThreadingHTTPServer(("127.0.0.1", 0), Handler)


if __name__ == "__main__":
    with loopback() as server:
        staged = os.getenv("HOP_LOCAL_SMOKE") == "1" and os.getenv("HOP_TEST_50K") == "1"
        server.pilot = Pilot(STAGED, STAGED_SIZE) if staged else Pilot()
        # EOF also covers a closed console or an abruptly terminated launcher.
        def watch_parent():
            sys.stdin.buffer.read()
            server.shutdown()

        threading.Thread(target=watch_parent, daemon=True).start()
        print(f"READY {server.server_port}", flush=True)
        server.serve_forever()
