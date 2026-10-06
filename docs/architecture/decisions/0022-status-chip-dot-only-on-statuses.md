# ADR-0022: StatusChip dot only on lifecycle statuses

- **Status:** Accepted
- **Date:** 2026-10-06
- **Deciders:** Product / Design System
- **Tags:** design-system, status, chips

## Context

`StatusChip` draws a leading dot by default. The component docs already called the dot a
*state light* — it says "this is currently true" — and asked for `dot={false}` on risk and
severity badges and on taxonomy tags. But that was guidance scattered across three places
(the risk section, the icon section, visual-language §5.2), and the default still put a dot
on anything that did not opt out.

The result: types, categories and classifications shipped with dots. The report
classification chip ("Internal") was the case that surfaced it — a sensitivity level does
not change while you look at it, so a dot in front of it implies a liveness it does not
have, and it reads exactly like the "Active" chip a row may also carry.

## Decision

1. **The dot appears only on lifecycle / operational statuses** — a state the object is in
   now and can leave: Active, Inactive, Draft, Published, Pending, In progress, Approved,
   Rejected, Failed, Overdue, Expired, Ready.
2. **Every other chip is dot-less** (`dot={false}`): types and kinds, categories,
   classifications and sensitivity levels, risk / severity / priority levels, methods,
   sources, tags, and qualifiers such as Default or Required.
3. A chip that names a kind may use `icon` instead of the dot (unchanged from before).
4. The `dot` default stays `true`. Statuses are the component's namesake and the large
   majority of its uses; flipping the default would strip the dot from every status that
   should keep it. Non-status call sites opt out explicitly, and wrappers that render
   non-status chips (`RiskScoreChip`, `SeverityChip`, classification and kind chips) set it
   at the source so their callers cannot get it wrong.
5. Existing call sites were audited against this rule in the same change.

## Consequences

- A dot now means one thing everywhere: "this is the state it is in right now". A row can
  carry a status chip and a type chip side by side without the two reading as peers.
- Authors must ask "is this a state?" when placing a chip. The component doc, the registry
  note and visual-language §5.2 all state the test.
- No API change; no migration beyond the audit.

## Alternatives considered

- **Flip the default to `dot={false}`.** Safer for new type chips, but every status — the
  majority — would need an explicit `dot`, and any missed one silently loses its state light.
- **A required `kind: 'status' | 'label'` prop.** Forces the question at every call site,
  but touches all ~200 usages for a distinction one boolean already expresses.
- **A separate `TagChip` component.** Splits one intent→colour mapping into two components,
  which the StatusChip doc explicitly rules out ("don't create a separate badge component").
