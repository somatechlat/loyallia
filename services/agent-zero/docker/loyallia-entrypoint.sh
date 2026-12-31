#!/bin/sh
# Loyallia first-party entrypoint (see VENDOR.md "First-party additions").
#
# Injects the Agent Zero API key from HashiCorp Vault at boot using the same
# runtime file-injection pattern as the backend (common/vault.py):
#   VAULT_ADDR + VAULT_TOKEN_FILE + VAULT_CACERT + VAULT_SECRET_PATH
# The key becomes settings.mcp_server_token, which validates the X-API-KEY
# header that backend/apps/tenants/services/ai_proxy.py sends on every call.
#
# Both injection points are set on purpose:
#   1. A0_SET_MCP_SERVER_TOKEN  -> consumed by the create_auth_token() patch
#      (helpers/settings.py, VENDOR.md patch P1) so the effective API token is
#      ALWAYS the Vault key, regardless of .env / runtime-id derivation drift.
#   2. mcp_server_token key in /a0/usr/settings.json -> belt-and-braces for UI
#      settings consumers; kept in sync with the Vault key on every boot.
#
# Secrets never appear in the image, in git, or in compose config — only in
# Vault and in the runtime state volume.
set -eu

SETTINGS_FILE="${A0_SETTINGS_FILE:-/a0/usr/settings.json}"

# LYL-M-INFRA-021: The runtime state volume (/a0/usr) is seeded EMPTY on fresh
# deployments (.dockerignore keeps only the .gitkeep markers), but the Agent
# Zero loaders assume the standard usr/ sub-layout exists — usr/plugins is
# listdir()'d during preload and a missing dir is fatal. Create the layout
# here: every boot, idempotent, non-destructive (never deletes or overwrites),
# so both fresh and pre-existing volumes start cleanly.
mkdir -p /a0/usr/plugins /a0/usr/agents /a0/usr/knowledge /a0/usr/skills \
    /a0/usr/workdir /a0/usr/chats /a0/usr/uploads

fetch_vault_field() {
    [ -n "${VAULT_ADDR:-}" ] || return 1
    [ -n "${VAULT_TOKEN_FILE:-}" ] && [ -f "$VAULT_TOKEN_FILE" ] || return 1
    # The field name travels as an argv argument: an inline VAR=value
    # assignment on the first pipeline stage does not reach python.
    curl -fsS --cacert "${VAULT_CACERT:-/run/loyallia-vault/ca.crt}" \
        -H "X-Vault-Token: $(cat "$VAULT_TOKEN_FILE")" \
        "${VAULT_ADDR}/v1/${VAULT_SECRET_PATH:-secret/data/loyallia/development}" \
        | python -c 'import json,sys
try:
    print(json.load(sys.stdin)["data"]["data"].get(sys.argv[1], ""))
except Exception:
    print("")' "$1"
}

fetch_vault_key() {
    fetch_vault_field ai_agent_api_key
}

# LYL-M-INFRA-022: Vault can be unreachable or sealed during cluster/VM
# startup (observed 2026-12-04: a compose-wide restart left vault sealed and
# this entrypoint crash-looped on its hard FATAL). Retry the fetch with a
# bounded budget instead: waiting ~3 min for Vault is far cheaper than a
# restart loop. fetch_vault_key prints "" on failure, so gate on non-empty.
# Only fall through to the FATAL below when the budget is exhausted (the
# container restart policy then takes over).
if [ -z "${A0_SET_MCP_SERVER_TOKEN:-}" ]; then
    a0_attempt=1
    a0_max_attempts=36
    while [ "$a0_attempt" -le "$a0_max_attempts" ]; do
        KEY="$(fetch_vault_key || true)"
        if [ -n "$KEY" ]; then
            A0_SET_MCP_SERVER_TOKEN="$KEY"
            break
        fi
        if [ $((a0_attempt % 6)) -eq 0 ]; then
            echo "loyallia-entrypoint: waiting for Vault (attempt ${a0_attempt}/${a0_max_attempts})" >&2
        fi
        a0_attempt=$((a0_attempt + 1))
        sleep 5
    done
