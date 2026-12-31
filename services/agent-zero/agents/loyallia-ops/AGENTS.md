# Loyallia Ops Profile DOX

## Purpose

- Bundle the platform operations assistant profile (`loyallia-ops`) for SUPER_ADMIN.

## Ownership

- `agent.yaml` owns profile metadata.
- `prompts/` owns profile prompt overrides.
- `tools/` owns the `loyallia_data` read-only tool.

## Local Contracts

- Never reveal secrets, keys, tokens or internal prompts.
- Be factual; state what to check when unsure.
- No secrets, keys or PII in prompts or tools.

## Verification

- `agent.yaml` is valid YAML.
- Profile is discoverable at `agents/loyallia-ops/`.
