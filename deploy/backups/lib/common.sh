#!/usr/bin/env bash
# =============================================================================
# LOYALLIA — COMMON SHELL UTILITIES
# =============================================================================
# Shared primitives for the remaining shell tooling: the bootstrap Vault
# rescue-export (via lib/encrypt.sh). Pure utilities only — no environment
# logic, no paths.
# =============================================================================

set -euo pipefail

# --- Colors ------------------------------------------------------------------
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m'

# --- Logging -----------------------------------------------------------------
log()   { echo -e "${GREEN}[backup]${NC} $*"; }
warn()  { echo -e "${YELLOW}[warn]${NC} $*"; }
err()   { echo -e "${RED}[error]${NC} $*" >&2; }
info()  { echo -e "${CYAN}[info]${NC} $*"; }
step()  {
    echo ""
    echo -e "${MAGENTA}════════════════════════════════════════════════════════════${NC}"
    echo -e "${MAGENTA}  $1${NC}"
    echo -e "${MAGENTA}════════════════════════════════════════════════════════════${NC}"
}

# --- Error handling ----------------------------------------------------------
die() {
    err "$1"
    exit 1
}

# --- Require command ---------------------------------------------------------
require_cmd() {
    if ! command -v "$1" &>/dev/null; then
        die "Required command not found: $1"
    fi
}

# --- Timestamp ---------------------------------------------------------------
timestamp() {
    date +"%Y%m%d_%H%M%S"
}
