---
"@akiga/design-system": minor
---

`Meter` draws the product's one progress-bar shape: 4px, the done part and the part to go as two
rounded segments 2px apart, the part to go in `border.subtle` — the same bar as `StackedBar`'s small
size (the SAMA readiness bar) and the request item cards. It was a 6–8px single fill sliding over a
faint track, which read as a different control from the segmented bars beside it.

Adds `color` (a state or class colour in place of the tone) and `ariaLabel`. The three hand-built
bars (peer adoption, a level's SLA, branding upload progress) now use `Meter`.
