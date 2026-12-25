# Israel-LPG-Finder — Session Handoff State
Compact disk sync between **Antigravity IDE** and **Claude Code**. Keep under 40 lines.

## Completed (`main`)
- Runs on Servel (NUC): the backend reads `DATABASE_URL` and `SERVEL_DB_SCHEMA` (schema `israel_lpg_finder`), creates its table on start and adds missing columns.
- 2026-12-25 **data:** 69 stations (was 63: one duplicate merged, 7 added from OpenStreetMap); 56 have exact points, 55 of them from the Ministry of Energy register. Prices are the old ones (January 2026 or earlier).
- 2026-12-25 **backend:** file import (GPX/KML/CSV/JSON/ZIP) with preview, built-in list by button, safe rename, input checks, CORS limited to dev and Capacitor.
- 2026-12-25 **UI:** rewritten: list + map, distance/price/city sort, Hebrew/Russian/English, dark theme, station editing, no CDN scripts; the first load is 308 kB instead of 729 kB.

## Verification
- `npm test` (6), `python -m pytest` (14), `ng build`; API and UI flows against a throwaway PostgreSQL that had the old table. Visual check is manual (owner).
- Import was tested on self-made files; a real myLPG.eu file was not tried.

## Notes
- myLPG.eu forbids automated copying: the owner downloads the file by hand and loads it on the "Data" page.

## Next Atomic Step
- Load a fresh myLPG.eu GPX in the app and check the prices; then see `SPEC.md` backlog.
