---
"@akiga/design-system-app": patch
---

The Extend access drawer's step-1 table now shows an info icon beside each entitlement name that opens the shared `EntitlementTip` hover card (application, description and risk score — the same card used in the SoD violation review), and the standalone Risk column has been removed since risk now lives in the card. Non-entitlement rows simply get no icon. `EntitlementTip` is exported from the directory barrel; the fuller catalog row is resolved by id via `resolveEntitlements`.
