---
"@akiga/design-system-app": minor
---

Application Resources lists, both in the same shape — Export (icon) · Add New … split button with Import Using CSV.

- Entitlements: Entitlement · Description · Type · Risk Score · Status (Active / Inactive) · Last Modified (date, time on hover) · Actions (⋮ › Edit). Edit opens the entitlement form in edit mode; seeded entitlements save through an edit record. Form: Entitlement Type, Risk Score, Requestable and Application as grey setting rows (Application locked inside an application).
- Accounts: Account (avatar, name, email; Orphan chip) · Type (User / Service / Privileged) · Manager · Last Modified · Actions (⋮ › Edit). Add/Edit App Account form trimmed to Username, Email, First and Last Name, then Account Type and Application as grey rows.
- Import via CSV modals (entitlements, accounts): import illustration and title, the DS drop zone (CSV only), grey setting rows, a Sample CSV row, centred fixed footer. Accounts add "Delete accounts missing" and "Revoke entitlements missing" switches.
- Export modal (entitlements, accounts): rows per page, page to export, a summary, a selected-page-only note.
- Modal gains `footerAlign` ('end' | 'center'). Add Manually drawer and CsvFilePicker removed.
