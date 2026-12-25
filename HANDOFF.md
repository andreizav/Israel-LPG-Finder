# Israel-LPG-Finder — Session Handoff State
Compact disk sync between **Antigravity IDE** and **Claude Code**. Keep under 40 lines.

## Completed (`main`)
- Runs on Servel (NUC): the backend reads `DATABASE_URL` and `SERVEL_DB_SCHEMA` (schema `israel_lpg_finder`), creates its table on start and adds missing columns.
- 2026-12-25 **data:** 69 stations (was 63: one duplicate merged, 7 added from OpenStreetMap); 56 have exact points, 55 of them from the Ministry of Energy register. Prices are the old ones (January 2026 or earlier).
- 2026-12-25 **backend:** file import (GPX/KML/CSV/JSON/ZIP) with preview, built-in list by button, safe rename, input checks, no CORS (same origin only).
- 2026-12-25 **PWA:** service worker, install button, offline list with its date, update prompt. Android moved to `archive/` (owner does not plan to use it), Capacitor removed.
- 2026-12-25 **prices from several sources:** `backend/sources.py` + `prices.py`, button "Update prices" (community table + Delek), Paz and Dor Alon typed once a month on the "Data" page (their sites block programs; do not work around it). Station page lists all prices, hours, gas status and has a price report form.
- 2026-12-25 **UI:** rewritten: list + map, distance/price/city sort, Hebrew/Russian/English, dark theme, station editing, no CDN scripts; the first load is 308 kB instead of 729 kB.

## Verification
- `npm test` (12), `python -m pytest` (23), `ng build`; refresh, rename, delete and the UI checked against a throwaway PostgreSQL with a copy of the live list. Visual check is manual (owner).
- The owner's real myLPG.eu file was loaded: 79 points, names only, no prices.

## Notes
- No login for now: owner's decision. The Mac copy in Servel is stopped (it could not reach its database); the NUC is the real one.
- The NUC database is the only copy of user data; back up `GET /api/stations` before bulk edits (`~/Documents/lpg-finder-backup`).
- myLPG.eu forbids automated copying: the owner downloads the file by hand and loads it on the "Data" page.
- Phone access in the LAN: the NUC user service `announce-israel-lpg-finder` runs `deploy/announce-name.py` (copy in `~/.local/bin`), so the site name resolves through mDNS. The phone also needs the `mkcert` root certificate; not yet confirmed on the owner's phone.

## Next Atomic Step
- Owner decides: automatic daily refresh (needs consent by `Action-First`), removing misplaced imported points. In January type the new Paz and Dor Alon prices.
