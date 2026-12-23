---
"@akiga/design-system-app": minor
---

Onboarding form builder rebuilt canvas first. The form sits in the middle the way requesters get it, with the always-asked fields locked on top. A collapsible field library lists twelve types (short and long text, number, email, phone, dropdown, multi-select, radio group, checkbox, date, date range, file upload); drag one onto the form, where a faded copy shows where it lands while the other fields slide aside (as on the dashboard), or click to add it under the selected field. Fields reorder by drag with a sliding animation, and a selected field gets a contextual toolbar (required, half or full row, move, duplicate, remove) and a settings panel beside the form that shows only what its type needs: an options editor with reorder and paste, length and number ranges, allowed days, file types. Undo and redo, keyboard shortcuts, and a Build / Preview switch whose preview shows the form as it appears in the onboarding drawer, fillable to try. Create Form now starts from a templates page (Blank, Contractor) with search and categories; versions open in a drawer with the workflow version cards.

Section headings: a Section item (Layout group) adds a heading with an optional description that groups the fields under it, up to the next section. Sections always span the row, take no answer, are skipped by validation and are not counted as fields; the contractor template starts with Engagement and Access Needed.

The builder and its preview now show the request exactly as the Onboard External User drawer opens: Identity Type, then Person, Access, and Sponsor and Justification, locked. A form's own sections use the DS FormSection like the drawer's, with an icon picked from a short set and an optional hint; fields before the first section sit under "{Type} Details". The drawer's Sponsor picker shows each person's avatar.

RowActions takes `menuItems`: rarer row actions listed in its kebab above Remove, which stays last behind a divider. The onboarding forms list uses it for Edit as New.

Menu takes `align="center"`, for a trigger as wide as its area. The form builder adds fields from a line between rows, or in the empty half beside a field.
