# ADR-0025: One radio drawing — ring and dot

- **Status:** Accepted
- **Date:** 2026-10-06
- **Deciders:** Product / Design System
- **Tags:** design-system, forms, radio

## Context

The product drew a selected radio two ways:

- **`Radio`**: an 18px filled brand disc with a white dot.
- **`RadioCardGroup`**: its own local 16px drawing, a brand ring around a brand dot, with an
  unselected border of `border.strong`.

The same meaning ("this one is chosen") therefore looked different depending on which component
a screen used. The owner noticed it on the report classification options. The card version's
unselected border also measured 1.66:1, below the 3:1 that WCAG 1.4.11 asks of a control
boundary.

## Decision

1. **Ring and dot is the only selected style, drawn as MUI draws it.** `Radio` renders MUI's
   `RadioButtonChecked` / `RadioButtonUnchecked` glyphs at 20px: a 2px ring, with a solid dot
   when chosen. It is brand when chosen and `border.control` when not. The owner chose the
   lighter ring style, then asked for it to be "simple like MUI radio" (same day). The first cut,
   a hand-drawn 1px ring, read as thin and fussy.
2. **There is one drawing.** `RadioCardGroup` renders `<Radio presentational />` and no longer
   draws its own dot.
3. **Unselected uses `border.control` everywhere.** This is the token `check:contrast` enforces
   for control boundaries.
4. **Checkbox stays filled.** A tick needs a filled box to read; a dot does not.

## Consequences

- Every radio in the product looks the same: standalone, in tables (`DataTable`
  `selectionMode="single"`) and in card pickers.
- Card radios grow from 16px to 20px, the MUI glyph size. Their unselected ring now passes 3:1.
- A future change to the radio look happens in `Radio.tsx` only.

## Alternatives considered

- **Filled disc everywhere.** It matches the filled Checkbox, but it is heavier in long lists,
  and the owner preferred the lighter style.
- **Keep both.** This was rejected as a defect: one meaning should have one mark.
