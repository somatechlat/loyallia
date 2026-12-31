### loyallia_data
Read-only tenant data from the Loyallia backend.
Use it before answering questions about this tenant's customers, programs, transactions or metrics.
Never invent numbers. If the tool says it is not connected, say so.

Arguments in `tool_args`:
- `action`: one of `context`, `customers_summary`, `programs`, `analytics_overview`, `transactions_recent`

Example:

`{"tool_name":"loyallia_data","tool_args":{"action":"analytics_overview"}}`
