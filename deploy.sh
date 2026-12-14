#!/usr/bin/env bash
# Run from a fresh release directory. The host manages activation and secrets.
set -euo pipefail
cd "$(dirname "$0")"
export NODE_ENV=test
npm ci --include=dev --prefix backend
npm ci --include=dev --prefix frontend
npm test --prefix backend
node --test 'frontend/test/*.test.js'
NODE_ENV=production npm run build --prefix frontend
echo "Release verified. Serve frontend/dist and start backend/server.js with production settings."
# Optional for a host that has already selected this release as the app directory.
if [[ "${REPOVET_PM2_RESTART:-0}" == 1 ]]; then
  NODE_ENV=production pm2 restart repovet-backend --update-env
  curl --fail --silent --show-error --retry 8 --retry-delay 2 --retry-connrefused \
    "http://127.0.0.1:${PORT:-5000}/ready"
fi
