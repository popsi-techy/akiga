---
"@akiga/design-system-app": minor
---

MultiSelect gains `pageSize`: a long option list loads lazily, opening with that many options and adding the next batch from a "Load More (n)" link under them. Chosen options always render, loaded or not. `SelectOption` gains an optional `icon`, shown in MultiSelect menu rows (app logos, avatars). Filter V1 in the account Add Entitlements demo is now an application MultiSelect ("All Applications", 10 at a time).
