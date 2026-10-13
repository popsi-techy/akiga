---
"@akiga/design-system-app": minor
---

`Stepper` gains `linear={false}` for saved records whose stages open in any order, plus per-step
`complete` and `disabled` (a reason, shown as a tooltip). The
API call drawer's stage bar now uses it on the same subtle strip as the SoD resolution workspace,
replacing its hand-rolled `StageButton`. Existing linear usages are unchanged.
