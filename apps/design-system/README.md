# The App

Both the product (`/iga`) and the design system's documentation (`/`) run from here. How to run it, and what each folder
holds, is in the [main README](../../README.md).

## How Tokens Reach a Screen

`src/design-system/tokens/tokens.ts` is the only place a value is set. It becomes CSS variables (`theme/cssVars.ts`),
which Tailwind reads, and the MUI theme (`theme/muiTheme.ts`). Change a token once and it changes everywhere.
