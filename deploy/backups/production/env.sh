#!/usr/bin/env bash
# =============================================================================
# LOYALLIA BACKUP — PRODUCTION ENVIRONMENT CONFIG
# =============================================================================
# THIS FILE IS FOR PRODUCTION ONLY.
# NO development paths. NO development compose files.
# Hardcoded. No --env flag. No auto-detection.
# =============================================================================

set -euo pipefail

# --- Identity ----------------------------------------------------------------
DEPLOY_ENV="production"
COMPOSE_FILE="docker-compose.yml"
COMPOSE_PROD_FILE="docker-compose.prod.yml"

# --- Paths -------------------------------------------------------------------
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
BACKUP_DIR="/var/backups/loyallia"
LOG_DIR="/var/log/loyallia"
TEMP_DIR="/tmp/loyallia-backups"

# --- Offsite prefix ----------------------------------------------------------
OFFSITE_PREFIX="loyallia/production"

# --- Database ----------------------------------------------------------------
# The live production database is loyallia_dev (see LOYALLIA-DOC-DEPLOYMENT_GUIDE.md).
# The legacy "loyallia" database was dropped on 2026-12-09 after an encrypted
# safety copy; scripts that hardcoded it fail outright.
DB_NAME="loyallia_dev"

# --- Vault path --------------------------------------------------------------
# NOTE the historical naming: on this deployment the live production secrets are
# under secret/data/loyallia/development — it is the only path that carries the
# offsite_minio_* keys this CLI needs (endpoint, region, bucket, access/secret).
# secret/data/loyallia/production holds a 52-key subset without any offsite keys.
VAULT_SECRET_PATH="secret/data/loyallia/development"

# --- Compose command ---------------------------------------------------------
COMPOSE_CMD="docker compose -f $PROJECT_ROOT/$COMPOSE_FILE -f $PROJECT_ROOT/$COMPOSE_PROD_FILE"

# --- Ensure directories exist ------------------------------------------------
mkdir -p "$BACKUP_DIR" "$LOG_DIR" "$TEMP_DIR"
