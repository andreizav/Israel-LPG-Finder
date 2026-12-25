# Israel-LPG-Finder — Session Handoff State
Compact disk sync between **Antigravity IDE** and **Claude Code**. Keep under 40 lines.

## Completed (`main`)
- Runs on Servel (NUC): the backend reads `DATABASE_URL` and `SERVEL_DB_SCHEMA` (schema `israel_lpg_finder`), creates its table on start and adds missing columns.
- 2026-12-25 **data:** 69 stations (was 63: one duplicate merged, 7 added from OpenStreetMap); 56 have exact points, 55 of them from the Ministry of Energy register. Prices are the old ones (January 2026 or earlier).
- 2026-12-25 **backend:** file import (GPX/KML/CSV/JSON/ZIP) with preview, built-in list by button, safe rename, input checks, no CORS (same origin only).
- 2026-12-25 **PWA:** service worker, install button, offline list with its date, update prompt. Android moved to `archive/` (owner does not plan to use it), Capacitor removed.
- 2026-12-25 **prices:** December lists of Paz (4.53), Delek (4.36) and Dor Alon (5.61 recommended maximum, Eilat 4.76) in `src/shared/chain-prices.ts`; refresh monthly. Sonol, Ten, Mika, Tapuz: no readable list found.
- 2026-12-25 **UI:** rewritten: list + map, distance/price/city sort, Hebrew/Russian/English, dark theme, station editing, no CDN scripts; the first load is 308 kB instead of 729 kB.

## Verification
- `npm test` (7), `python -m pytest` (15), `ng build`; API and UI flows against a throwaway PostgreSQL that had the old table. Install, offline and update checked in headless Chrome. Visual check is manual (owner).
- Import was tested on self-made files; a real myLPG.eu file was not tried.

## Notes
- No login for now: owner's decision. The Mac copy in Servel is stopped (it could not reach its database); the NUC is the real one.
- The 69 stations are already in the NUC database, added through the old version; after a deploy names, points and phones are filled in.
- myLPG.eu forbids automated copying: the owner downloads the file by hand and loads it on the "Data" page.

## Next Atomic Step
- Load a fresh myLPG.eu GPX in the app and check the prices; then see `SPEC.md` backlog.
