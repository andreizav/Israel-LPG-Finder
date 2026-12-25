# Israel-LPG-Finder — Specification

## Overview
- **Repository:** `andreizav/Israel-LPG-Finder` (default branch: `main`)
- **Stack:** Angular 21 (zoneless, signals) + Tailwind 4 + Leaflet, installable PWA; Python FastAPI + PostgreSQL; Capacitor 9 for Android
- **Constraints:** `Zero-Seed`, `Action-First`, Smoke-Only UI, 1 module/vertical slice per ticket.

## Data rules
- The database starts empty; stations are loaded only by a user action (built-in list, file, form) or `seed.py`.
- One merge rule for every source (`backend/importer.py`): match by name, then by distance and brand; nothing is deleted; an older or undated price never replaces a dated one; an approximate point is replaced by an exact one.
- Price dates are `DD.MM.YYYY`. A price is fresh for 45 days.
- Shown price: fresh `pump` (the newest of the community and this app) → `list` → `estimate` → `max` → old ones. "Confirmed" needs another source within 0.15 ₪; "disagree" means 0.50 ₪ or more.
- `station_prices` keeps one row per station, source, kind and date; it follows a rename and a delete of its station.
- myLPG.eu data is for personal use: never commit or scrape it.

## API (`/api/stations`)
- `GET ""`, `GET|PUT|DELETE /{name}`, `POST ""`; name conflicts answer 409.
- `POST /load-bundled`; `POST /import?filename=&dry_run=` with the raw file as `application/octet-stream`.

- `POST /api/prices/refresh`: reads the community table and the Delek page once (repeat within 5 minutes returns the same report; a running one answers 409). Each source fails on its own. Unknown stations with a price are added.
- `POST /api/prices/chain` `{source: paz|dor-alon, price, eilat?, date}`: a price typed by a person, for all stations of the chain that are in the register.

## PWA
- `ngsw-config.json`: app files are stored on install; `/api/stations` is network-first (4 s) with the saved copy as a fallback; seen map tiles are kept for 7 days.
- `backend/static_files.py`: hashed files are immutable, the rest is `no-cache`; a missing file answers 404, never the page.

## Android app (Google Play, `com.andreizav.lpgfinder`)
- `ng build --configuration store` swaps `src/platform/platform.ts` for `platform.store.ts`; the web build has no code of the shell.
- `src/offline/` is the backend on the phone: `importer.ts` = `importer.py`, `sources.ts` = `sources.py`, `api.ts` = the routes. A rule changes on both sides, with the same test cases.
- The built-in list (`backend/stations.json`) is loaded on the first start: an app from a store must not open empty. Everything else is still by a tap.
- One record in the app's private storage (`Preferences`); changes run one at a time. Prices keep only the newest of each source and kind.
- Price sources are read by a native request. Location is asked for by a tap and is never stored or sent.
- No analytics, ads or accounts: `PRIVACY.md` and the data safety form promise it (the form declares approximate location because of the map tiles).

## Backlog
- Login for editing: postponed by the owner (2026-12-25). Anyone who can open the site can edit stations.
- Idea for later: an MCP server over the station list.
- 13 stations still have an approximate point.
