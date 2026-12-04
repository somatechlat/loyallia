# A2A LEDGER — Loyallia

| ISO timestamp | agent-id | ACTION | detail |
|---|---|---|---|
| 2026-10-15T23:42:32Z | opencode-ses_ebf611fd | OPEN | Session review + cluster stabilization (RAM caps, healthchecks, gate runs). Claims filed in CLAIMS.md. |
| 2026-12-04T16:04:55Z | opencode-ses_ebf611fd | CLAIM | Wallet designer save fixes (persist from program edit page, non-destructive config parse, save error surfacing), migrate guard vs PgBouncerRouter silent no-op (local DB drift repaired), reset_rate_limits command + enroll budget env passthrough, stamps_required wizard copy corrected to goal semantics, e2e drift repairs for suites 24/33/46. Claims filed in CLAIMS.md. |
| 2026-12-04T18:25:00Z | opencode-ses_ebf611fd | CLAIM | API route precedence + error mapping: /customers/segments/ shadowing (500) fixed by mounting segment_router before customers_router, double-prefixed /segments/segments/ routes deduplicated to frontend contract, malformed resource IDs now 404 (common/shortcuts.py get_object_or_404 wrapper + Http404/DjangoValidationError global handlers). New tests test_customer_segment_routes.py (6). Gates: backend 1049 passed/4 skipped, unit 920, e2e 19/19 designer + 6/6 campaign + 34/34 customers+programs, live probes 5/5. |
