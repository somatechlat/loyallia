#!/usr/bin/env bash
# =============================================================================
# LOYALLIA BACKUP — MINIO CLIENT WRAPPER (Avender Offsite)
# =============================================================================
# Uploads/downloads backups to/from Avender MinIO server.
# Uses boto3 via Python (more reliable than mc binary).
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"

# --- Configuration (Vault is the single source of truth) ---------------------
# Secret values NEVER live in Git. Every value below resolves in order:
#   1. Environment — callers that already resolved the value from Vault.
#   2. HashiCorp Vault KV v2 at $VAULT_SECRET_PATH
#      (default matches common/vault.py: secret/data/loyallia/development).
# Vault keys: offsite_minio_endpoint, offsite_minio_bucket, offsite_minio_region,
#             offsite_minio_access_key, offsite_minio_secret_key

export VAULT_SECRET_PATH="${VAULT_SECRET_PATH:-secret/data/loyallia/development}"

_vault_token() {
    if [ -n "${VAULT_TOKEN:-}" ]; then
        printf '%s' "$VAULT_TOKEN"
        return 0
    fi
    for f in "${VAULT_TOKEN_FILE:-}" /run/loyallia-vault/app-token /run/loyallia-vault/token /vault/runtime/app-token; do
        if [ -n "$f" ] && [ -r "$f" ]; then
            cat "$f"
            return 0
        fi
    done
    # Host fallback: the runtime app token lives inside the vault container.
    if docker exec loyallia-vault cat /vault/runtime/app-token 2>/dev/null; then
        return 0
    fi
    docker exec loyallia-vault sh -c 'cat /vault/file/init.json' 2>/dev/null | \
        python3 -c 'import json,sys; print(json.load(sys.stdin)["root_token"], end="")' 2>/dev/null
}

_vault_get() {
    _vault_token | KEY="$1" python3 -c '
import json, os, ssl, sys, urllib.request

addr = os.environ.get("VAULT_ADDR", "https://127.0.0.1:33908")
path = os.environ.get("VAULT_SECRET_PATH", "secret/data/loyallia/development")
token = sys.stdin.read().strip()
if not token:
    sys.exit(1)
ctx = ssl.create_default_context()
if os.environ.get("VAULT_CACERT"):
    ctx.load_verify_locations(os.environ["VAULT_CACERT"])
else:
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
req = urllib.request.Request(f"{addr}/v1/{path}", headers={"X-Vault-Token": token})
data = json.load(urllib.request.urlopen(req, context=ctx, timeout=10))
print(data["data"]["data"].get(os.environ["KEY"], ""), end="")
'
}

MINIO_ENDPOINT="${MINIO_ENDPOINT:-$(_vault_get offsite_minio_endpoint || true)}"
MINIO_BUCKET="${MINIO_BUCKET:-$(_vault_get offsite_minio_bucket || true)}"
MINIO_REGION="${MINIO_REGION:-$(_vault_get offsite_minio_region || true)}"
MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY:-$(_vault_get offsite_minio_access_key || true)}"
MINIO_SECRET_KEY="${MINIO_SECRET_KEY:-$(_vault_get offsite_minio_secret_key || true)}"

MINIO_BUCKET="${MINIO_BUCKET:-backups}"
MINIO_REGION="${MINIO_REGION:-us-east-1}"

[ -n "$MINIO_ENDPOINT" ]   || die "offsite_minio_endpoint not set (Vault $VAULT_SECRET_PATH or MINIO_ENDPOINT env)"
[ -n "$MINIO_ACCESS_KEY" ] || die "offsite_minio_access_key not set (Vault $VAULT_SECRET_PATH or MINIO_ACCESS_KEY env)"
[ -n "$MINIO_SECRET_KEY" ] || die "offsite_minio_secret_key not set (Vault $VAULT_SECRET_PATH or MINIO_SECRET_KEY env)"

# --- Python boto3 helper -----------------------------------------------------
# Credentials are passed via the child environment, never on the command line.
_boto3() {
    MINIO_ENDPOINT="$MINIO_ENDPOINT" \
    MINIO_ACCESS_KEY="$MINIO_ACCESS_KEY" \
    MINIO_SECRET_KEY="$MINIO_SECRET_KEY" \
    MINIO_REGION="$MINIO_REGION" \
    python3 -c "
import os, sys, boto3
from botocore.config import Config
from botocore.exceptions import ClientError

endpoint = os.environ['MINIO_ENDPOINT']
access_key = os.environ['MINIO_ACCESS_KEY']
secret_key = os.environ['MINIO_SECRET_KEY']
region = os.environ['MINIO_REGION']

config = Config(
    signature_version='s3v4',
    retries={'max_attempts': 3, 'mode': 'standard'}
)

s3 = boto3.client(
    's3',
    endpoint_url=endpoint,
    aws_access_key_id=access_key,
    aws_secret_access_key=secret_key,
    region_name=region,
    config=config
)

${1}
" 2>&1
}

