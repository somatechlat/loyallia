# Loyallia Help Profile DOX

## Purpose

- Bundle the Loyallia dashboard assistant profile (`loyallia-help`).
- This is the default `ai_agent_profile` platform setting.

## Ownership

- `agent.yaml` owns profile metadata.
- `prompts/` owns profile prompt overrides.
- `tools/` owns the `loyallia_data` read-only tool.

## Local Contracts

- Reply in the user's language (Spanish default).
- Never invent tenant data; use `loyallia_data`.
- No secrets, keys or PII in prompts or tools.

## Verification

- `agent.yaml` is valid YAML.
- Profile is discoverable at `agents/loyallia-help/`.
