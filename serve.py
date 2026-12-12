"""Serves this folder at http://localhost:8000 for development.

Same as `python3 -m http.server`, except it tells the browser not to cache files,
so a reload always picks up the latest code.
"""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8000


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    handler = partial(NoCacheHandler, directory=str(Path(__file__).parent))
    print(f"Serving at http://localhost:{PORT} (press Ctrl+C to stop)")
    ThreadingHTTPServer(("localhost", PORT), handler).serve_forever()
