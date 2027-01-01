#!/usr/bin/env bash
set -e

LAUNCHER_PATTERN='test/test_backend\.ts'
# In case the launcher was killed before it could stop these
SERVICES_PATTERN='postgrest_test\.conf|dispatcher/main\.js test|mailhog_test_auth'

cleanup_backend() {
  # The launcher stops its services and cleans the database; let it finish
  pkill -TERM -f "$LAUNCHER_PATTERN" 2>/dev/null || true
  for _ in $(seq 30); do
    pgrep -f "$LAUNCHER_PATTERN" >/dev/null || break
    sleep 1
  done
  pkill -f "$SERVICES_PATTERN" 2>/dev/null || true
}

cleanup_backend

trap cleanup_backend EXIT INT TERM

npm run --prefix ../server build
npm run --prefix ../server test_playwright &

# The launcher opens this port once the backend is ready
wait-on tcp:127.0.0.1:3099 -t 60000
playwright install chromium
playwright test --config src/playwright.config.ts -j1 "$@"
