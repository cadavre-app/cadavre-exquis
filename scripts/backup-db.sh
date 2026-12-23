#!/usr/bin/env bash
# Daily PostgreSQL backup for the Docker Compose setup (docker/compose.yaml).
#
# Writes a compressed custom-format dump (pg_dump -Fc) to BACKUP_DIR, checks that
# pg_restore can read it, and deletes dumps older than KEEP_DAYS. Meant to run as
# root from the systemd timer in docker/systemd/ (see README, "Backups").
#
# Environment (all optional):
#   APP_DIR     repository checkout with .env       (default: directory above this script)
#   BACKUP_DIR  where dumps are stored              (default: /var/backups/cadavre-exquis)
#   KEEP_DAYS   how many days of dumps to keep      (default: 14)
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/cadavre-exquis}"
KEEP_DAYS="${KEEP_DAYS:-14}"

compose() { docker compose -f "$APP_DIR/docker/compose.yaml" --env-file "$APP_DIR/.env" "$@"; }

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

stamp="$(date -u +%Y-%m-%dT%H%MZ)"
target="$BACKUP_DIR/cadavre-$stamp.dump"
partial="$target.partial"
trap 'rm -f "$partial"' EXIT

compose exec -T db pg_dump -U cadavre -d cadavre -Fc -Z 6 >"$partial"

# A dump that pg_restore cannot list is useless: fail loudly instead of keeping it.
compose exec -T db pg_restore --list <"$partial" >/dev/null
mv "$partial" "$target"

find "$BACKUP_DIR" -maxdepth 1 -name 'cadavre-*.dump' -type f -mtime +"$KEEP_DAYS" -delete

echo "Backup written: $target ($(du -h "$target" | cut -f1)); $(find "$BACKUP_DIR" -maxdepth 1 -name 'cadavre-*.dump' | wc -l) dumps kept."

# Encrypted copy off the server (only when /etc/cadavre-exquis/offsite.env exists).
"$APP_DIR/scripts/offsite-backup.sh" backup "$target"
