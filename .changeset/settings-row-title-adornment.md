---
"@akiga/design-system-app": minor
---

`SettingsRow` gains `titleAdornment`, a small mark after the title (usually a `StatusChip`).
The connector event rows use it to roll up their API calls — Configured, n of m incomplete,
or Not set up — and drop the separate attribute-mapping picker, since mapping now lives on
each call's card in the API call drawer. The row switch explains that it turns every call of
that event on or off.
