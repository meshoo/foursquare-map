#!/usr/bin/env bash
# ============================================================
# EXAMPLE deployment reference — one way to run foursquare-map on a GCP
# Compute Engine VM as a second, independent Docker Compose stack alongside
# other apps already on that VM, reached over a private network (e.g.
# Tailscale) rather than the public internet. This is NOT the only
# supported way to run this app: any Docker host works fine (see the
# "Docker deployment" section of the README). Adjust freely for your own
# setup, or skip this file entirely.
# ============================================================
set -euo pipefail

VM_NAME="YOUR_VM_NAME"
ZONE="YOUR_ZONE"
PROJECT_ID="YOUR_PROJECT_ID"
APP_PORT=3001

echo "==> This assumes ${VM_NAME} already exists with Docker + Tailscale installed"
echo ""
echo "  1. SSH in:"
echo "     gcloud compute ssh ${VM_NAME} --zone=${ZONE} --project=${PROJECT_ID} --tunnel-through-iap"
echo ""
echo "  2. Clone and start the app (on the VM):"
echo "     git clone https://github.com/meshoo/foursquare-map.git"
echo "     cd foursquare-map"
echo "     cp .env.example .env   # defaults are fine for a first run"
echo "     docker compose up -d --build"
echo ""
echo "  3. Import your check-in data (on the VM, after copying your export zip there):"
echo "     scp your-export.zip ${VM_NAME}:~/foursquare-map/import/"
echo "     docker compose exec app node scripts/import.js /app/import/your-export.zip"
echo ""
echo "  4. Expose it on your tailnet at its own port (useful if this VM already"
echo "     serves another app on 443, so this app gets its own HTTPS port instead):"
echo "     sudo tailscale serve --bg --https=${APP_PORT} ${APP_PORT}"
echo "     tailscale serve status   # confirm the mapping is listed"
echo ""
echo "  5. Verify:"
echo "     curl http://127.0.0.1:${APP_PORT}/api/admin/status"
