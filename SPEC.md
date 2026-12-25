# Israel-LPG-Finder — Specification

## Overview
- **Repository:** `andreizav/Israel-LPG-Finder` (default branch: `main`)
- **Stack:** Angular 21 (zoneless, signals) + Tailwind 4 + Leaflet, installable PWA; Python FastAPI + PostgreSQL
- **Constraints:** `Zero-Seed`, `Action-First`, Smoke-Only UI, 1 module/vertical slice per ticket.

## Data rules
- The database starts empty; stations are loaded only by a user action (built-in list, file, form) or `seed.py`.
- One merge rule for every source (`backend/importer.py`): match by name, then by distance and brand; nothing is deleted; an older or undated price never replaces a dated one; an approximate point is replaced by an exact one.
- Price dates are `DD.MM.YYYY`. A price is fresh for 90 days.
- myLPG.eu data is for personal use: never commit or scrape it.

## API (`/api/stations`)
- `GET ""`, `GET|PUT|DELETE /{name}`, `POST ""`; name conflicts answer 409.
- `POST /load-bundled`; `POST /import?filename=&dry_run=` with the raw file as `application/octet-stream`.

## PWA
- `ngsw-config.json`: app files are stored on install; `/api/stations` is network-first (4 s) with the saved copy as a fallback; seen map tiles are kept for 7 days.
- `backend/static_files.py`: hashed files are immutable, the rest is `no-cache`; a missing file answers 404, never the page.
- `archive/android/`: former Capacitor shell, not maintained.

## Backlog
- Login for editing: postponed by the owner (2026-12-25). Anyone who can open the site can edit stations.
- Idea for later: an MCP server over the station list.
- 13 stations still have an approximate point.
