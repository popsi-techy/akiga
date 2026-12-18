# Product Tour Videos

Records a tour from the real product: a camera that moves to each click, a drawn pointer, a grey outline, and a note
beside what is being clicked. Every frame is stepped and photographed, so playback is always a smooth 60 fps.

| File | What it is |
|---|---|
| `tours/*.mjs` | One script per video: where to go, what to click, what each note says |
| `stage.html` | The look: background, window, pointer, outline, notes, titles |
| `recorder.mjs` | Drives Chrome and the clock, writes the video |
| `sound.py` | Adds the quiet soundtrack, timed to the clicks and notes |
| `capture.mjs` | Builds the clickable version: saves each step's screen from the real product into one HTML file |
| `player.html` | The clickable tour's look and behaviour: outline, beacon, notes, typing, progress, opening and closing cards |
| `rebundle.py` | Puts a changed `player.html` around an existing tour file without capturing again |
| `RECREATE.md` | How to make a video like this for another feature, with a prompt for Claude Code |

```
node tools/product-tour/make.mjs customize-dashboard silent.mp4 --base http://localhost:3055
python tools/product-tour/sound.py silent.mp4 exports/customize-dashboard-tour-v1.mp4
```

`customize-dashboard-still` is variation 2: the window rises into place, then stays in the center and the camera never moves.

`google-workspace` onboards Google Workspace in the same fixed window. It uses `tour.type`, which draws each letter
rising into the real field, and `tour.slide`, which glides the outline and its note to the next field.

`--scale 0.5` renders a quick draft. Needs Chrome, and Python with `imageio-ffmpeg` and `numpy`.

The address must open without signing in. Record from a separate local build that leaves out `src/middleware.ts`
and listens on 127.0.0.1 only. Never remove the login from the app itself, and never put the login in a script.

## Clickable tours

A visitor steps through the tour by clicking the outlined spot (or Next, or the arrow keys); fields fill in with
the same rising letters as the video. The result is one HTML file with everything inside it, so it opens anywhere,
embeds in a marketing page with an iframe, and needs no product behind it.

```
node tools/product-tour/capture.mjs google-workspace exports/onboard-google-workspace-tour.html --base http://127.0.0.1:3055
```

A tour opts in by exporting `interactive(cap)` and `interactiveTitle` next to its video `script`. `cap.step()` saves the
screen as it is, with the spot to click (`hotspot`), an optional wider `outline`, the `note`, its `chapter`, and
`fill` (fields the click types into), and `scroller` (an element the visitor may scroll with the wheel; Fill In then
scrolls each field into view before typing it). Add `cta: { label, href }` to the bundled data for a second button on the end card.
Recapture after the product changes. Use only sample values: the screens are shared exactly as saved.
