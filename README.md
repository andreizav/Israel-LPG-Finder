# Israel LPG Finder

**Israel LPG Finder** is an installable web app (PWA) that helps drivers locate LPG (Autogas) stations across Israel. Built with performance and ease of use in mind, it allows users to find the nearest stations, compare prices from several sources, and navigate directly via Waze.

## Features

-   **Map and list** of LPG stations, side by side on a wide screen. Sort by distance, price or city; filter by brand.
-   **Prices from several sources**: every station lists each price with its source and date and says whether the sources agree. A price seen at the pump in the last 45 days comes first, then the chain's list, then an estimate; older ones are greyed out and never rank as cheapest.
-   **Update prices** by a button (nothing runs in the background), or report the price you see at the station.
-   **Opening hours and gas status** from drivers' reports.
-   **Navigation** by exact coordinates in Waze or Google Maps.
-   **Hebrew (RTL), Russian and English**, light and dark theme.
-   **Update from a file**: GPX, KML, CSV, JSON or ZIP, with a preview. Nothing is ever deleted, older prices never replace newer ones.

## Data

-   `backend/stations.json`: 69 known LPG stations. `location_verified: false` marks an approximate point.
-   `backend/fuel_registry.json`: all public fuel stations from the Israel Ministry of Energy ([data.gov.il](https://data.gov.il)). It does not say who sells LPG; it supplies coordinates, addresses and phones.
-   Prices, hours and gas status: the drivers' community table ([תחנות גפ"מ קרובות אלי](https://guzsbhtk.github.io/lpg-stations/)) and the Delek price list, read by the server on request. They live only in your database; do not commit them.
-   Paz and Dor Alon block programs. Read the price on their page and type it on the "Data" page: it applies to every station of the chain. Do not work around the block.
-   Some LPG stations come from OpenStreetMap, © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
-   myLPG.eu offers a station list (GPX, no prices) for personal use only: do not scrape it or commit its data. Download the file by hand and load it in the app.

## Installable app (PWA)

The site installs to the home screen and works without a connection: the service worker keeps the app, the last station list and the map tiles already seen. A saved list is marked with its date, and a new version offers an "Update" button. Changes need the server.

Browsers allow this only over HTTPS with a trusted certificate (or on `localhost`), so a phone must trust the home server's `mkcert` root certificate.

## Android app (Google Play)

The same interface in a Capacitor 9 shell, without a server: stations, prices and notes live on the phone. `src/offline/` answers the
requests of the interface with the rules of the backend, and `src/platform/` holds what differs between the two builds.

```bash
scripts/build-android.sh   # tests, build, lint, signed .aab in ~/Documents/lpg-finder-play
```

It needs JDK 21, the Android SDK and the upload key (`key/signing.properties` in that folder). The listing is in `store/`.

### Tech Stack

-   **Frontend**: Angular 21, Angular service worker, Tailwind CSS 4, Leaflet
-   **Backend**: FastAPI, PostgreSQL

## Getting Started

1.  **Install Dependencies**:
    ```bash
    npm install
    ```

2.  **Build**: `npm run build`

3.  **Run the backend** (PostgreSQL; `DATABASE_URL` and `SERVEL_DB_SCHEMA` override the local default, see `.env.example`):
    ```bash
    cd backend && pip install -r requirements.txt && uvicorn main:app --port 8000
    python seed.py   # optional: same as "Load the list" in the app
    pip install -r requirements-dev.txt && python -m pytest
    ```

4.  **Run in Browser**:
    ```bash
    npm run dev   # proxies /api to port 8000
    npm test
    ```
