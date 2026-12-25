# Israel LPG Finder

**Israel LPG Finder** is an installable web app (PWA) that helps drivers locate LPG (Autogas) stations across Israel. Built with performance and ease of use in mind, it allows users to find the nearest stations, compare real-time prices, and navigate directly via Waze.

## Features

-   **Map and list** of LPG stations, side by side on a wide screen. Sort by distance, price or city; filter by brand.
-   **Honest prices**: every price shows its age; prices older than 90 days are greyed out and never rank as cheapest.
-   **Navigation** by exact coordinates in Waze or Google Maps.
-   **Hebrew (RTL), Russian and English**, light and dark theme.
-   **Update from a file**: GPX, KML, CSV, JSON or ZIP, with a preview. Nothing is ever deleted, older prices never replace newer ones.

## Data

-   `backend/stations.json`: 69 known LPG stations. `location_verified: false` marks an approximate point.
-   `backend/fuel_registry.json`: all public fuel stations from the Israel Ministry of Energy ([data.gov.il](https://data.gov.il)). It does not say who sells LPG; it supplies coordinates, addresses and phones.
-   `src/shared/chain-prices.ts`: official monthly price lists of Paz, Delek and Dor Alon, shown as "chain price list" when a station has no price of its own from the last 90 days. Update by hand; hidden after 45 days.
-   Some LPG stations come from OpenStreetMap, © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright).
-   myLPG.eu has fresher prices, but its terms allow personal use only: do not scrape it or commit its data. Download the file by hand and load it in the app.

## Installable app (PWA)

The site installs to the home screen and works without a connection: the service worker keeps the app, the last station list and the map tiles already seen. A saved list is marked with its date, and a new version offers an "Update" button. Changes need the server.

Browsers allow this only over HTTPS with a trusted certificate (or on `localhost`), so a phone must trust the home server's `mkcert` root certificate.

The former Android shell is kept in `archive/` and is not built.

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
