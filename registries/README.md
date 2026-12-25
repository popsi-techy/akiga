# Registries

| File | What it holds | Who reads it |
|---|---|---|
| `components.json` | Every design system component: options, states, where it lives | AI models, and `npm run check:registry` |
| `patterns.json` | Page patterns and the components they use | AI models |
| `product/navigation.json` | The product's menu | The app |
| `product/attributes.json` | Identity attributes used in rules | The app |

To choose a component, start with [docs/components.md](../docs/components.md). When you add or change one, update its
entry here in the same change. Copy the shape of the entry above it.
