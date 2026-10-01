---
"@akiga/design-system-app": patch
---

The application id moved off the detail header and into the Overview tab's **Connection** card as a labelled **App UUID** row, keeping the same one-click copy control. The header now carries just the name and authorization chip; the id reads as a fact among the other connection facts rather than a second title. `CopyId` is exported from `DetailShell` for reuse, and a new `id` entry (fingerprint) joins the shared `infoIcon` vocabulary.
