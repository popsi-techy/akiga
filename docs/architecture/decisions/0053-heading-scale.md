# ADR-0053: Four heading roles; the gap below a heading is half its line height

- Status: Accepted.
- Date: 2026-12-14
- Extends: the typography rule (a `text-*` class is the complete type style).

## Context

The prototype's 170 section headings use nine type styles. The gap below each one is chosen per
screen: none, `mb-2`, `mb-2.5`, `mb-3` or `mb-4`. A calm interface needs few heading sizes, so that
headings organise the page rather than compete with it.

## Decision

There are four heading roles and no others:

| Role | Style | Size / line | Gap below |
|---|---|---|---|
| Page title (`h1`) | `text-h2` | 24/32 | page header block, `mb-5` (ADR-0050) |
| Page section (`h2`): settings sections, page cards' section titles | `text-h5` | 16/24 | **12px** |
| Panel section (`h3`): drawer, modal and card sub-sections | `text-body-sm-strong` | 13/18 | **8px** |
| Eyebrow: a group label above a cluster of fields or rows | `text-overline` | 12/16 | **8px** |

**The gap below a heading is half its line height, snapped to the 4px grid:**

- 24 ÷ 2 = 12;
- 18 ÷ 2 = 9, which snaps to 8;
- 16 ÷ 2 = 8.

The gap is always smaller than the section gap around the heading (16px), so the heading reads as
belonging to the content below it, not to the content above.

- **Detail-page titles** use `text-h3` (20/28). There is no `text-h4` page title (it is in use 3
  times today).
- **Card titles** keep `Card`'s own title style. A card is a component, not a heading role.
- A `<p>` styled as a title is replaced by the role it plays.

## Consequences

- `SettingsSection`'s heading gap moves from 16px to 12px, a one-step tightening.
- `text-body-strong`, `text-h4`, `text-h6` and `caption-strong` stop being used as section
  headings (34 uses). Phase 5 maps each one to its role.
- `check:type` gains a rule: a heading element uses only the four role styles.

## Alternatives considered

- **Fixed 8px under every heading.** It is simpler, but a 16px heading with 8px below it reads
  cramped next to its 13px siblings.
- **Keep `text-body-strong` (14px) for panel sections.** At 14px in a 13px body it adds a fifth
  size, for no meaningful difference from `body-sm-strong`.
