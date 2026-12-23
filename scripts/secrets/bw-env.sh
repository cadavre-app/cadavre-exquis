#!/usr/bin/env bash
# Prints a .env file built from the Bitwarden note "cadavre-exquis · <env> (.env)".
# Only non-empty custom fields are written.
#
# Expected item: one item (any type, usually a secure note) with exactly that
# name, holding one custom field per environment variable (field name = variable
# name, e.g. POSTGRES_PASSWORD, COOKIE_SECRET, DOMAIN). See .env.example and
# docker/compose.yaml for the variables.
#
# Requirements: Bitwarden CLI (brew install bitwarden-cli), jq.
#
# Usage:
#   export BW_SESSION="$(bw unlock --raw)"
#   (umask 077; scripts/secrets/bw-env.sh [env] > .env)    # env defaults to "Produktion"
#
# On the server, generate the file locally and copy it over, e.g.:
#   scripts/secrets/bw-env.sh | ssh cadavre 'umask 077; cat > /opt/cadavre-exquis/.env'
set -euo pipefail

ENV_NAME="${1:-Produktion}"
NOTE_NAME="cadavre-exquis · ${ENV_NAME} (.env)"

command -v bw >/dev/null || { echo "Missing command: bw" >&2; exit 1; }
command -v jq >/dev/null || { echo "Missing command: jq" >&2; exit 1; }
[ -n "${BW_SESSION:-}" ] || { echo 'Vault locked. Run: export BW_SESSION="$(bw unlock --raw)"' >&2; exit 1; }

bw sync >/dev/null

ITEM="$(bw list items --search "$NOTE_NAME" | jq --arg n "$NOTE_NAME" '[.[] | select(.name == $n)]')"
COUNT="$(jq 'length' <<<"$ITEM")"
[ "$COUNT" = "1" ] || { echo "Expected exactly one item named \"$NOTE_NAME\", found $COUNT." >&2; exit 1; }

echo "# Generated from Bitwarden: $NOTE_NAME"
# Values are double-quoted; backslashes, quotes and dollar signs are escaped.
jq -r '.[0].fields // [] | .[] | select((.value // "") != "")
  | "\(.name)=\"\(.value | gsub("\\\\"; "\\\\") | gsub("\""; "\\\"") | gsub("\\$"; "\\$"))\""' <<<"$ITEM"
