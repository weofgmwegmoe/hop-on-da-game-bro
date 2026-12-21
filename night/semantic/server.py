"""Read-only loopback pilot, owned by start-local.mjs."""
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

if sys.version_info[:2] != (3, 12):
    raise SystemExit("Python 3.12 required")

os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1", LANCEDB_DISABLE_TELEMETRY="1")
import lancedb
from build import DB, SIZE, STAGED, STAGED_SIZE, encoder
from search import DEFAULT, WIDE, Filters, Search, rules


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

    def rank(self, data, *, trace=None):
        query = data["query"]
        if not isinstance(query, str) or not 0 < len(query) <= 160:
            raise ValueError()
        filters = Filters(data.get("budget"), data.get("inclusive", False),
                          tuple(data.get("exclude", [])), data.get("players"),
                          data.get("adult") is True, data.get("software") is True, data.get("terms", query))
        if any(tag not in self.aliases for tag in filters.exclude):
            raise ValueError()
        wide = (self.size == STAGED_SIZE and os.getenv("HOP_LOCAL_SMOKE") == "1"
                and os.getenv("HOP_TEST_RANK") == "wide")
        blocked = data.get("without", [])
        if not isinstance(blocked, list) or any(not isinstance(t, str) or not t for t in blocked):
            raise ValueError()
        channels = {}
        ids = self.search(query, "hybrid", filters, profile=WIDE if wide else DEFAULT,
                          blocked=blocked,
                          limit=200, trace=trace, channels=channels)
        return {"size": self.size, "ids": ids, **channels}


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
