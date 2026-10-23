---
"@akiga/design-system-app": minor
---

App Accounts, Entitlements and Orphan Accounts now match the Application Resources lists. They share one set of columns (`appResources.tsx`) with an added Application column, plus Application / Type / Status filters, Export, and the Add New split button (form or CSV). Adding from a global page asks for the application; editing keeps the record on its own application.

App accounts gain a lifecycle status (Active / Disabled), set in the account form and shown with a dot.

The detail pages get an Edit button in the header that opens the same drawer, and an Overview with every attribute the form edits, in two balanced cards.

`/iga/orphan-accounts`, the sidebar's Orphan Accounts entry, now exists. It shows App Accounts narrowed to accounts no user identity owns, with export only.
