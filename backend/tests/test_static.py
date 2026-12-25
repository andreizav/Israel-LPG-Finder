from fastapi import FastAPI
from fastapi.testclient import TestClient

from static_files import AppFiles


def test_cache_headers_and_manifest_type(tmp_path):
    for name in ("index.html", "main-A5ZF5BIL.js", "ngsw-worker.js", "manifest.webmanifest"):
        (tmp_path / name).write_text("x")
    app = FastAPI()
    app.mount("/", AppFiles(directory=tmp_path, html=True))
    client = TestClient(app)
    assert "immutable" in client.get("/main-A5ZF5BIL.js").headers["cache-control"]
    for path in ("/", "/ngsw-worker.js", "/manifest.webmanifest"):
        assert client.get(path).headers["cache-control"] == "no-cache"
    assert client.get("/manifest.webmanifest").headers["content-type"].startswith("application/manifest+json")
