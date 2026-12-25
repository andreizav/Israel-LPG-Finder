from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
import contextlib
import os

from database import engine
from routers import router
from services import prepare_schema

@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    # Creates the table and adds columns that an older version did not have
    async with engine.begin() as conn:
        await prepare_schema(conn)
    yield
    # Cleanup on shutdown
    await engine.dispose()

app = FastAPI(title="Israel LPG Finder API", lifespan=lifespan)

# The site itself is same-origin; these are the dev server and the Capacitor app.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost", "https://localhost", "capacitor://localhost"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.get("/api/health")
def read_root():
    return {"message": "Welcome to Israel LPG Finder API"}

if os.path.exists("static"):
    app.mount("/", StaticFiles(directory="static", html=True), name="static")

    @app.exception_handler(404)
    async def not_found_handler(request, exc):
        # Unknown pages open the app; a missing API resource must stay a 404 for the client.
        if request.url.path.startswith("/api/"):
            return JSONResponse({"detail": exc.detail}, status_code=404)
        return FileResponse("static/index.html")