fi

if [ -z "${A0_SET_MCP_SERVER_TOKEN:-}" ]; then
    echo "loyallia-entrypoint: FATAL ai_agent_api_key unavailable (Vault fetch failed and no A0_SET_MCP_SERVER_TOKEN provided)" >&2
    exit 1
fi
export A0_SET_MCP_SERVER_TOKEN

# Optional read-only Loyallia Agent API credentials for the loyallia_data tool
# (agents/loyallia-*/tools/loyallia_data.py). Absent in Vault => the tool
# reports "not connected"; boot never fails and no default secret is used.
if [ -z "${LOYALLIA_AGENT_API_KEY:-}" ]; then
    LOYALLIA_AGENT_API_KEY="$(fetch_vault_field ai_agent_data_api_key || true)"
fi
if [ -n "${LOYALLIA_AGENT_API_KEY:-}" ]; then
    export LOYALLIA_AGENT_API_KEY
fi
if [ -z "${LOYALLIA_API_BASE_URL:-}" ]; then
    LOYALLIA_API_BASE_URL="$(fetch_vault_field ai_agent_data_base_url || true)"
fi
if [ -n "${LOYALLIA_API_BASE_URL:-}" ]; then
    export LOYALLIA_API_BASE_URL
fi

A0_SETTINGS_VALUE="$A0_SET_MCP_SERVER_TOKEN" A0_SETTINGS_FILE="$SETTINGS_FILE" python - <<'EOF'
import json, os, pathlib, sys

path = pathlib.Path(os.environ["A0_SETTINGS_FILE"])
data = None
if path.exists():
    try:
        parsed = json.loads(path.read_text() or "{}")
        if isinstance(parsed, dict):
            data = parsed
    except Exception:
        data = None
    if data is None:
        # NEVER clobber config we cannot read or parse. (2026-10-16: a boot
        # race on this file silently replaced the full agent config with just
        # the token.) Leave the file untouched; the token is still injected
        # via A0_SET_MCP_SERVER_TOKEN (settings.py patch P1).
        print(
            f"loyallia-entrypoint: WARNING {path} unreadable or invalid JSON - "
            "leaving it untouched",
            file=sys.stderr,
        )
if data is not None:
    data["mcp_server_token"] = os.environ["A0_SETTINGS_VALUE"]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=4, ensure_ascii=False))
EOF

# LYL guard: python-dotenv crashes the whole app on an unreadable /a0/usr/.env
# (observed: root-created 0600 file on the state volume -> PermissionError at
# boot). Content the app cannot read is unusable to it anyway, so drop the file
# and let the runtime recreate what it needs (volume dir is app-user owned).
A0_DOTENV="${A0_SETTINGS_FILE:-/a0/usr/settings.json}"
A0_DOTENV="$(dirname "$A0_DOTENV")/.env"
if [ -e "$A0_DOTENV" ] && [ ! -r "$A0_DOTENV" ]; then
    rm -f "$A0_DOTENV" 2>/dev/null || true
    if [ -e "$A0_DOTENV" ]; then
        echo "loyallia-entrypoint: FATAL unreadable $A0_DOTENV cannot be removed" >&2
        exit 1
    fi
    echo "loyallia-entrypoint: removed unreadable $A0_DOTENV (would crash python-dotenv at boot)" >&2
fi

# LYL warm-up: pre-import the ML stack before serving so the first chat request
# does not pay the model-load cost. (Historical note: the 2026-10-16
# "Could not import module 'CodeCarbonCallback'" failures were NOT an import
# race — the verified root causes were a PyPI-vs-CPU wheel-flavor mismatch
# between torch and torchvision and a missing codecarbon dependency, fixed in
# requirements.txt and the Dockerfile build-time smoke test on 2026-12-08.)
# preload.py exists for exactly this; a warm-up failure must never block boot.
( cd /a0 && python preload.py ) 2>/dev/null \
    || echo "loyallia-entrypoint: WARNING preload warm-up failed (continuing)" >&2

exec "$@"
