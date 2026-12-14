# ADR-0064: A setup row shows its state through its button, never a status chip

- Status: Accepted.
- Date: 2026-12-14
- Records a convention already in force (ADR-0059).

## Context

Setup rows (connection slots, attribute mapping, settings) carried chips such as "Not Configured"
(amber) or "1 Call" (green) beside a Configure button. The button already says whether something
is set up, so the chip repeated it in a louder colour.

## Decision

- The button reads "Configure" while nothing is set up and "Edit" once something is. No state chip.
- When what is configured has names (API calls, identity types, a correlation rule), the control is
  DS `ChipPicker` (ADR-0021): the first name in a grey chip, "+n" for the rest and a pencil, one
  capsule that opens the drawer; empty shows "+ Add <thing>". This replaces "Edit 3 APIs" labels.
- A blocked action is disabled with the reason in a tooltip, not a chip.
- Canvas node subtitles ("Not Configured" under a flow block) are a different surface and not covered.

## Consequences

- Applied in ConnectionConfiguration, AdvancedAttributeMappingPanel and CorrelationPanel.

## Alternatives Considered

- *Pencil icon on an Edit button*: tried and rejected; it hides what is configured.