# --- Check connectivity ------------------------------------------------------
minio_check_connectivity() {
    local result
    result=$(_boto3 "
try:
    s3.list_buckets()
    print('OK')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
") || true

    if echo "$result" | grep -q "^OK"; then
        log "MinIO connectivity OK ($MINIO_ENDPOINT)"
        return 0
    else
        err "MinIO connectivity FAILED: $result"
        return 1
    fi
}

# --- Upload file -------------------------------------------------------------
# Usage: minio_upload <local_path> <remote_key>
minio_upload() {
    local local_path="$1"
    local remote_key="$2"

    if [ ! -f "$local_path" ]; then
        die "Cannot upload: file not found: $local_path"
    fi

    local result
    result=$(_boto3 "
try:
    s3.upload_file('$local_path', '$MINIO_BUCKET', '$remote_key')
    print('OK')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
") || true

    if echo "$result" | grep -q "^OK"; then
        log "Uploaded: $local_path → s3://$MINIO_BUCKET/$remote_key"
        return 0
    else
        die "Upload failed: $result"
    fi
}

# --- Download file -----------------------------------------------------------
# Usage: minio_download <remote_key> <local_path>
minio_download() {
    local remote_key="$1"
    local local_path="$2"

    ensure_dir "$(dirname "$local_path")"

    local result
    result=$(_boto3 "
try:
    s3.download_file('$MINIO_BUCKET', '$remote_key', '$local_path')
    print('OK')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
") || true

    if echo "$result" | grep -q "^OK"; then
        log "Downloaded: s3://$MINIO_BUCKET/$remote_key → $local_path"
        return 0
    else
        die "Download failed: $result"
    fi
}

# --- List objects ------------------------------------------------------------
# Usage: minio_list <prefix>
minio_list() {
    local prefix="$1"

    _boto3 "
try:
    paginator = s3.get_paginator('list_objects_v2')
    for page in paginator.paginate(Bucket='$MINIO_BUCKET', Prefix='$prefix'):
        for obj in page.get('Contents', []):
            print(f\"{obj['Key']}\t{obj['Size']}\t{obj['LastModified']}\")
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
"
}

# --- Delete object -----------------------------------------------------------
# Usage: minio_delete <remote_key>
minio_delete() {
    local remote_key="$1"

    local result
    result=$(_boto3 "
try:
    s3.delete_object(Bucket='$MINIO_BUCKET', Key='$remote_key')
    print('OK')
except Exception as e:
    print(f'FAIL: {e}')
    sys.exit(1)
") || true

    if echo "$result" | grep -q "^OK"; then
        log "Deleted: s3://$MINIO_BUCKET/$remote_key"
        return 0
    else
        die "Delete failed: $result"
    fi
}

# --- Verify upload exists ----------------------------------------------------
# Usage: minio_exists <remote_key>
minio_exists() {
    local remote_key="$1"

    local result
    result=$(_boto3 "
try:
    s3.head_object(Bucket='$MINIO_BUCKET', Key='$remote_key')
    print('OK')
except ClientError as e:
    if e.response['Error']['Code'] == '404':
        print('NOT_FOUND')
    else:
        print(f'FAIL: {e}')
        sys.exit(1)
") || true

    if echo "$result" | grep -q "^OK"; then
        return 0
    else
        return 1
    fi
}

# --- Main (for direct execution) ---------------------------------------------
if [ "${BASH_SOURCE[0]}" = "${0}" ]; then
    case "${1:-}" in
        check)
            minio_check_connectivity
            ;;
        upload)
            minio_upload "$2" "$3"
            ;;
        download)
            minio_download "$2" "$3"
            ;;
        list)
            minio_list "${2:-}"
            ;;
        delete)
            minio_delete "$2"
            ;;
        *)
            echo "Usage: $0 {check|upload|download|list|delete} [args...]"
            exit 1
            ;;
    esac
fi
