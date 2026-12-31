#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# LOYALLIA — Deploy Loyallia Agent Zero profiles into the runtime container
# =============================================================================
#
# Copies every bundled services/agent-zero/agents/loyallia-* profile into the
# running agent's user profile directory (/a0/usr/agents/) and restarts the
# agent so the new profiles are discovered. No image rebuild is required.
#
# Profiles are also baked into the image at build time (/a0/agents/) by the
# existing Dockerfile COPY; /a0/usr/agents/ takes precedence over bundled
# profiles, so this script also refreshes an already-built image.
#
# Secrets: this script never reads, writes or prints secrets. The optional
# loyallia_data tool reads LOYALLIA_AGENT_API_KEY from the agent environment
# (injected at boot from Vault key ai_agent_data_api_key by
# docker/loyallia-entrypoint.sh).
#
# Usage:
#   ./deploy/scripts/deploy_agent_profiles.sh [--no-restart]
#
# Exit codes: 0 deployed, 1 configuration/input error, 2 copy/verify failure.

AGENT_CONTAINER="${AGENT_CONTAINER:-loyallia-ai-agent}"
PROFILES_SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../services/agent-zero/agents" && pwd)"
RESTART=true

for arg in "$@"; do
    case "$arg" in
        --no-restart) RESTART=false ;;
        *) printf '[deploy-agent-profiles] unknown option: %s\n' "$arg" >&2; exit 1 ;;
    esac
done

log() { printf '[deploy-agent-profiles] %s\n' "$*" >&2; }
die() { local code="$1"; shift; log "ERROR: $*"; exit "$code"; }

docker inspect "$AGENT_CONTAINER" >/dev/null 2>&1 || die 1 "container not found: $AGENT_CONTAINER"
[ "$(docker inspect -f '{{.State.Running}}' "$AGENT_CONTAINER")" = "true" ] || die 1 "$AGENT_CONTAINER is not running"

shopt -s nullglob
profiles=("$PROFILES_SRC"/loyallia-*)
[ "${#profiles[@]}" -gt 0 ] || die 1 "no loyallia-* profiles found under $PROFILES_SRC"

docker exec "$AGENT_CONTAINER" mkdir -p /a0/usr/agents || die 2 "cannot create /a0/usr/agents"

for profile_dir in "${profiles[@]}"; do
    name="$(basename "$profile_dir")"
    [ -f "$profile_dir/agent.yaml" ] || die 1 "missing agent.yaml in $name"
    docker cp "$profile_dir" "$AGENT_CONTAINER:/a0/usr/agents/" || die 2 "copy failed for $name"
    docker exec "$AGENT_CONTAINER" test -f "/a0/usr/agents/$name/agent.yaml" \
        || die 2 "verification failed for $name"
    log "deployed profile $name"
done

# Files copied by docker cp are root-owned; the agent runs as uid 1000 (a0).
docker exec -u 0 "$AGENT_CONTAINER" chown -R a0:a0 /a0/usr/agents >/dev/null 2>&1 || \
    log "WARNING: could not chown /a0/usr/agents (profiles are still readable)"

if [ "$RESTART" = true ]; then
    log "restarting $AGENT_CONTAINER to reload profiles..."
    docker restart "$AGENT_CONTAINER" >/dev/null || die 2 "restart failed"
    for _ in $(seq 1 40); do
        st="$(docker inspect -f '{{.State.Health.Status}}' "$AGENT_CONTAINER" 2>/dev/null || echo unknown)"
        [ "$st" = "healthy" ] && break
        sleep 3
    done
    [ "${st:-unknown}" = "healthy" ] || die 2 "agent did not become healthy after restart (status=${st:-unknown})"
    log "agent healthy — profiles active"
else
    log "restart skipped (--no-restart); new profiles load on the next agent restart"
fi
