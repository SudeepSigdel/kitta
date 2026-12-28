#!/usr/bin/env bash
# First-time setup on the VM. Run from the repository root, with .env beside it.
# Safe to run again: existing data is never overwritten.
set -euo pipefail

STATE_DIR="${STATE_DIR:-/srv/nepse}"
COMPOSE="docker compose -f docker-compose.oracle.yml"

command -v docker >/dev/null || { echo "Install Docker first: https://docs.docker.com/engine/install/"; exit 1; }
[ -f .env ] || { echo "Copy the production .env here first (see .env.example)."; exit 1; }

# The history database is internal to the compose network; give it its own password.
grep -q '^TSDB_PASSWORD=' .env || printf '\nTSDB_PASSWORD=%s\n' "$(openssl rand -hex 24)" >> .env

sudo mkdir -p "$STATE_DIR"
sudo chown "$(id -u):$(id -g)" "$STATE_DIR"
for dir in data outputs; do
  [ -d "$STATE_DIR/$dir" ] || cp -r "$dir" "$STATE_DIR/$dir"
done

if [ "${WITH_TLS:-1}" = "1" ]; then COMPOSE="$COMPOSE --profile tls"; fi
STATE_DIR="$STATE_DIR" $COMPOSE up -d --build

# Rebuild the live API daily from the latest code, after the fork syncs and before
# the market opens. 02:00 assumes the VM clock is UTC (07:45 in Nepal), Oracle's
# default. A failed build leaves the old container running.
job="0 2 * * * cd $(pwd) && docker compose -f docker-compose.oracle.yml build --no-cache --pull nepseapi >> $STATE_DIR/nepseapi-update.log 2>&1 && docker compose -f docker-compose.oracle.yml up -d nepseapi >> $STATE_DIR/nepseapi-update.log 2>&1"
( crontab -l 2>/dev/null | grep -v "build --no-cache --pull nepseapi" || true; echo "$job" ) | crontab -
$COMPOSE ps
echo
echo "API:  curl http://127.0.0.1:${API_PORT:-8000}/health"
echo "Data: $COMPOSE logs -f worker"
