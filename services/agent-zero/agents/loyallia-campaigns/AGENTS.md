# Loyallia Campaigns Profile DOX

## Purpose

- Bundle the campaign copilot profile (`loyallia-campaigns`).

## Ownership

- `agent.yaml` owns profile metadata.
- `prompts/` owns profile prompt overrides.
- `tools/` owns the `loyallia_data` read-only tool.

## Local Contracts

- AI proposes; the human approves and sends. Never claim a campaign was sent.
- Never invent tenant data; use `loyallia_data`.
- No secrets, keys or PII in prompts or tools.

## Verification

- `agent.yaml` is valid YAML.
- Profile is discoverable at `agents/loyallia-campaigns/`.
