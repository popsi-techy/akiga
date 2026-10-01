---
"@akiga/design-system-app": patch
---

The Extend access / Resubmit drawer now speaks **tenure** instead of "validity" (and "expiry"), aligning with the Tenure column already used in the request summary: the columns read **Current tenure** / **New tenure**, the bulk strip trigger is **Set tenure**, and the subtitles say "Set a new tenure…" / "Set the tenure…". The internal components were renamed to match (`ValidityText` → `TenureText`, `NewValidityControl` → `NewTenureControl`), along with their call sites and comments.
