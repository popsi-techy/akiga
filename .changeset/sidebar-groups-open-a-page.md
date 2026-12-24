---
"@akiga/design-system-app": minor
---

Sidebar groups open a page: Identities opens the identities overview, Policies and Roles open a card for each page
inside them. The dropdown stays, on its own arrow, and breadcrumbs link to the group's page (PDR-0019).
NavCard gains `iconStyle="plain"`, and a long description no longer shows a sliver of its third line.
SoD links on the Dashboard and an application's Overview open the admin SoD Policy Violation
page instead of the reviewer's.
Identities shows a card for each identity type with its count, then a dashboard card for each identity risk (a risk level donut and lists of people); each
count opens the list already filtered to those people (PDR-0020). NavCard gains `countStyle="stat"`. Internal
Identities can be filtered by App Accounts, External Identities by Status.
An identity's SoD Policy Violations drawer lists each policy as an accordion, the most serious first, like an
access request's violations drawer.
