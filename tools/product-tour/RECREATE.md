# Make a Product Tour Video Like "Onboard Google Workspace"

A guide for recording the same kind of video for another feature. Read it yourself, or hand the whole
file to Claude Code (the prompt is at the end).

## What the Video Is

- **1920 × 1080, 60 fps, about a minute.** It is recorded from the real product, not mocked up.
- **The opening:** a large title card (logo, title, a one-line promise). Then the product window rises into
  place with a slight tilt and settles in the center.
- **The window:** the product at a fixed size (1280 × 764) on a soft grey gradient, with rounded corners and
  a deep shadow. In the "fixed window" version the camera never moves. A moving-camera version also exists,
  where the camera glides and zooms toward each click.
- **The pointer:** a drawn black-and-white arrow. It moves along a slight arc, like a hand, then presses
  (shrinks a little), leaves a soft ripple ring, and releases.
- **The outline:** a grey rounded ring around the thing being explained, with a faint halo. Everything
  else dims slightly. When several fields are filled one after another, the outline glides from one field
  to the next instead of jumping.
- **The note:** a dark rounded card with a small beak pointing at the outline. It has a title, an "n of N"
  step count and one short line, and it springs in beside the target.
- **Typing:** the real field gets the real text, but each letter is drawn rising out of a blur into place,
  behind a gliding caret. It is fast, and faster for longer text.
- **The ending:** the success state with its own note (for example "Google Workspace is connected"). The window
  then fades away and a closing title card ("Connected, and under control") appears and fades out.
- **The sound:** a quiet warm pad, soft clicks on every press, light key ticks while typing, and a gentle
  tone each time a note appears. It is added after recording, timed from cue points.

Why it looks smooth: time inside the product is faked. Every frame advances the product's timers and
animations by exactly 1/60 s and is then screenshotted, so the video is perfectly smooth however slow the
machine is.

## Ways to Make One

### A. Same product (akiga): add one tour file

Everything already exists in `tools/product-tour/`. You only write `tours/<your-feature>.mjs`.

1. **Record from a copy of the app that opens without sign-in.**
   - Copy `apps/design-system/src` and `public` into a separate folder.
   - Delete `src/middleware.ts` in the copy.
   - Run it with `npx next dev -p 3055 -H 127.0.0.1`.
   - Never remove the login from the real app, and never put credentials in a tour script.
2. **Write the tour:** copy `tours/google-workspace.mjs` and change its four exports (see the template below).
3. **Record a quick draft** at half size to check timing:
   ```
   node tools/product-tour/make.mjs <your-feature> draft.mp4 --base http://127.0.0.1:3055 --scale 0.5
   ```
4. **Record the full video and add the sound:**
   ```
   node tools/product-tour/make.mjs <your-feature> silent.mp4 --base http://127.0.0.1:3055
   python tools/product-tour/sound.py silent.mp4 exports/<your-feature>-tour.mp4
   ```
   `--from` and `--to` (seconds) re-render only part of the video while you tune a section.

Needs Google Chrome, Node 18 or later, and Python with `imageio-ffmpeg` and `numpy`
(`pip install imageio-ffmpeg numpy`).

### B. Another product: copy the folder

Copy `recorder.mjs`, `make.mjs`, `stage.html`, `sound.py` and one tour file into the other repository, then
change these:

| Where | What to change |
|---|---|
| `recorder.mjs` → `FONT` | A `.woff2` font for the notes and titles (DM Sans is used here) |
| `recorder.mjs` → `CHROME` | The Chrome path, or set the `CHROME` environment variable |
| `stage.html` → `setTitle` | The logo path (`/brand/logo-primary.svg`), served by the product itself |
| `stage.html` → `:root` | The note and outline colours, if the brand needs them |
| The tour file | `url`, `size`, `storage`, `targets` and `script` |

The stage is served from the product's own address (`/__tour`, intercepted by the recorder), so the product
can be any web app that runs locally.

### C. From scratch with Claude Code

Paste the prompt at the end of this file into Claude Code inside the product's repository.

## The Tour File

```js
/** One line: what the video shows. */
export const url = '/path/where/the/video/starts';
export const size = [1280, 764];                       // the product window
export const storage = { 'some.localStorage.key': '1' }; // set before the app loads (e.g. a collapsed sidebar)

// Every element the video points at, as code run in the product's page (`doc` is its document).
export const targets = {
  search: `doc.querySelector('input[aria-label="Search"]')?.closest('.MuiInputBase-root')`,
  create: `[...doc.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Create')`,
};

