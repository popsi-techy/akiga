# ADR-0058: `check:layout` is a gate, with a baseline that can only shrink

- Status: Accepted.
- Date: 2026-12-14
- Enforces: ADR-0034, ADR-0037, ADR-0048, ADR-0052 to ADR-0057.
- Amends: AI_CONSTITUTION §7.1 (`npm run verify` now runs four gates).

## Context

The layout ADRs only hold if something checks them. Copy, type, icons and contrast already have
gates. Layout had none, which is how the drift in the December 2026 audit built up. The prototype
already breaks these rules in about 470 places, so a gate that fails on all of them would be
switched off on day one.

## Decision

`npm run check:layout` (`apps/design-system/scripts/check-layout.ts`) scans product code
(`src/components/product`, `src/app/iga`) for eleven patterns:

| Rule | ADR |
|---|---|
| A Drawer or Modal body wrapped in its own `space-y` / gap stack | 0052 |
| A local section helper (`Section`, `SectionHeading`, `GroupLabel`, …) | 0052 |
| A raw `<button>` styled `text-text-link` | 0034 |
| A hand-built ⓘ trigger | 0048 |
| DataTable `onRowClick` | 0037 |
| DataTable `layout="auto"` | 0056 |
| A hand-built bordered panel | 0054 |
| A label and `Switch` laid out by hand | 0055 |
| A heading outside the four roles | 0053 |
| Coloured status text | 0057 |
| A hex colour | 0057 |

**Baseline ratchet.** Existing hits are stored per rule per file in `scripts/layout-baseline.json`:

- A count above its baseline fails, whether it's a new file or a new hit in an old one.
- A count below its baseline passes, and the check asks for `--update` to lock it in.
- `--update` refuses while anything is above the baseline.
- `--init` writes the first baseline only, when none exists.

So the baseline can only shrink.

The gate runs in `prebuild` and `npm run verify`, beside contrast, type and icons.

## Consequences

- New code cannot add layout drift. Old code is migrated area by area (phase 5), and each
  migration runs `--update` so the baseline shrinks.
- The rules are pattern matches, not a parser. A false positive is fixed by tightening the rule in
  the script, never by raising the baseline by hand.
- Out of scope, and still checked by review: nested-corner pairs (ADR-0051) and the spacing values
  inside components.

## Alternatives considered

- **Fail on every existing hit.** That is honest, but it blocks all work until phase 5 is done.
- **Warn only.** Warnings are ignored; the audit showed guidance alone drifts.
- **An ESLint plugin.** Better precision, but it means writing custom JSX AST rules and adding a
  dependency, for the same outcome as the existing `tsx` gate scripts.
