# Registries — the machine-readable source of truth

These JSON files are **normative**. They are the first place any AI assistant looks to answer
*"does this already exist?"* Prose docs explain and teach; **registries enumerate**. If a
registry and a prose doc disagree, the registry (and the code it points to) is correct.

## Files

| File | Answers the question | Updated when |
|---|---|---|
| `components.json` | Which UI components exist, their variants and states, and where they live? | a component is added or changed (§8) |
| `patterns.json` | Which reusable UX patterns exist and what do they compose? | a pattern is added or changed (§9) |
| `product/*.json` | What does the product contain: entities, rules, navigation, terms? | product knowledge changes. See [product/README.md](./product/README.md) |

Design tokens have no registry. Their single source is `apps/design-system/src/design-system/tokens/`.

## Why a registry instead of "search the markdown"

Different AI models search unstructured prose inconsistently and miss existing solutions,
producing duplicates — the exact failure this repository exists to prevent. A small, structured
manifest gives every assistant, present and future, a reliable, queryable answer. It is cheap to
read and cheap to diff in review. No automated check compares it with the code yet, so update the
entry in the same change.

## Entry shape

Copy the shape of an existing entry. A component entry looks like this:

```json
{
  "name": "Menu",
  "status": "stable",
  "source": "apps/design-system/src/design-system/components/Menu/Menu.tsx",
  "extends": "@mui/material/Menu",
  "variants": ["default", "danger-item"],
  "states": ["closed", "open", "hover", "disabled-item"],
  "docs": "apps/design-system/src/app/(docs)/components/menu/page.tsx",
  "notes": "What it is for and when to use it."
}
```
