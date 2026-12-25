from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
import contextlib
import os
from pathlib import PurePosixPath

from database import engine
from prices import router as prices_router
from routers import router
from services import prepare_schema
from static_files import NO_CACHE, AppFiles

@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    # Creates the table and adds columns that an older version did not have
    async with engine.begin() as conn:
        await prepare_schema(conn)
    yield
    # Cleanup on shutdown
    await engine.dispose()

app = FastAPI(title="Israel LPG Finder API", lifespan=lifespan)

app.include_router(router)
app.include_router(prices_router)

@app.get("/api/health")
def read_root():
    return {"message": "Welcome to Israel LPG Finder API"}

if os.path.exists("static"):
    app.mount("/", AppFiles(directory="static", html=True), name="static")

    @app.exception_handler(404)
    async def not_found_handler(request, exc):
        # Unknown pages open the app; a missing API resource must stay a 404 for the client.
        # So must a missing file: the service worker would take a page for a script.
        path = request.url.path
        if path.startswith("/api/") or PurePosixPath(path).suffix:
            return JSONResponse({"detail": exc.detail}, status_code=404)
        return FileResponse("static/index.html", headers=NO_CACHE)
