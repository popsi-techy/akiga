# ADR-0050: Layout spacing is a proximity ladder, not a per-screen choice

- Status: Accepted.
- Date: 2026-12-14
- Source: Design System gap audit (`docs/governance/design-system-gap-audit-2026-12.md`, §1).

## Context

The design system defines a 4px spacing scale, but not which step goes where. The Drawer
and Modal bodies pad their content but set no gap between sections. As a result, every screen picks
its own gap:

- drawers use six different section gaps: 24, 20, 16, 12 and 6px, or none;
- form fields use nine different gaps;
- one modal uses two different gaps.

The owner wants the product to feel calm and compact, in the spirit of Linear, without copying
its look and without any screen looking redesigned. The sidebar is out of scope.

## Decision

Space is set by how closely two things belong together. **A gap inside a group is always smaller
than the gap around the group.** Each level of grouping takes exactly one step:

| Relationship | Gap | Token |
|---|---|---|
| Label to its control | 6px | `mb-1.5` (Input already) |
| Control to its helper or error text | 4px | `mt-1` |
| Section heading to its content | ½ × the heading's line height, snapped to 4px (ADR-0053) | `mb-2` / `mb-3` |
| Items in a list, chips in a group | 8px | `gap-2` |
| Fields in a form | **16px** | `gap-4` |
| Sections in a drawer or modal | **16px** | `gap-4` |
| Blocks on a page (cards, card grids) | 24px | `gap-6` |
| Page header to content | 20px | `mb-5` (`DirectoryListPage` already) |

How the values were chosen:

- **Drawer section gap = 16px.**
  - It must stay below the drawer's own padding (`py-5`, 20px), or sections float apart from each other.
  - 16 is the most compact step that is still clearly larger than the 8px heading gap below it.
  - It is one step tighter than the most common value today (20px), which gives the "compact" feel.
- **Fields stay at 16px.** Long setup forms (connectors, policies, campaigns) need room for helper
  and error text. Cutting below 16px makes a field's error read as belonging to the next field.
- **Controls stay at 36px** (`controlHeight.sm`). The product is clicked, not keyboard-driven.

## Consequences

- About 19 drawers already at 16px do not move. About 29 at 20 or 24px tighten by one step. The
  4 at 12px and 1 at 6px open up to 16px. Forms mostly do not move.
- The ladder becomes the only source of vertical rhythm. ADR-0052 builds it into the Drawer and
  Modal bodies so screens stop choosing.
- `check:layout` (phase 4) will flag `space-y-*` / `gap-*` on direct children of a Drawer or Modal
  body.

## Alternatives considered

- **20px between sections (Stripe-like).** It matches the most common value, but drawers read airier
  than the owner wants.
- **12px between fields (fully Linear).** It is too tight for enterprise forms with helper text and
  errors.
- **Keep per-screen choice with guidance only.** That is today's state, and the audit shows guidance
  alone drifts.
