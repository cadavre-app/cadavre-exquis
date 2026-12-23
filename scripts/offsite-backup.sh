#!/usr/bin/env bash
# Copies a database dump to the off-site restic repository (encrypted, over FTPS).
#
# Settings come from /etc/cadavre-exquis/offsite.env (see scripts/secrets/bw-offsite.sh):
# OFFSITE_FTP_HOST, OFFSITE_FTP_USER, OFFSITE_FTP_PASS, RESTIC_PASSWORD, OFFSITE_PATH.
# Without that file this script does nothing.
#
# Usage (as root):
#   offsite-backup.sh backup <dump-file>   copy one dump, then thin out old snapshots
#   offsite-backup.sh init                 create the repository (once)
#   offsite-backup.sh restic <args…>       run any restic command, e.g. "snapshots"
#   offsite-backup.sh rclone <args…>       run any rclone command against "offsite:"
#
# Requires: restic, rclone (apt install restic rclone).
set -euo pipefail

CONF="${OFFSITE_CONF:-/etc/cadavre-exquis/offsite.env}"
[ -r "$CONF" ] || { echo "No off-site settings ($CONF): skipped."; exit 0; }
# shellcheck disable=SC1090
. "$CONF"

# rclone remote "offsite" defined through environment variables only (no config file).
export RCLONE_CONFIG_OFFSITE_TYPE=ftp
export RCLONE_CONFIG_OFFSITE_HOST="$OFFSITE_FTP_HOST"
export RCLONE_CONFIG_OFFSITE_USER="$OFFSITE_FTP_USER"
RCLONE_CONFIG_OFFSITE_PASS="$(printf '%s' "$OFFSITE_FTP_PASS" | rclone obscure -)"
export RCLONE_CONFIG_OFFSITE_PASS
export RCLONE_CONFIG_OFFSITE_EXPLICIT_TLS=true
export RESTIC_PASSWORD
export RESTIC_REPOSITORY="rclone:offsite:${OFFSITE_PATH:-restic}"
export RESTIC_CACHE_DIR=/var/cache/cadavre-restic

cmd="${1:-}"; shift || true
case "$cmd" in
  init) restic init ;;
  backup)
    dump="${1:?dump file missing}"
    restic backup --host cadavre --tag db "$dump"
    # 14 daily and 8 weekly states are kept.
    restic forget --host cadavre --tag db --keep-daily 14 --keep-weekly 8 --prune
    ;;
  restic) restic "$@" ;;
  rclone) rclone "$@" ;;
  *) echo "Usage: $0 init | backup <dump> | restic <args> | rclone <args>" >&2; exit 2 ;;
esac
