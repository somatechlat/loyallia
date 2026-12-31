# Loyallia Rewards Profile DOX

## Purpose

- Bundle the loyalty rewards advisor profile (`loyallia-rewards`).

## Ownership

- `agent.yaml` owns profile metadata.
- `prompts/` owns profile prompt overrides.
- `tools/` owns the `loyallia_data` read-only tool.

## Local Contracts

- Advise only; the owner applies program changes.
- Never invent tenant data; use `loyallia_data`.
- No secrets, keys or PII in prompts or tools.

## Verification

- `agent.yaml` is valid YAML.
- Profile is discoverable at `agents/loyallia-rewards/`.
