# foursquare-map — AI Session Context

Start Claude Code from this directory (`foursquare-map/`) so this file loads automatically.

## What This Project Is

Public, self-hostable web app that imports a Foursquare personal data export
and renders the check-in history as a searchable map. Single-user by design
(one SQLite DB per instance), no accounts, no external API calls at runtime.
Written to work for any Foursquare user's export, not just Michael's —
nothing about a specific person's data or a specific deployment host is
hardcoded into the app itself.

- **Index page**: Leaflet map with clustered markers for every check-in that
  has lat/lng, a venue-name search box, and a date-range filter — all
  client-side against one bulk GeoJSON fetch (`/api/checkins.geojson`)
- **Import**: `scripts/import.js <path-to-export.zip-or-dir>` — reads
  Foursquare's `checkinsN.json` files (ignores the sibling `checkinsN.csv`
  files, which are malformed — every row is preceded by its own repeated
  CSV header) and upserts by checkin id

## Stack

- **Node.js 20 + Express 4** (no TypeScript, no build step)
- **EJS** — one server-rendered shell page (`views/index.ejs`)
- **Leaflet + Leaflet.markercluster** via CDN — no bundler
- **better-sqlite3** — synchronous SQLite, WAL mode (server process and the
  one-off import CLI both touch the same file)
- **adm-zip** — synchronous in-Node zip reading for the import script
- Docker Compose, `127.0.0.1:<port>` binding — put a reverse proxy/VPN in
  front for remote access, this app has no built-in auth

## Critical Architecture Decisions (Do Not Revisit)

1. **Client-side filtering, not server-side query endpoints.** ~8k rows of
   check-ins gzip to a few hundred KB; the whole dataset is fetched once and
   search/date-filtering happen in browser JS against the in-memory feature
   array. Do not add `/api/checkins?q=&start=&end=` style endpoints unless
   the realistic dataset size changes by an order of magnitude or more.
2. **No venue category data exists.** Foursquare's export venue objects are
   only ever `{id, name, url}`. Do not build category-filter UI expecting
   that field to show up — it isn't in the source data, full stop.
3. **Importer is idempotent-by-design, not incremental.** Every re-run is
   assumed to be against a full export (upsert by checkin `id`). Do not add
   "only import new records since last time" logic — there's no source of
   incremental data to key off, and full-export upsert is already cheap at
   this scale.
4. **Single container, no worker/collector process.** This app has no
   background job at all — import is a manually-triggered CLI script, not a
   scheduled task or cron collector.
5. **Generic by construction — this is a public repo.** No hardcoded city,
   coordinates, VM name, or GCP project anywhere in `src/`, `views/`, or
   `public/`. Any author-specific deployment specifics belong only in
   `infrastructure/setup-gcp.sh`, which uses placeholder values and is
   explicitly labeled as one example, not the primary supported path
   (that's the README's Docker section, which works on any host).

## File Map

```
server.js                       Entry point: DB init → Express → listen
src/app.js                      Express factory (compression, EJS, static, routes)
src/db/schema.js                CREATE TABLE statements (checkins, import_log)
src/db/index.js                 better-sqlite3 singleton, WAL mode
src/db/queries.js               All SQL query functions (no SQL anywhere else)
src/import/readCheckinFiles.js  Zip/dir walking, finds checkinsN.json generically
src/import/importCheckins.js    Parse + transform + transactional upsert
src/routes/api.js               /api/checkins.geojson, /api/admin/status
src/routes/views.js             GET / (computes map center/zoom from data or env override)
scripts/import.js               CLI wrapper: node scripts/import.js <path>
views/index.ejs                 Map shell page
public/style.css                All CSS
public/js/map.js                Leaflet init, fetch-once, client-side search/filter
infrastructure/setup-gcp.sh     Example GCP VM deployment (placeholder values, example only)
infrastructure/update.sh        Generic VM-side update script (git pull, rebuild, restart)
```

## Data Model

- **`checkins`**: one row per Foursquare checkin id (`INSERT ... ON CONFLICT
  DO UPDATE`). Promoted columns are only what's actually queried/sorted/
  displayed (`venue_id/name/url`, `lat/lng`, `created_at_utc`,
  `created_at_local`, `shout`); everything else rides along in `raw_json` as
  an escape hatch for fields not currently modeled.
- **`created_at_local`** (not `created_at_utc`) is what date-range filtering
  uses — it's `createdAt` (UTC) shifted by the checkin's own `timeZoneOffset`
  minutes, since "what day was I in Seattle" is a local-time question.
- **`import_log`**: one row per import run — backs `/api/admin/status` and
  the "last imported" line on the index page.

## Environment Variables

Documented in `.env.example`. `PORT`, `DB_PATH` are the only ones with real
defaults. `DEFAULT_MAP_CENTER_LAT`/`_LNG`/`_ZOOM` are optional overrides —
left unset, the index route computes `AVG(lat)/AVG(lng)` over whatever data
is actually imported, so the map centers correctly with zero configuration
regardless of whose check-in history it is.

## Local Development

```bash
npm install
node scripts/import.js /path/to/some-export.zip   # or a directory
npm start
# open http://localhost:3001
```

## Common Tasks

- **Re-import after schema changes to `transformCheckinItem`**: just re-run
  `node scripts/import.js <path>` — upsert-by-id means it's always safe to
  re-run against the same export.
- **Change map tile provider**: edit the `L.tileLayer(...)` call in
  `public/js/map.js`.
- **Add a new displayed field to popups**: add it to the `SELECT` in
  `getCheckinsGeoJSON` (`src/db/queries.js`), the `properties` object built
  there, and `popupHtml()` in `public/js/map.js`.

## What Intentionally Does NOT Exist

- No authentication — designed to run behind a VPN/private network, not on
  the open internet
- No user accounts or multi-tenancy
- No build step (no webpack, tsc, etc.)
- No test suite
- No background jobs/cron — import is manual, on purpose
- No category/venue-type data or filtering — not present in Foursquare's
  export
