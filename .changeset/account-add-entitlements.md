---
"@akiga/design-system-app": minor
---

App account detail: the Entitlements tab gets Add Entitlements (in its header, or in the empty state when the account holds none). It opens a two-pane drawer like the Baseline drawer: search, a selectable table of every application's entitlements the account does not hold yet (Entitlement with an info hover card, Application with its logo, Description, Risk Score), an Application filter (an account can hold entitlements from several applications), and a Selected rail. Entitlements added to a seeded account are kept as an overlay in the accounts store and merged wherever the account is read, so the entitlement's App Accounts count updates too.
