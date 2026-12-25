# akiga — Enterprise IGA Product & Design System

A single repository containing **two first-class products**:

- 🎨 **Design System** — a *living product* (tokens, themes, components, patterns, templates,
  standards). The single source of truth for how everything looks and behaves.
- 🛡️ **IGA Product** — an enterprise **Identity Governance & Administration** prototype that
  *consumes* the Design System and never bypasses it.

Both run from one Next.js app, `apps/design-system`. The Design System is at `/` and the IGA product is
at `/iga`.

> **Status:** Both products are built and in active development. It is a prototype: there is no backend, and
> data is sample data with changes kept in the browser.

## ▶️ Run it

```bash
cd apps/design-system
npm install      # first time only
npm run dev      # http://localhost:3001
```

---

## 🧭 Start here

| If you are… | Read this first |
|---|---|
| **An AI assistant** (any model/tool) | [`AI_CONSTITUTION.md`](./AI_CONSTITUTION.md) — mandatory |
| A human contributor | This README, then [`CONTRIBUTING.md`](./CONTRIBUTING.md) |
| Looking for *why* a decision was made | [`docs/architecture/decisions/`](./docs/architecture/decisions/) (ADRs) |
| Looking for *what already exists* | [`registries/`](./registries/) (machine-readable source of truth) |

---

## 🗺️ Repository map

```
akiga/
├─ AI_CONSTITUTION.md      ⭐ Canonical, vendor-neutral AI governance (the brain)
├─ AGENTS.md / CLAUDE.md / GEMINI.md / .github/ / .windsurfrules
│                          Thin wrappers: every AI tool loads the same brain
├─ README.md · CONTRIBUTING.md
│
├─ apps/design-system/     The Next.js app
│   ├─ src/design-system/        🎨 tokens, theme and components
│   ├─ src/app/(docs)/           🎨 the Design System's documentation pages
│   ├─ src/app/iga/              🛡️ the IGA product's pages
│   ├─ src/components/product/   🛡️ the IGA product's own components
│   ├─ src/data/                 🛡️ sample data and business logic
│   └─ scripts/                  automated checks (contrast, type, icons, layout, copy, segmented)
│
├─ registries/             ⭐ What already exists, in JSON
│   ├─ components.json · patterns.json
│   └─ product/                  entities, rules, navigation, glossary and more
│
├─ docs/
│   ├─ governance/               ⭐ design-rules.md, the index of every rule
│   ├─ architecture/decisions/   ADRs: why a design or technical decision was made
│   ├─ product/                  product knowledge, with product decisions in 12-decisions/
│   ├─ handoffs/                 developer handoffs, one per screen
│   ├─ features/                 notes on single features
│   └─ research/                 competitor research and audits
│
├─ .changeset/             Notes on each Design System change
├─ tools/                  Scripts that make the product tours and research decks
└─ exports/                Finished product tour videos
```

---

## 🔒 The one rule that governs everything

**Reuse before you build. Anything genuinely new is born in the Design System first —
documented, recorded as an ADR (if significant), and given a changelog entry — before the IGA
product is allowed to use it.**

The dependency arrow points one way:

```
IGA Product ──uses──▶ Design System ──derives from──▶ tokens (single source)
        (the Design System never imports the IGA product)
```

Full details, workflow, and coding standards: [`AI_CONSTITUTION.md`](./AI_CONSTITUTION.md).

---

## 🧱 Technology

React 18 · Next.js 14 (App Router) · TypeScript (strict) · Tailwind CSS · MUI 5 and MUI Icons · **DM Sans**.
Light and dark themes come from the same tokens.
