---
"@akiga/design-system": minor
---

`DatePicker` takes an optional time and an optional Permanent switch.

Pass `time` (24-hour `HH:MM`) and the field reads "Dec 24, 2026, 11:59 PM". Its dropdown then holds
a Set Date field, a Set Time field, an optional `timeNote` (for example which timezone the time is
in) and Cancel / Save. With `allowPermanent` a Permanent switch ("Access has no expiry date") sits at
the top; on, the date and time are put aside and the field reads "Permanent". The pick stays a draft
until Save, which calls `onChange(day, time, permanent)` once. Without `time` nothing changes.
