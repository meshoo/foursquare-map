# foursquare-map

A small self-hosted web app that turns your Foursquare personal data export
into a searchable map of everywhere you've checked in. Runs as a single
lightweight Docker container with a local SQLite database — no external
services, no accounts, no API keys.

Foursquare's own data export is a pile of JSON/CSV files that aren't
practical to browse on their own. This app imports the check-in portion of
that export and gives you a map you can search by venue name and filter by
date range.

## Prerequisites

- A Foursquare personal data export. Request one from Foursquare's
  data/privacy export tool in the app or at foursquare.com — it arrives as a
  `.zip` file (this can take Foursquare a day or two to prepare).
- Either **Docker + Docker Compose**, or **Node.js 20+** to run it directly.

## Quick start (no Docker)

```bash
npm install
node scripts/import.js /path/to/your-foursquare-export.zip
npm start
# open http://localhost:3001
```

`scripts/import.js` also accepts a path to an already-unzipped export
directory instead of the `.zip`, if you'd rather extract it yourself.

## Docker deployment

```bash
cp .env.example .env          # defaults work out of the box
docker compose up -d --build
docker compose exec app node scripts/import.js /app/import/your-export.zip
```

Drop your export zip into the `import/` folder first — it's bind-mounted
read-only into the container at `/app/import` so `docker compose exec` can
reach it. The app listens on `127.0.0.1:3001` by default; put whatever
reverse proxy or VPN you prefer (Tailscale Serve, Caddy, nginx, an SSH
tunnel...) in front of it if you want to reach it from another device. See
`infrastructure/setup-gcp.sh` for one worked example (Tailscale on a GCP VM).

## Configuration

All variables live in `.env` (copy from `.env.example`):

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3001` | Port the server listens on |
| `DB_PATH` | `./data/checkins.db` | SQLite file location |
| `DEFAULT_MAP_CENTER_LAT` / `_LNG` | *(unset)* | Overrides the initial map center. Unset by default — the app centers on the average location of your own imported check-ins, so most people never need to set this. |
| `DEFAULT_MAP_ZOOM` | *(unset)* | Overrides the initial zoom level. |

## Re-importing after a new export

Foursquare's export is a full snapshot, not an incremental one, and the
importer is designed around that: every check-in is upserted by its
Foursquare id, so re-running the importer against a newer export is always
safe — existing check-ins are updated in place (e.g. if a venue was renamed)
and new ones are added, with no duplicates and no need to wipe the database
first.

```bash
# Docker:
docker compose exec app node scripts/import.js /app/import/new-export.zip

# Without Docker:
node scripts/import.js /path/to/new-export.zip
```

No restart is required — refresh the page in your browser afterward.

## Privacy

This app makes no outbound network calls of its own (aside from loading the
Leaflet/map-tile assets your browser needs to render the map) and has no
analytics or telemetry. Your check-in data stays in the SQLite file on
whatever machine you run this on. There is no authentication built in — this
is intentional, since the app is meant to be run somewhere only you can
reach (behind a VPN like Tailscale, on `localhost`, etc.), not exposed
directly to the public internet.

## Known limitations

- **No category/venue-type filtering.** Foursquare's personal data export
  does not include venue categories — only id, name, and URL — so this
  isn't something the app can add without pulling in a different, separate
  data source.
- **Single-user, no accounts.** There's exactly one check-in history per
  instance; this isn't a multi-user product.

## License

MIT — this applies to the foursquare-map codebase only. It does not grant
any rights to Foursquare's data, trademarks, or branding. Any check-in data
you import remains yours and stays subject to Foursquare's own terms of
service; this project is not affiliated with, endorsed by, or sponsored by
Foursquare.
