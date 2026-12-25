# Rules for Every AI Model

This repository holds a prototype of miniOrange's identity governance product and the design system it is built from. One
Next.js app, `apps/design-system`: the product is at `/iga`, the design system's docs are at `/`. There is no backend.
Data is sample data, and changes are kept in the browser.

## What to Read

Read only what the task needs.

| Task | Read |
|---|---|
| Any UI work | [docs/thinking.md](docs/thinking.md), [docs/design.md](docs/design.md), [docs/components.md](docs/components.md) |
| A new feature, or a change to a flow | Also [docs/personas.md](docs/personas.md), and the feature's row in [docs/status.md](docs/status.md) |
| Rules, terms, roles or permissions | [docs/product.md](docs/product.md) |
| Changing something that looks deliberate | Search [docs/decisions.md](docs/decisions.md) for the component or topic. Do not read it in full |
| A component you have chosen | Its entry in `registries/components.json`, then its docs page |

## Rules

**Before building**
- If you are unsure what is wanted and a wrong guess would be costly, ask one question. Otherwise pick the sensible
  default and say what you assumed.
- If the request would make the product worse, or would not pass an audit, say so first and recommend something better.
  Then do what the owner decides.
- If a rule here and the existing code disagree, say so and ask. Do not pick one silently.
- "Why", "should we" and "what do you think" are questions. Answer them, and build only after a yes.

**Building**
- Product code is made only of design system components, imported from `@ds/components`. No MUI import (icons are fine),
  and no hand-written button, field, table or dialog.
- If a part does not exist, add it to the design system first: the component, a docs page, a registry entry. Then use it.
- The design system never imports product code.
- No raw color, size, spacing, radius or shadow. Use tokens.
- Look at how a similar screen already does it, and match it. Copy the page type named in `design.md`.
- Every list, detail page and flow handles loading, empty, error and no permission.
- Screens read and write through the functions in `src/data`, not `localStorage` or `fetch`.
- Change only what the task needs. No renames or cleanups on the side. Mention them instead.
- No file above 500 lines if it is new.
- If a change plainly applies to a sibling too (Sealed On and Sealed By), do both.

**Never**
- Never show, move or remove the values in `src/lib/auth/credentials.ts`, and never remove the login.
- Never use a real person's or customer's data. Sample data only, in varied industries.
- Never add AI features to the product. It uses fixed logic (ADR-0083).
- The real product's test site is shared. Read and navigate only. The owner signs in.

**Finishing**
- Run `npm run verify` in `apps/design-system`. It runs the type check and every other check. A failed check names the fix.
- For a new page, a new component or many files, also run `npm run build:check` once at the end. Never run
  `npm run build` while the dev server is on: it breaks the running app.
- Look at what is uncertain in the browser. Do not take screenshots for a small tweak.
- Say plainly what you did not check.
- Commit and push only when asked. "Push" means commit and push straight to `main`: no branch, no pull request, and no
  line crediting an AI.

## Writing It Down

- **A new design or product rule** goes in `design.md` or `product.md`, in one place only. To add a line, shorten or remove
  another. If a script can check it, write the check instead.
- **A choice with real alternatives** gets an entry in `decisions.md`. A close call between two similar looks does not.
- **A feature that is built, hidden or changed** updates its row in `status.md`.
- **A handoff** goes in `docs/handoffs/`, one current file per screen.
- Never keep a rule only in an AI's private memory. Other models cannot see it.

## Writing for the Owner

The owner is a designer and researcher. Use plain words and short sentences, lead with the answer, give a concrete example,
and recommend one option instead of listing many. Say what changed and what they will see, not how the code works.
