---
"@akiga/design-system-app": minor
---

Report delivery scheduling is now a compact toolbar control instead of a persistent panel. Scheduling email delivery is a set-once, glance-rarely job, but the old ~300px "Scheduled delivery" panel sat above the register table (the actual content) on every visit — and duplicated a "Schedule delivery" button already in the toolbar.

`ReportDeliveryButton` replaces that panel: when nothing is scheduled it is the "Schedule delivery" call to action; once scheduled it collapses to a status button (the cadence, e.g. "Weekly delivery", or a count) that opens a popover with each schedule's next run, last run and state, plus links to add another or open Reports → Schedules. Used on the operational register view (freeing ~5 more table rows above the fold) and dropped from the custom-report editor, which already has a schedule action in its toolbar. Removes `ReportDeliverySchedulePanel`.
