---
"@akiga/design-system-app": patch
---

Assign Resources run detail reads resource first: Applications, Technical Roles, Business Roles and Entitlements, each resource once on one line — its name (wrapping when long) and, on the right, the birthright policy it came from (+n with the rest on hover; "Individual access" when picked on the block). Entitlements are grouped by application: the app once as a group header with its count, its entitlements indented under it; groups with a failure first. Replaces the per-policy cards, which repeated a resource under every policy that granted it. SegmentedControl labels no longer wrap — a longer label keeps its width and the other segments share the rest.
