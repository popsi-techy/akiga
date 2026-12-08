---
"@akiga/design-system": patch
---

RelationshipCanvas: an edge between two cards stacked next to each other in one column is now a
straight line across the row gap, which widens to 48px so the label sits on the line. The loop off the
right face stays for same-column cards with another card between them.

New `allowFullscreen` (default true) hides the Fullscreen control.

`columnLabels` is optional. Omit it and the heading band above the columns is not drawn or reserved.

Trackpad gestures: a two-finger swipe pans in any direction and a pinch zooms about the cursor. A
wheel over the canvas pans it instead of scrolling the page (Shift for sideways, Ctrl to zoom).

Pointer and key events from portalled content, such as a menu opened from `toolbarExtras`, no
longer pan the canvas.
