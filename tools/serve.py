"""개발용 정적 서버 (캐시 끔). 사용법: python tools/serve.py [포트]  → http://localhost:5173"""
import http.server, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCache(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    print(f"http://localhost:{port}", flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), NoCache).serve_forever()
