# akiga · Design System and IGA product (application)

The one app in this repo. The Design System and its documentation are at `/`, and the IGA product that uses
it is at `/iga`. Built from the miniOrange brand palette and DM Sans.

## Run it

```bash
cd apps/design-system
npm install      # first time only
npm run dev      # http://localhost:3001
```

Other scripts: `npm run verify` (types and the main checks), `npm run build:check` (a full build that leaves
the running dev server alone), `npm run build`, `npm run start`.

## Stack
Next.js (App Router) · TypeScript (strict) · MUI (extended via theme) · Tailwind (token-driven,
preflight off) · DM Sans (`@fontsource-variable/dm-sans`).

## How it's organized
```
src/
├─ design-system/
│  ├─ tokens/        # SINGLE SOURCE OF TRUTH
│  │  ├─ palette.ts  #   raw brand palettes (primitives)
│  │  └─ tokens.ts   #   semantic tokens + type/space/radius/elevation/motion/z/breakpoints
│  ├─ components/    # the components, imported as @ds/components
│  └─ theme/
│     ├─ cssVars.ts       # tokens → CSS variables (--ds-*)
│     ├─ muiTheme.ts      # tokens → MUI theme (how the product inherits the brand)
│     └─ ThemeRegistry.tsx# MUI + Emotion SSR setup
├─ app/(docs)/        # the Design System's documentation pages
├─ app/iga/           # the IGA product's pages
├─ components/docs/   # documentation page parts
├─ components/product/# the IGA product's own components
├─ data/              # sample data and business logic
└─ lib/               # navigation, formatting and shared helpers
```

## Token flow (single source → many consumers)
`tokens.ts` → **CSS variables** (`cssVars.ts`, injected at root) → **Tailwind** (via `var(--ds-*)`)
and **MUI theme** (`muiTheme.ts`). Change a token once; it propagates everywhere. No hardcoded
values in components.

## Rule
When a product screen needs something new, add/update it **here first**, document it, then use it
in the product. The Design System and the IGA Product evolve together.
