---
"@akiga/design-system-app": patch
---

InfoRowGroup gains `layout="stacked"`: each value sits on its own line under its label, indented to the label text, and wraps instead of clipping. For narrow panels (~320px) where a label column would squeeze the value. The Execution History run drawer (1320px) now has a 400px run summary on the left and a 400px selected-block panel on the right, both with label/value rows side by side, with the canvas actions floating over the canvas. FlowCanvas gains `topInset` (px kept clear above the flow, default 40) so floated actions never cover the Start pill.
