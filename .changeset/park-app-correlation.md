---
"@akiga/design-system-app": patch
---

Correlation is parked on applications behind `APP_CORRELATION_ENABLED` (off). The Sync tab drops its Reconciliation / Correlation rail and shows the inventory at full width, the setup checklist's Sync step loses its Correlation sub-step, and the sync preview no longer shows a Correlation block. Nothing is deleted; turning the flag back on restores all three.