export async function script(tour) {
  const { s, move, wait, run, centre } = tour;
  const STEPS = 4;
  const step = (n, title, body, at, side) => tour.note({ title, body, count: `${n} of ${STEPS}`, at, side });
  const go = async (name, dur = .9, bend = .08, at = [.5, .55]) => { const c = await centre(name, at); await run(tour.pointer(c.x, c.y, dur, bend)); };
  const clear = () => { tour.unfocus(); tour.unnote(); };

  for (const [name, body] of Object.entries(targets)) await tour.target(name, body);

  // Opening: title card, then the window rises into place.
  Object.assign(s.win, { o: 0, dy: 240, tilt: 16, s: .88 });
  tour.title({ logo: true, text: 'Your Feature Name', sub: 'Done in four quick steps' });
  await wait(2.8);
  tour.untitle();
  await wait(.3);
  move(s.win, { o: 1 }, .6, (p) => p);
  move(s.win, { dy: 0, tilt: 0, s: 1 }, 1.5);
  await wait(1.7);

  // 1. One step: move, click, outline, note, act, clear.
  Object.assign(s.cur, { x: 860, y: 560 });
  move(s.cur, { o: 1 }, .3, (p) => p);
  await go('search');
  await tour.click();
  tour.focus('search');
  step(1, 'Find It', 'Search by name.', 'search', 'bottom');
  await wait(.8);
  await tour.type('search', 'Example');
  await wait(1);
  clear();
  // ...more steps...
}
```

**What `tour` offers:**

| Call | What it does |
|---|---|
| `tour.pointer(x, y, dur, bend)` | Moves the pointer along an arc (use the `go` helper above) |
| `tour.click()` | Press and release, with a ripple, and a real click in the product |
| `tour.focus(name)` / `tour.unfocus()` | Shows or hides the outline around a target |
| `tour.slide(name)` | Glides the outline to another target (for consecutive fields) |
| `tour.note({ title, body, count, at, side })` / `tour.unnote()` | The dark note, beside `at`, on `side` (top, bottom, left or right) |
| `tour.type(name, text)` | Types into the field inside a target, with the rising letters |
| `tour.scroll(name, by)` | Smoothly scrolls a scrollable target |
| `tour.until(name)` | Waits until a target exists (for example after a page change) |
| `tour.title({...})` / `tour.untitle()` | The large title card |
| `wait(seconds)` | Lets the film run |
| `move(obj, to, dur, ease)` | Animates any state: `s.win` (window), `s.cur` (pointer), `s.cam` (camera) |

## Rules That Make It Look Right

- **Four to six numbered steps.** One idea per step, about a minute in total.
- **Note titles in Title Case.** Bodies are one short sentence that says what the thing does, not a
  command ("Signs in to Google once and saves nothing", not "Click Test").
- **Pace:** pointer moves of 0.6–1 s, a 1–1.5 s pause on each note, and 0.3–0.7 s between actions.
  Move the pointer, then click, then show the outline and the note.
- **Sample values only** (Acme, example.com, obviously fake secrets). Every frame is public once shared.
- **Selectors:** prefer `aria-label`, then visible text. Never rely on generated class names. Every
  target must exist when the script points at it, so use `tour.until()` after navigation.
- **Check a half-size draft first.** If a run fails with "Never appeared" or "Not on the page", the
  selector is wrong or the screen has not loaded yet.

## The Prompt for Claude Code

Paste this into Claude Code inside the product's repository, after filling in the three lines in brackets.

> Make a product tour video of **[feature name]** in this app: an MP4 recorded from the running app, in the
> style below. The flow is: **[start page] → [step 1] → [step 2] → … → [end state]**. The app runs locally at
> **[http://127.0.0.1:PORT]**, from a copy that does not require sign-in. Use only sample values.
>
> **Look and motion:**
> - 1920 × 1080 at 60 fps, on a soft light-grey radial gradient.
> - The product sits in a fixed 1280 × 764 window with 16 px rounded corners and a deep soft shadow.
>   The camera does not move.
> - Opening: a centered title card (logo, a 92 px title, a 30 px subtitle such as "Done in four quick
>   steps"), with the letters rising in. Then the window rises from below with a slight 3D tilt and settles.
> - A drawn arrow pointer (black with a white edge and a soft drop shadow) moves along a slight arc with
>   human easing. It presses with a small shrink and a fading ripple ring, and actually clicks the app.
> - A grey rounded outline with a faint halo surrounds the element being explained; the rest dims
>   slightly. For consecutive form fields the outline glides from field to field.
> - A dark rounded note (#1f2733, 16 px radius, a beak pointing at the outline) springs in beside the
>   element. It holds a Title Case title, an "n of N" count and one short sentence describing what the
>   element does, never a command.
> - Typing draws each letter rising out of a blur into the real field behind a gliding caret. It is
>   quick, and quicker for long text.
> - Four to six numbered steps, about a minute in total. End on the success state with its note, then fade the
>   window out and show a short closing title card.
>
> **How to build it:**
> - Drive headless Chrome over the DevTools Protocol.
> - Load the app in an iframe inside a "stage" page served from the app's own origin (intercept a path such
>   as /__tour), so the stage can read element positions.
> - Inject a fake clock before the app's scripts run. It replaces setTimeout, setInterval,
>   requestAnimationFrame and performance.now, and steps the Web Animations by exactly 1/60 s per frame.
> - Screenshot every frame and pipe the PNGs to ffmpeg (libx264, crf 15, yuv420p, bt709, faststart), so
>   playback is perfectly smooth.
> - Keep the tour as a small script of steps: move the pointer, click, focus, note, type, wait.
> - Record cue times (clicks, keys, notes) to a JSON file. A small Python script then mixes a quiet warm
>   pad, soft clicks, key ticks and a light tone per note into the final MP4 using numpy and
>   imageio-ffmpeg.
> - Support `--scale 0.5` for quick drafts and `--from`/`--to` to re-render one section.
> - Put it all in `tools/product-tour/` with a README.
>
> First list the selectors you will use for each step and check they exist in the running app. Then render
> a half-scale draft, show me frames from it, and adjust the timing before the full render.

If the product is akiga itself, a shorter prompt is enough:

> Using `tools/product-tour/` (read its README and `RECREATE.md`), make a video of **[feature]** like
> `tours/google-workspace.mjs`: the flow is **[steps]**, ending on **[end state]**. Record from a sign-in-free
> copy on port 3055, render a half-scale draft first, then the full video with sound into `exports/`.
