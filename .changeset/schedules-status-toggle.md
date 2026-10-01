---
"@akiga/design-system-app": patch
---

Reworked the Schedules table:

- The enabled/paused column is now an inline Switch instead of a read-only chip — flip a subscription on or off in place (with a toast), rather than reaching for the row menu. Renamed the column "State" → "Status", dropped the now-redundant Pause/Resume row action, and the toggle click no longer opens the edit drawer. Status filtering still works.
- Split the schedule's type (framework / "Operational report" / "Custom report") out of the Schedule cell into its own "Type" column, shown as a neutral chip; the Schedule cell is now just avatar + name.
- Dropped the secondary sub-lines from Cadence (the "covers" window) and Next run (the timezone) — both remain editable in the schedule drawer — and rebalanced column widths so every column fits.
