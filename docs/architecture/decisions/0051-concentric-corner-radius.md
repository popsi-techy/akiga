# ADR-0051: Nested corners are concentric: inner radius = outer radius − padding

- Status: Accepted.
- Date: 2026-12-14
- Extends: the radius tokens (`xs 4 · sm 6 · md 8 · lg 12 · xl 16 · pill`).

## Context

Corner radii were chosen by eye. When a rounded shape sits inside another, the two corners must
share a centre point. If they don't, the gap between the edges pinches or bulges at the corners,
and the UI looks slightly off even though nobody can say why.

## Decision

**1. Radius by size.** A shape on its own takes its radius from its size:

| Shape | Radius |
|---|---|
| chips, count pills | `pill` |
| 32–40px controls (buttons, inputs, menu rows) | 8px (`md`) |
| small inline tags | 6px (`sm`) |
| cards and bordered panels | 12px (`lg`) |
| framed containers and modals | 16px (`xl`) |

**2. Concentric nesting.** A shape inside another takes its radius from the outer one:

> **inner = outer − padding** (− the outer border width, if the outer shape has a border)

| Case | Rule |
|---|---|
| padding < outer radius | Use the formula. |
| padding ≥ outer radius (result ≤ 0) | The corners no longer relate; the inner shape takes its radius by size (rule 1). |
| inner shape touches the edge (padding 0) | inner = outer on the touching corners, square elsewhere. |
| result < 4px | Round up to `xs` (4px). Below that the corner looks sharp, not rounded. |

The allowed pairs are:

| Outer | Padding | Inner |
|---|---|---|
| 16 | 8 | 8 |
| 16 | 4 | 12 |
| 12 | 6 | 6 |
| 12 | 4 | 8 |
| 8 | 4 | 4 |
| 8 | 2 | 6 |

It also works backwards: once the two radii are fixed, **padding = outer − inner**.

## Consequences

- **SegmentedControl** (8 / 2 / 6) already complies.
- **Framed `Card`** (frame 16, padding 8, panel 12) breaks the rule. The inner panel moves to
  **8px** (`rounded-md`), which keeps the frame's 8px padding. This is the single most visible
  change of this ADR. The alternative that keeps the softer 12px panel is a 4px frame.
- Any nested pair not in the table is flagged by `check:layout` (phase 4).

## Alternatives considered

- **One radius everywhere.** Simple, but a 36px button and a 600px modal cannot share a corner
  without one looking wrong.
- **Leave it to the eye.** That is today's state, and it produced the framed Card mismatch.
