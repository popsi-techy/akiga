---
"@akiga/design-system-app": patch
---

FilterDrawer options can show an avatar and a second line.

`FilterOption` gains `avatar` (person or entity) and `description`. An option with
`avatar` renders through IdentityCell, so a person in a filter reads exactly as in
the table: letter avatar, name, email under it. The SoD Policy Violation filters
use it for users, reviewers and policies.
