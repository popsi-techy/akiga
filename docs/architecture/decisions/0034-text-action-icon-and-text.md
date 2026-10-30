# ADR-0034: A text-only action carries a leading icon — TextAction

- Status: Accepted. Refines ADR-0033 rule 5 (an empty value offers a visible link).
- Date: 2026-10-30

## Context

An empty value in a table offers its fix in place, as a blue text link. The spellings had
drifted: "+ Assign Manager", "+ Add Sponsor" and "+ Add Owner" faked an icon with a typed
plus sign, and an orphan account's "Link" had nothing. The typed "+" sits on the text
baseline, reads as punctuation, and says nothing about linking.

## Decision

1. A text-only action that fixes an empty value is the Design System `TextAction`: a 16px
   outlined icon, then the verb, both in `text.link` blue (never brand orange).
2. The icon names the kind of change: `AddOutlined` to add or assign something (Assign
   Manager, Add Sponsor, Add Owner), `LinkOutlined` to link an account to a user identity.
3. No typed "+" in the label. The icon replaces it.
4. `href` renders a link, otherwise a button; both stop the click from opening the row.
   `ariaLabel` names the row when the visible text does not.

## Consequences

- `TextAction` is added to the Design System and `registries/components.json`.
- The Workforce Manager, External Identities Sponsor, Applications Owners and App Accounts
  User Identity cells, and the user identity page's Manager row, use it.
