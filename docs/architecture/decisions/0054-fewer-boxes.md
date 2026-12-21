# ADR-0054: Group by space, not boxes; a border only where it holds rows

- Status: Accepted.
- Date: 2026-12-14
- Extends: the visual-language rule ("hierarchy via spacing and type, not boxes").

## Context

The audit counted about 250 hand-built `rounded-* border` panels, against 98 uses of `Card`. They
use about 25 padding variants, and drawers often nest boxes inside boxes. Boxes are the main reason
the product feels busier than intended: each border is one more line the eye must read.

## Decision

1. **Sections are plain.** A drawer, modal or page section groups its content by spacing and its
   heading (ADR-0052/0053). It gets no border just for being a section.
2. **A border is used only where it holds rows.** These are a list of rows, a table, or a group of
   selectable tiles. This is `Section boxed`, `Card`, or the component's own frame (DataTable,
   SettingsRow, RadioCardGroup).
3. **Row heights match control heights**, so rows line up with the controls beside them. Padding is
   calculated, not picked:

   | Row | Padding | Height |
   |---|---|---|
   | compact | `px-3 py-2.5` | 10 + 20 line + 10 = **40px** (`controlHeight.md`) |
   | standard | `px-4 py-3` | 12 + 20 + 12 = **44px** |

   Side padding is always at least the top and bottom padding. Line height already adds space above
   and below text, so equal padding looks taller than wide.
4. **No box inside a box** except in the case of a component frame (ADR-0051 governs the nested corner).
   - **Exception (2026-12-21, owner decision): SoD rule cards.** Inside a violated policy's
     Accordion (the request SoD violations drawer), each violated rule keeps its own white `Card`.
     The card is the unit that holds one forbidden combination, so it counts as a component frame.
     It stays white, never grey: the access chips inside are `bg-subtle`, and a grey card would
     swallow them.

## Consequences

- Phase 5 removes borders from plain sections in drawers. It is the most visible part of the
  migration, and the reason the product will feel calmer.
- The 25 panel paddings collapse to the two row sizes above. Most move by 0–2px.
- `check:layout` flags a hand-built `rounded-* border` panel in product code.

## Alternatives considered

- **Keep panels, standardise their padding only.** That fixes consistency, but not the busy feel.
- **No borders anywhere.** Lists and tables need edges, or their rows lose their shared column
  alignment.
