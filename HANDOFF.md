# Israel-LPG-Finder — Session Handoff State
Compact disk sync between **Antigravity IDE** and **Claude Code**. Keep under 40 lines.

## Completed (`main`)
- Runs on Servel (NUC): the backend reads `DATABASE_URL` and `SERVEL_DB_SCHEMA` (schema `israel_lpg_finder`), creates its table on start and adds missing columns.
- 2026-12-25 **Google Play:** the owner asked to publish the app, so Android is back from the archive (`android/`, Capacitor 9, target SDK 37). It has no server: `src/offline/` repeats the backend rules on the phone. Listing texts (he/ru/en), graphics, screenshots and Console answers are in `store/`, the policy in `PRIVACY.md`.
- 2026-12-25 **data:** 69 stations; 56 have exact points, 55 of them from the Ministry of Energy register. Bundled prices are the old ones (January 2026 or earlier).
- 2026-12-25 **backend:** file import (GPX/KML/CSV/JSON/ZIP) with preview, built-in list by button, safe rename, input checks, no CORS.
- 2026-12-25 **PWA:** service worker, install button, offline list with its date, update prompt.
- 2026-12-25 **prices from several sources:** `backend/sources.py` + `prices.py`, button "Update prices" (community table + Delek), Paz and Dor Alon typed once a month on the "Data" page (their sites block programs; do not work around it).
- 2026-12-25 **UI:** list + map, distance/price/city sort, Hebrew/Russian/English, dark theme, station editing. The map opened after the list now shows all stations (it used to open at a random place).

## Verification
- `npm test` (31), both `ng build` variants, Android lint without errors. On live source data the phone logic gives the same 125 stations and prices as the Python backend.
- The signed release build was checked on an Android 17 emulator: first start, price update, location, map, station page, Waze link, Back, file import, restart without a network. Not checked on a real phone.

## Notes
- **Upload key:** `~/Documents/lpg-finder-play/key/` (`upload.jks` + `signing.properties`), never in Git. The owner should keep a second copy.
- No login for now: owner's decision. The NUC database is the only copy of the web version's data; back up `GET /api/stations` before bulk edits (`~/Documents/lpg-finder-backup`).
- myLPG.eu forbids automated copying: the owner downloads the file by hand and loads it on the "Data" page.
- Phone access in the LAN: the NUC user service `announce-israel-lpg-finder` runs `deploy/announce-name.py`. The phone also needs the `mkcert` root certificate; not yet confirmed.
- The NUC still runs the version before the Google Play work; the web app changed only in the map fix and a disclaimer.

## Next Atomic Step
- Owner uploads the bundle to Play Console (closed test first if the account is personal and new). Ask the author of the community table whether a public app may read it.
- Owner decides: automatic daily refresh (needs consent by `Action-First`), removing misplaced imported points. In January type the new Paz and Dor Alon prices.
