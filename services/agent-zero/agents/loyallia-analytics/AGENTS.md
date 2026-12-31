# Loyallia Analytics Profile DOX

## Purpose

- Bundle the retention and analytics advisor profile (`loyallia-analytics`).

## Ownership

- `agent.yaml` owns profile metadata.
- `prompts/` owns profile prompt overrides.
- `tools/` owns the `loyallia_data` read-only tool.

## Local Contracts

- Never invent metrics; use `loyallia_data` and say when data is missing.
- Give ranked, practical actions.
- No secrets, keys or PII in prompts or tools.

## Verification

- `agent.yaml` is valid YAML.
- Profile is discoverable at `agents/loyallia-analytics/`.
