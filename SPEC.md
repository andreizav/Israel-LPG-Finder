# Israel-LPG-Finder — Specification

## Overview
- **Repository:** `andreizav/Israel-LPG-Finder` (default branch: `main`)
- **Stack:** Angular 21 (zoneless, signals) + Tailwind 4 + Leaflet + Capacitor; Python FastAPI + PostgreSQL
- **Constraints:** `Zero-Seed`, `Action-First`, Smoke-Only UI, 1 module/vertical slice per ticket.

## Data rules
- The database starts empty; stations are loaded only by a user action (built-in list, file, form) or `seed.py`.
- One merge rule for every source (`backend/importer.py`): match by name, then by distance and brand; nothing is deleted; an older or undated price never replaces a dated one; an approximate point is replaced by an exact one.
- Price dates are `DD.MM.YYYY`. A price is fresh for 90 days.
- myLPG.eu data is for personal use: never commit or scrape it.

## API (`/api/stations`)
- `GET ""`, `GET|PUT|DELETE /{name}`, `POST ""`; name conflicts answer 409.
- `POST /load-bundled`; `POST /import?filename=&dry_run=` with the raw file as `application/octet-stream`.

## Backlog
- The API has no login: anyone who can open the site can edit stations.
- The Android build needs an absolute server address in `environment.prod.ts` (`/api` works only for the site).
- 13 stations still have an approximate point.
