# Terminology — preferred vs. avoided

Consistent words build enterprise trust. Use the **preferred** term everywhere in the UI and
docs; avoid the alternatives (they exist across competitors and create confusion).

| Concept | ✅ Use | 🚫 Avoid | Why |
|---------|--------|----------|-----|
| Unit of access | **Entitlement** | Permission, Privilege, Grant | One canonical noun; "permission" is overloaded |
| Access review | **Certification** | Recert, Attestation (as a noun for the campaign), Review campaign | Single term for the feature; "certify" is the verb |
| Toxic combo | **SoD Violation** | Conflict, Toxic combination | Precise, audit-aligned |
| Break-glass | **Emergency Access** | Firefighter, Privileged access | Clear to non-experts |
| Grant access in target | **Provision** | Fulfill, Push, Sync (as the user-facing verb) | Standard IGA verb |
| Person/actor | **Identity** | User, Account (when you mean the person) | "Account" is app-specific; "identity" is the person |
| Request decision | **Approve / Reject** | Accept/Deny, Grant/Decline | Two consistent verbs |
| Review decision | **Certify / Revoke** | Keep/Remove, Confirm/Delete | Distinct from approve/reject |

## Verb conventions (buttons & actions)
- Requests: **Approve**, **Reject**, **Submit**, **Withdraw**.
- Certifications: **Certify**, **Revoke**, **Reassign**, **Sign-off**.
- Lifecycle: **Provision**, **Deprovision**, **Revoke**.
- Generic CRUD: **Create**, **Edit**, **Delete**, **Duplicate**.
- Never invent a new verb when one above fits.

## Capitalization
- Entity names in running text are lowercase ("the entitlement"), Title Case when used as a
  proper UI label or column header ("Entitlement").
- Product module names are Title Case ("Access Requests").

## Domain nouns in UI copy

- **User identity** is the person record in IGA's directory; **app account** is an account inside one
  application. Never stand in "people", "person", "everyone", "users" or a loose "accounts".
- The thing a review decides on (entitlement, role, app account, orphan account) is a **resource**:
  "Reviewed Resource", "Resource Type". Never "item".
- **Governance Team**, never "Governance Group" ("group" collides with directory groups and the
  `GROUP` entitlement type). Follow-on nouns move too: "Select team". The code, entity ids (`gt-*`)
  and route (`/iga/directory/governance-teams`) are renamed as well; keep the two localStorage
  forward-migrations (`lib/policy-tree.ts`, `data/entity-owners.ts`).
- **Internal Identities** replaces "Workforce" for the list, nav item and section; a single
  classification reads **Internal**, paired with **External**. Code identifiers (`listWorkforceIdentities`,
  the `workforce` value) and the route stay as they are.
- **Orphan account** means an app account not linked to any user identity. Never "unowned" or
  "account with no owner"; ownership is a different concept (an agent's accountable owner).
- **Never "IGA"** in product copy, emails included (category jargon, not the product's name). Say
  what happened without naming the place: "changes made directly in the application", not "outside
  IGA"; "Open the report", not "Open the report in IGA". When the product itself must be named, it is
  **the platform** in running text and **miniOrange** in a subject line, heading or sign-off
  ("Welcome to miniOrange", "miniOrange Team"). Routes, code identifiers and docs keep the word.
- A role (technical or business) is never named with an application: no "(AWS)", no app logo.
  Only an entitlement carries its application.

> This is the enforcement layer for the glossary. When copy and this table disagree, this table
> wins; fix the copy.
