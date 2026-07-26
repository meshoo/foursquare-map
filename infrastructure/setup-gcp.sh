#!/usr/bin/env bash
# ============================================================
# EXAMPLE deployment reference — this is how the project's author
# (Michael) deploys his own instance. It is NOT the only supported
# way to run this app: any Docker host works fine (see README.md).
#
# This script documents co-locating foursquare-map as a second,
# independent Docker Compose stack on an *existing* VM that's
# already running another personal app (ClaudeAWGraphs) — rather
# than provisioning a brand-new VM/project just for this. Adjust
# freely for your own setup, or skip this file entirely and just
# follow the "Docker deployment" section of the README.
# ============================================================
set -euo pipefail

VM_NAME="claudeawgraphs-vm"
ZONE="us-central1-a"
PROJECT_ID="claudeawgraphs-prod"
APP_PORT=3001

echo "==> This assumes ${VM_NAME} already exists with Docker + Tailscale installed"
echo "    (see ClaudeAWGraphs/infrastructure/setup-gcp.sh for provisioning a VM from scratch)."
echo ""
echo "  1. SSH in:"
echo "     gcloud compute ssh ${VM_NAME} --zone=${ZONE} --project=${PROJECT_ID} --tunnel-through-iap"
echo ""
echo "  2. Clone and start the app (on the VM):"
echo "     git clone https://github.com/YOUR_USERNAME/foursquare-map.git"
echo "     cd foursquare-map"
echo "     cp .env.example .env   # defaults are fine for a first run"
echo "     docker compose up -d --build"
echo ""
echo "  3. Import your check-in data (on the VM, after copying your export zip there):"
echo "     scp your-export.zip ${VM_NAME}:~/foursquare-map/import/"
echo "     docker compose exec app node scripts/import.js /app/import/your-export.zip"
echo ""
echo "  4. Expose it on your tailnet at its own port (this VM already serves"
echo "     another app on 443, so this app gets its own HTTPS port instead):"
echo "     sudo tailscale serve --bg --https=${APP_PORT} ${APP_PORT}"
echo "     tailscale serve status   # confirm both mappings are listed"
echo ""
echo "  5. Verify:"
echo "     curl http://127.0.0.1:${APP_PORT}/api/admin/status"
