#!/bin/sh
# Stop app briefly for a consistent database + uploads copy.
set -eu
cd "$(dirname "$0")/.."
stamp=$(date +%Y-%m-%d_%H%M%S)
mkdir -p backups
docker compose stop app
trap 'docker compose start app' EXIT
docker compose run --rm --no-deps --volume "$PWD:/workspace" app node scripts/data-tools.mjs backup --data-dir /workspace/data --output "/workspace/backups/backup-$stamp"
