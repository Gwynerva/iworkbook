#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
case "${1:-}" in backups/*) ;; *) echo 'Expected backups/backup-...'; exit 1;; esac
input=$(realpath "$1")
base=$(realpath backups)
case "$input" in "$base"/*) ;; *) echo 'Backup must be inside backups/'; exit 1;; esac
docker compose stop app
trap 'docker compose start app' EXIT
docker compose run --rm --no-deps --volume "$PWD:/workspace" app node scripts/data-tools.mjs restore --data-dir /workspace/data --input "/workspace/backups/$(basename "$input")"
