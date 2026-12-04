#!/usr/bin/env bash
# ============================================================
# foursquare-map — Update script (run on your Docker host)
# Usage: cd foursquare-map && ./infrastructure/update.sh
# ============================================================
set -euo pipefail

PORT="${PORT:-3001}"

echo "==> Pulling latest code"
git pull origin master

echo "==> Rebuilding and restarting container"
docker compose build --no-cache
docker compose up -d

echo "==> Waiting for health check..."
sleep 15

STATUS=$(curl -sf "http://127.0.0.1:${PORT}/api/admin/status" && echo "OK" || echo "FAIL")
echo "==> Health check: ${STATUS}"

echo "==> Recent logs:"
docker compose logs --tail=30
