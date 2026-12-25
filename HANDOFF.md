# Israel-LPG-Finder — Session Handoff State
Compact disk sync between **Antigravity IDE** and **Claude Code**. Keep under 40 lines.

## Completed (`main`)
- Runs on Servel (NUC): the backend reads `DATABASE_URL` and `SERVEL_DB_SCHEMA` (schema `israel_lpg_finder`), creates its table on start and adds missing columns.
- 2026-12-25 **Google Play:** the owner asked to publish the app, so Android is back from the archive (`android/`, Capacitor 9, target SDK 37). It has no server: `src/offline/` repeats the backend rules on the phone. Listing texts (he/ru/en), graphics, screenshots and Console answers are in `store/`, the policy in `PRIVACY.md`.
- 2026-12-25 **link for messages:** `https://andreizav.github.io/lpg/` opens the installed app at once (Android App Links; repository `andreizav.github.io`, details in `store/README.md`). Bundle `1.0.1` was rebuilt with it. Checked on the emulator with the upload key; check it once more on a phone with the copy from Google Play.
- 2026-12-25 **data:** 69 stations; 56 have exact points, 55 of them from the Ministry of Energy register. Bundled prices are the old ones (January 2026 or earlier).
- 2026-12-25 **backend:** file import (GPX/KML/CSV/JSON/ZIP) with preview, built-in list by button, safe rename, input checks, no CORS.
- 2026-12-25 **PWA:** service worker, install button, offline list with its date, update prompt.
- 2026-12-25 **prices from several sources:** `backend/sources.py` + `prices.py`, button "Update prices" (community table + Delek), Paz and Dor Alon typed once a month on the "Data" page (their sites block programs; do not work around it).
- 2026-12-25 **UI:** list + map, distance/price/city sort, Hebrew/Russian/English, dark theme, station editing. The map opened after the list now shows all stations (it used to open at a random place).

## Verification
- `npm test` (31), backend `pytest` (23), both `ng build` variants, Android lint without errors. On live source data the phone logic gives the same 125 stations and prices as the Python backend.
- The signed release build was checked on an Android 17 emulator: first start, price update, location, map, station page, Waze link, Back, file import, restart without a network. Not checked on a real phone.

## Notes
- **Play Console:** the app exists since January 2026 (draft, internal test of version 1, developer account `andrei.zav`, personal). Its upload key (`29:E3:77:EB:…`) was not found; this Mac was set up in September 2026, so it was made elsewhere. The new key is in `~/Documents/lpg-finder-play/key/`, never in Git; `upload-certificate.pem` beside it is for the reset request.
- Filled in the console on 2026-12-25, nothing sent for review: privacy, access, ads, audience, data safety, government, finance, health, advertising ID, category, store listing, age rating (everyone / 3+). The contact email is published. Closed testing is unlocked: use the track `alfa` (Israel). Its tester list has 16 people (minimum 12). On 2026-12-25 the owner agreed to send this closed test for review as soon as the new key works; production needs a new question.
- No login for now: owner's decision. The NUC database is the only copy of the web version's data; back up `GET /api/stations` before bulk edits (`~/Documents/lpg-finder-backup`).
- myLPG.eu forbids automated copying: the owner downloads the file by hand and loads it on the "Data" page.
- Phone access in the LAN: the NUC user service `announce-israel-lpg-finder` runs `deploy/announce-name.py`. The phone also needs the `mkcert` root certificate; not yet confirmed.
- The NUC runs the current web version since 2026-12-25 evening (map fix, disclaimer, clean install icons). Data unchanged: 127 stations, copy in `~/Documents/lpg-finder-backup/stations-2026-12-25-evening.json`.

## Next Atomic Step
- Google Play: the upload key reset is requested, the new key works from 27 Dec 2026 17:40; then upload `1.0.1` (version code 2) and a closed test with 12 testers for 14 days. Ask the author of the community table whether a public app may read it.
- Owner decides: automatic daily refresh (needs consent by `Action-First`), removing misplaced imported points. In January type the new Paz and Dor Alon prices.
