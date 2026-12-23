#!/usr/bin/env bash
# Prints the off-site backup settings for the server (/etc/cadavre-exquis/offsite.env),
# built from the Bitwarden login "cadavre-exquis · Backup FTP".
#
# Expected item: a login whose username and password are the FTP account. The
# host comes from the item's first URI or a custom field "host". A custom field "RESTIC_PASSWORD" holds the key of
# the encrypted backup repository; if it is missing, it is generated here and
# saved to the item. An optional field "HEARTBEAT_URL" is called after every
# successful backup (monitoring). Secrets are never printed to the terminal: pipe the output
# straight to the server.
#
# Requirements: Bitwarden CLI, jq, openssl.
#
# Usage:
#   export BW_SESSION="$(bw unlock --raw)"
#   scripts/secrets/bw-offsite.sh | ssh cadavre 'sudo install -d -m 700 /etc/cadavre-exquis && sudo sh -c "umask 077; cat > /etc/cadavre-exquis/offsite.env"'
set -euo pipefail

ITEM_NAME="${1:-cadavre-exquis · Backup FTP}"

for cmd in bw jq openssl; do
  command -v "$cmd" >/dev/null || { echo "Missing command: $cmd" >&2; exit 1; }
done
[ -n "${BW_SESSION:-}" ] || { echo 'Vault locked. Run: export BW_SESSION="$(bw unlock --raw)"' >&2; exit 1; }
[ -t 1 ] && { echo "Refusing to print secrets to a terminal. Pipe the output to the server (see usage)." >&2; exit 1; }

bw sync >/dev/null
ITEMS="$(bw list items --search "$ITEM_NAME" | jq --arg n "$ITEM_NAME" '[.[] | select(.name == $n)]')"
[ "$(jq 'length' <<<"$ITEMS")" = "1" ] || { echo "Expected exactly one item named \"$ITEM_NAME\"." >&2; exit 1; }
ITEM="$(jq '.[0]' <<<"$ITEMS")"

field() { jq -r --arg n "$1" '(.fields // [])[] | select(.name == $n) | .value // empty' <<<"$ITEM" | head -n1; }

USER_NAME="$(jq -r '.login.username // empty' <<<"$ITEM")"
PASS="$(jq -r '.login.password // empty' <<<"$ITEM")"
HOST="$(jq -r '.login.uris[0].uri // empty' <<<"$ITEM")"
[ -n "$HOST" ] || HOST="$(field host)"
[ -n "$HOST" ] || { echo "The item needs the FTP host as URI or field \"host\"." >&2; exit 1; }
HOST="${HOST#*://}"; HOST="${HOST%%/*}"
[ -n "$USER_NAME" ] && [ -n "$PASS" ] || { echo "The item needs a username and a password." >&2; exit 1; }

RESTIC_PASSWORD="$(field RESTIC_PASSWORD)"
if [ -z "$RESTIC_PASSWORD" ]; then
  RESTIC_PASSWORD="$(openssl rand -base64 36 | tr -d '\n')"
  jq --arg v "$RESTIC_PASSWORD" '.fields = ((.fields // []) + [{name: "RESTIC_PASSWORD", value: $v, type: 1}])' <<<"$ITEM" \
    | bw encode | bw edit item "$(jq -r '.id' <<<"$ITEM")" >/dev/null
  echo "Generated RESTIC_PASSWORD and saved it to \"$ITEM_NAME\"." >&2
fi

q() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }
echo "# Generated from Bitwarden: $ITEM_NAME"
echo "OFFSITE_FTP_HOST=$(q "$HOST")"
echo "OFFSITE_FTP_USER=$(q "$USER_NAME")"
echo "OFFSITE_FTP_PASS=$(q "$PASS")"
echo "RESTIC_PASSWORD=$(q "$RESTIC_PASSWORD")"
# Path of the repository below the FTP account's root.
echo "OFFSITE_PATH=restic"
# Optional: URL the nightly backup calls when it succeeds (monitoring heartbeat).
HEARTBEAT_URL="$(field HEARTBEAT_URL)"
[ -z "$HEARTBEAT_URL" ] || echo "HEARTBEAT_URL=$(q "$HEARTBEAT_URL")"
