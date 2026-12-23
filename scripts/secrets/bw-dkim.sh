#!/usr/bin/env bash
# Generates a DKIM key pair and stores it in the Bitwarden note
# "cadavre-exquis · <env> (.env)" (see bw-env.sh):
#   DKIM_PRIVATE_KEY  bare base64 PKCS#8 RSA key, one line (hidden field)
#   DKIM_SELECTOR     the selector
# The private key is piped straight into Bitwarden and never printed.
# Prints the DNS TXT record to publish.
#
# Usage:
#   export BW_SESSION="$(bw unlock --raw)"
#   scripts/secrets/bw-dkim.sh [env] [selector]   # defaults: Produktion, cadavre
#
# Refuses to overwrite an existing DKIM_PRIVATE_KEY; to rotate keys, use a new
# selector and delete the old field first.
set -euo pipefail

ENV_NAME="${1:-Produktion}"
SELECTOR="${2:-cadavre}"
NOTE_NAME="cadavre-exquis · ${ENV_NAME} (.env)"

for cmd in bw jq openssl; do
  command -v "$cmd" >/dev/null || { echo "Missing command: $cmd" >&2; exit 1; }
done
[ -n "${BW_SESSION:-}" ] || { echo 'Vault locked. Run: export BW_SESSION="$(bw unlock --raw)"' >&2; exit 1; }

bw sync >/dev/null

ITEMS="$(bw list items --search "$NOTE_NAME" | jq --arg n "$NOTE_NAME" '[.[] | select(.name == $n)]')"
[ "$(jq 'length' <<<"$ITEMS")" = "1" ] || { echo "Expected exactly one item named \"$NOTE_NAME\"." >&2; exit 1; }
ITEM_ID="$(jq -r '.[0].id' <<<"$ITEMS")"

if jq -e '.[0].fields // [] | any(.name == "DKIM_PRIVATE_KEY" and (.value // "") != "")' <<<"$ITEMS" >/dev/null; then
  echo "DKIM_PRIVATE_KEY already set in \"$NOTE_NAME\". Nothing changed." >&2
  exit 1
fi

# Key lives only in this process. PKCS#8 PEM -> bare base64 body on one line.
PEM="$(openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 2>/dev/null)"
DKIM_PRIVATE_KEY="$(sed '/-----/d' <<<"$PEM" | tr -d '\n')"
PUBLIC_B64="$(openssl pkey -pubout <<<"$PEM" 2>/dev/null | sed '/-----/d' | tr -d '\n')"
unset PEM
export DKIM_PRIVATE_KEY DKIM_SELECTOR="$SELECTOR"

# Replace or add the two fields, keep everything else.
bw get item "$ITEM_ID" \
  | jq '.fields = ((.fields // []) | map(select(.name != "DKIM_PRIVATE_KEY" and .name != "DKIM_SELECTOR"))
          + [ { name: "DKIM_PRIVATE_KEY", value: env.DKIM_PRIVATE_KEY, type: 1 },
              { name: "DKIM_SELECTOR",    value: env.DKIM_SELECTOR,    type: 0 } ])' \
  | bw encode | bw edit item "$ITEM_ID" >/dev/null
unset DKIM_PRIVATE_KEY

echo "Stored DKIM_PRIVATE_KEY and DKIM_SELECTOR=$SELECTOR in \"$NOTE_NAME\" (key not shown)."
echo
echo "Publish this DNS record:"
echo "  Name:  ${SELECTOR}._domainkey"
echo "  Type:  TXT"
echo "  Value: v=DKIM1; k=rsa; p=${PUBLIC_B64}"
