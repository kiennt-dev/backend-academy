"""Serve only the public build on the local machine."""
import http.server, pathlib, webbrowser, threading, functools, sys
root = pathlib.Path(__file__).resolve().parent.parent / 'dist'
if not (root / 'index.html').exists():
    sys.exit("Missing dist. Run npm run build first.")
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))
url = "http://127.0.0.1:8360/"
print("Backend Academy  |  " + url + "  |  Ctrl+C to stop", flush=True)
try:
    with http.server.ThreadingHTTPServer(('127.0.0.1',8360),handler) as httpd:
        threading.Timer(.5,webbrowser.open,args=(url,)).start()
        httpd.serve_forever()
except KeyboardInterrupt:
    pass
