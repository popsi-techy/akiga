---
"@akiga/design-system-app": patch
---

My Assets (end-user console) is now a real page with four tabs — Applications, Entitlements, Technical Role, Business Role — each a searchable, selectable table of what the signed-in user holds, replacing the empty placeholder. Each table has an Access till column, a row actions menu with Extend access, row checkboxes, and a per-tab Request button; selecting rows docks a selection bar over the table (N selected · Select all/Clear · Extend access · dismiss) matching the access-certification review pattern. Extend and Request are stubs that toast for now. Data is read from the shared seed via a new my-assets helper (applications and entitlements from the user's accounts; roles from membership; a deterministic per-asset expiry), with entitlement/role risk shown as a RiskScoreChip.
