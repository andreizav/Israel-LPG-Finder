import mimetypes
import re

from fastapi.staticfiles import StaticFiles

mimetypes.add_type("application/manifest+json", ".webmanifest")

NO_CACHE = {"Cache-Control": "no-cache"}
IMMUTABLE = {"Cache-Control": "public, max-age=31536000, immutable"}
# Angular puts a content hash into these names: `main-A5ZF5BIL.js`.
HASHED = re.compile(r"-[A-Z0-9]{8}\.\w+$")


class AppFiles(StaticFiles):
    """Hashed files never change; everything else is checked, so an app update is never missed."""

    def file_response(self, full_path, *args, **kwargs):
        response = super().file_response(full_path, *args, **kwargs)
        response.headers.update(IMMUTABLE if HASHED.search(str(full_path)) else NO_CACHE)
        return response
