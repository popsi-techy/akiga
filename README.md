# akiga

A prototype of miniOrange's identity governance product, and the design system it is built from. Both run from one Next.js
app. There is no backend: data is sample data, and changes are kept in the browser.

## Run It

```bash
cd apps/design-system
npm install      # first time only
npm run dev      # http://localhost:3001
```

The product is at `/iga`. The design system's documentation is at `/`.

## Where Things Are

| Folder or file | What it holds |
|---|---|
| [AGENTS.md](AGENTS.md) | The rules every AI model follows. `CLAUDE.md` only loads it |
| [docs/thinking.md](docs/thinking.md) | How to think before building, and the design note to write first |
| [docs/design.md](docs/design.md) | How screens look, behave and read |
| [docs/components.md](docs/components.md) | Which component to use for what |
| [docs/product.md](docs/product.md) | What the product does: terms, rules, roles, permissions |
| [docs/personas.md](docs/personas.md) | Who uses it, and what they are trying to finish |
| [docs/status.md](docs/status.md) | Every feature: built, hidden or waiting, with its pages |
| [docs/decisions.md](docs/decisions.md) | What was decided, and why |
| `docs/research/` | Research files. The full research is in the [AK IGA doc](https://docs.google.com/document/d/1YaOZ2_w2j1KRx67ynDN_9FZKab5YuWtZa1hBqdr7F78/edit) |
| `docs/handoffs/` | One developer handoff per screen |
| `registries/` | Data the app and the checks read: components, menu, attributes |
| `apps/design-system/src/design-system/` | Tokens and components |
| `apps/design-system/src/app/(docs)/` | The design system's documentation pages |
| `apps/design-system/src/app/iga/` | The product's pages |
| `apps/design-system/src/components/product/` | Parts used only by the product |
| `apps/design-system/src/data/` | Sample data and the logic behind it |
| `tools/`, `exports/` | Scripts that make product tours, and the finished videos |

The product uses the design system. The design system never uses the product.

## Before You Finish

```bash
cd apps/design-system
npm run verify       # type check and every other check
npm run build:check  # a full build that does not disturb the running app
```
