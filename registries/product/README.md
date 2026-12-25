# Product Knowledge Registries — machine-readable source of truth

These JSON files are the **normative** representation of the Product Knowledge Base. An AI
queries these *first* to answer "what exists?", "what are its attributes?", and "how does it
relate to everything else?" The Markdown docs in `docs/product/` explain and justify what these
files enumerate.

The app itself reads two of them: `navigation.json` (the sidebar) and `attributes.json`. The others are
reference for people and AI, so update them when the product changes.

## The registries

| File | Answers | Explained by |
|------|---------|--------------|
| `product-modules.json` | Which product modules exist and what each owns? | `docs/product/01-overview/` |
| `entities.json` | Which business entities exist, their attributes, states, and owners? | `docs/product/04-domain/entities/` |
| `relationships.json` | How does every entity relate to every other entity (edges of the ERD)? | `docs/product/04-domain/relationships.md` |
| `lifecycle-states.json` | The states and legal transitions for each stateful entity (request, certification, account, JML). | `docs/product/04-domain/lifecycle-state-machines.md` |
| `personas.json` | Who the users are: responsibilities, goals, pain points, permissions, primary workflows. | `docs/product/02-users/personas/` |
| `permissions.json` | The capability matrix: which persona/role can perform which action on which entity. | `docs/product/02-users/permission-matrix.md` |
| `journeys.json` | End-to-end, cross-persona journeys (e.g. Joiner→provision, request→certify). | `docs/product/02-users/user-journeys.md` |
| `business-rules.json` | Every product rule with a stable ID, inputs, logic, and the PDR that justifies it. | `docs/product/05-business-rules/` |
| `navigation.json` | The navigation tree / IA hierarchy. | `docs/product/03-information-architecture/` |
| `compliance-controls.json` | Regulations, controls, and the features/rules that satisfy them. | `docs/product/06-compliance/` |
| `metrics.json` | KPI/metric definitions surfaced on dashboards and reports. | `docs/product/07-experience/metrics-and-kpis.md` |
| `notifications.json` | Notification types: trigger, audience, channel, urgency. | `docs/product/07-experience/notifications-catalog.md` |
| `integrations.json` | Conceptual source systems / connectors (HR, directory, apps). | `docs/product/04-domain/` |
| `competitors.json` | Competitor analysis: strengths, weaknesses, UX, patterns, features, opportunities. | `docs/product/09-competitors/` |
| `glossary.json` | Canonical IGA vocabulary: term, definition, synonyms, related terms. | `docs/product/08-content/glossary.md` |
| `attributes.json` | Which identity attributes exist? Read by the app. | `docs/product/04-domain/` |
| `feature-catalog.json` | Master index of every capability, linked to its module, entities, rules, personas, journeys. | spans the whole PKB |

## Design principles for these registries

- **Stable IDs.** Every entry has an immutable `id` (e.g. entity `identity`, rule `BR-APPROVAL-001`,
  persona `reviewer`). Cross-references use IDs, never display names.
- **Cross-linked, not duplicated.** Relationships live in `relationships.json`; other registries
  reference entity IDs rather than restating relationships.
- **Checked by hand.** No schema or automated check validates these files yet, so check IDs and
  cross-references when you edit one.

## Entry shape

Copy the shape of an existing entry in the same file.
