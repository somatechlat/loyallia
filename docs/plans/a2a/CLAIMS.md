# A2A CLAIMS — Loyallia (SOMA-BR-CORD-A2A-001)

| path/prefix | agent-id | task-id | ISO timestamp | status |
|---|---|---|---|---|
| docker-compose.yml (RAM caps + celery healthcheck bounds) | opencode-ses_ebf611fd | task-cluster-stabilize | 2026-10-15T23:42:32Z | ACTIVE |
| docker-compose.test.yml (RAM cap) | opencode-ses_ebf611fd | task-cluster-stabilize | 2026-10-15T23:42:32Z | ACTIVE |
| backend/apps/agent_api/api.py | opencode-ses_ebf611fd | task-review-fixes | 2026-10-15T23:42:32Z | ACTIVE |
| backend/apps/ai/models.py | opencode-ses_ebf611fd | task-review-fixes | 2026-10-15T23:42:32Z | ACTIVE |
| frontend/src/app/api/chat/route.ts | opencode-ses_ebf611fd | task-review-fixes | 2026-10-15T23:42:32Z | ACTIVE |
| frontend/src/app/(dashboard)/programs/[id]/page.tsx + frontend/src/components/wallet/serialization.ts + frontend/src/components/wallet/studio/WalletStudio.tsx (designer save fixes) | opencode-ses_ebf611fd | task-wallet-designer-save | 2026-12-04T16:04:55Z | ACTIVE |
| backend/apps/api/management/commands/{migrate,reset_rate_limits}.py + docker-compose.yml (rate-limit env passthrough) | opencode-ses_ebf611fd | task-migrate-guard | 2026-12-04T16:04:55Z | ACTIVE |
| frontend/src/components/programs/configs/StampConfig.tsx + frontend/src/lib/i18n/locales/*.json (stamps_required copy) | opencode-ses_ebf611fd | task-stamp-semantics | 2026-12-04T16:04:55Z | ACTIVE |
| frontend/tests/e2e/suite/{24,33,46}-*.spec.ts (drift repairs + save round-trip assert) | opencode-ses_ebf611fd | task-e2e-drift | 2026-12-04T16:04:55Z | ACTIVE |
| frontend/src/lib/{credit-expiry,card-display-name}.ts + frontend/tests/unit/{credit-expiry,card-display-name,cashback-expiry-config}.* + frontend/src/components/programs/{configs/SmallConfigs.tsx,new/ProgramReviewStep.tsx,constants.tsx} + frontend/src/components/wallet/studio/{SaveTemplateModal,WalletStudio}.tsx + frontend/src/app/(dashboard)/programs/new/page.tsx + frontend/src/lib/i18n/locales/{es,en}.json + backend/apps/cards/models.py + backend/tests/models/test_customers.py (CBK-01 + CPN-05) | opencode-ses_db914e96 | task-cbk01-cpn05 | 2026-12-05T16:36:50Z | DONE |
| backend/** (dead code removal: wallet_ai_designs_month quota + WalletAIDesignLog, common/management/commands/{validate_env,validate_runtime_environment}.py; ruff format+lint; pyright fixes) | opencode-ses_db8d8693 | task-backend-deadcode-style-types | 2026-12-05T17:04:48Z | ACTIVE |

- 2026-12-05 | agent: opencode-main | scope: scripts/ (root-level cleanup) | status: ACTIVE | note: removed unreferenced one-off generators + orphaned root artifacts
| frontend/** (reset-password pre-hydration token preservation + suite 40 determinism + dead export sweep) | opencode-ses_db8d8693 | task-40-password-recovery | 2026-12-05T17:42:40Z | DONE |
