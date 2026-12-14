# ADR-0065: One copy-to-clipboard behaviour across the product

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Four hand-rolled copy controls behaved differently: always visible or on hover, toast or tooltip,
icons at 13, 14 and 18px.

## Decision

- Every copy control is from the DS copy family: `CopyButton`, `CopyValue`,
  `useCopyToClipboard`, `Input withCopy` / `copyable`.
- Click turns the icon into a green check and the tooltip says "Copied" for 1.5s; a blocked clipboard
  says "Couldn't copy". No toast.
- Icon 16px in buttons and fields, 15px beside inline text. In fields and rows it shows on hover and
  on keyboard focus.
- Editable field: `Input withCopy`. IGA-owned read-only value: `Input copyable`. An ID in a header or
  row: `CopyValue`. Anything else: `CopyButton`. Product code never calls `navigator.clipboard`.

## Consequences

- One behaviour to learn; the DS owns the a11y and timing.

## Alternatives Considered

- *Toast on copy*: noisy for a frequent, local action.
