/**
 * Records a product tour from the real product, one frame at a time.
 *
 * The product runs inside a stage (stage.html) that draws the camera, pointer, outline and notes.
 * Time is not real: every frame moves the product's timers and animations on by exactly 1/60 s and
 * is then photographed, so the result is perfectly smooth however slow the computer is.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..');
const FONT = join(REPO, 'apps/design-system/node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FPS = 60;

/** Runs in the product before its own code: real timers until start(), then ours. */
const CLOCK = `(() => {
  if (window.top === window) return;
  const real = { st: setTimeout.bind(window), ct: clearTimeout.bind(window), si: setInterval.bind(window), ci: clearInterval.bind(window), raf: requestAnimationFrame.bind(window), caf: cancelAnimationFrame.bind(window), now: performance.now.bind(performance) };
  let on = false, t = 0, id = 1e7; const q = new Map(); const seen = new WeakSet();
  const add = (fn, ms, every, args) => { q.set(++id, { fn, at: t + Math.max(0, +ms || 0), every, args }); return id; };
  window.setTimeout = (fn, ms, ...a) => on ? add(fn, ms, 0, a) : real.st(fn, ms, ...a);
  window.setInterval = (fn, ms, ...a) => on ? add(fn, ms, Math.max(4, +ms || 4), a) : real.si(fn, ms, ...a);
  window.requestAnimationFrame = (fn) => on ? add(() => fn(t), 0, 0, []) : real.raf(fn);
  window.clearTimeout = (i) => { q.delete(i) || real.ct(i); };
  window.clearInterval = (i) => { q.delete(i) || real.ci(i); };
  window.cancelAnimationFrame = (i) => { q.delete(i) || real.caf(i); };
  performance.now = () => on ? t : real.now();
  window.__clock = {
    start() { t = real.now(); on = true; },
    tick(ms) {
      if (!on) return;
      t += ms;
      for (const [i, j] of [...q].filter(([, j]) => j.at <= t).sort((a, b) => a[1].at - b[1].at)) {
        if (!q.has(i)) continue;
        if (j.every) j.at = t + j.every; else q.delete(i);
        try { j.fn(...j.args); } catch (e) { console.error(e); }
      }
      for (const a of document.getAnimations()) {
        const end = a.effect?.getComputedTiming().endTime ?? 0;
        if (!seen.has(a)) { seen.add(a); const c = a.currentTime ?? 0; a.pause(); a.currentTime = Math.min(c, ms); continue; }
        if (a.playState === 'finished') continue;
        const next = (a.currentTime ?? 0) + ms;
        if (next >= end) a.finish(); else a.currentTime = next;
      }
    },
  };
})();`;

const clamp = (n) => Math.max(0, Math.min(1, n));
export const ease = {
  /** The camera: leaves gently, arrives very gently. */
  glide: (p) => (p < .5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2),
  out: (p) => 1 - (1 - p) ** 4,
  in: (p) => p ** 3,
  /** The hand: how a person moves from rest to rest. */
  hand: (p) => p ** 3 * (10 - 15 * p + 6 * p * p),
  /** Arrives a touch past its place and settles. */
  spring: (p) => 1 - Math.exp(-6.5 * p) * Math.cos(7.5 * p) * (1 - p),
};

export async function cdp(port) {
  let info;
  for (let i = 0; i < 100 && !info; i++) {
    info = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null);
    if (!info) await new Promise((r) => setTimeout(r, 100));
  }
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0; const wait = new Map(); const on = {};
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.no(new Error(JSON.stringify(d.error))) : w.ok(d.result); } else on[d.method]?.(d.params);
  };
  return { on, send: (method, params = {}) => new Promise((ok, no) => { wait.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); }) };
}

/**
 * @param {{ base: string, url: string, size: [number, number], out: string, ffmpeg: string, scale?: number, from?: number, to?: number, storage?: Record<string,string> }} o
 * @param {(tour: object) => Promise<void>} script
 */
export async function record(o, script) {
  const profile = mkdtempSync(join(tmpdir(), 'tour-'));
  const port = 9300 + Math.floor(Math.random() * 500);
  const scale = o.scale ?? 1;
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1920,1080', '--hide-scrollbars', '--no-first-run', '--disable-extensions', '--font-render-hinting=none', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
  let video;
  try {
    const { send, on } = await cdp(port);
    const ev = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: scale, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `${CLOCK}\n${Object.entries(o.storage ?? {}).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('')}` });
    // The stage is served under the product's own address, so it can read where things are.
    await send('Fetch.enable', { patterns: [{ urlPattern: '*/__tour*' }] });
    on['Fetch.requestPaused'] = ({ requestId, request }) => {
      const font = request.url.endsWith('.woff2');
      send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: font ? 'font/woff2' : 'text/html; charset=utf-8' }], body: readFileSync(font ? FONT : join(HERE, 'stage.html')).toString('base64') });
    };
    const loaded = new Promise((r) => (on['Page.loadEventFired'] = r));
    await send('Page.navigate', { url: `${o.base}/__tour` });
    await loaded;
    await ev(`stage.open(${JSON.stringify(o.url)}, ${o.size[0]}, ${o.size[1]})`);
    await new Promise((r) => setTimeout(r, 3500));
    await ev('document.fonts.ready.then(() => document.getElementById("app").contentWindow.__clock.start())');

    video = spawn(o.ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', o.out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r) => video.on('close', r));

    const s = {
      cam: { x: o.size[0] / 2, y: o.size[1] / 2, z: 1 },
      win: { o: 0, dy: 0, tilt: 0, s: 1 },
      cur: { x: 0, y: 0, o: 0, s: 1 },
      focus: { name: null, o: 0, dim: 1, from: null, m: 1 },
      type: null,
      scroll: null,
      note: { at: null, side: 'bottom', o: 0 },
      title: { in: 0, out: 1, y: 520 },
      clicks: [],
    };
    const tweens = new Set();
    const cues = [];
    let typed = 0;
    let t = 0, down = false, live = false, frames = 0;

    const frame = async () => {
      t += 1 / FPS;
      for (const w of [...tweens]) {
        const p = clamp((t - w.t0) / w.dur);
        if (t < w.t0) continue;
        w.from ??= Object.fromEntries(Object.keys(w.to).map((k) => [k, w.obj[k]]));
        const e = p >= 1 ? 1 : w.fn(p);
        for (const k in w.to) w.obj[k] = w.from[k] + (w.to[k] - w.from[k]) * e;
        w.each?.(p);
        if (p >= 1) { tweens.delete(w); w.ok(); }
      }
      s.clicks = s.clicks.filter((c) => c.p < 1);
      if (live) {
        const z = s.cam.z;
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 960 - s.cam.x * z + s.cur.x * z, y: 540 - s.cam.y * z + s.cur.y * z, button: down ? 'left' : 'none', buttons: down ? 1 : 0 });
      }
      await ev(`stage.frame(${JSON.stringify(s)}, ${1000 / FPS})`);
      frames++;
      if (t >= (o.from ?? 0) && t <= (o.to ?? Infinity)) {
        const { data } = await send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
        if (!video.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => video.stdin.once('drain', r));
      }
      if (frames % 120 === 0) console.log(`${t.toFixed(1)}s`);
    };

    /** Starts a move and carries on; `await tour.run(promise)` or `wait` plays it. */
    const move = (obj, to, dur, fn = ease.glide, opt = {}) => new Promise((ok) => tweens.add({ obj, to, dur, fn, t0: t + (opt.delay ?? 0), each: opt.each, ok }));
    const wait = async (sec) => { const end = t + sec - 1e-6; while (t < end) await frame(); };
    const run = async (...p) => { let over = false; Promise.all(p).then(() => (over = true)); while (!over) { await frame(); await Promise.resolve(); } };
    const rect = (name) => ev(`stage.rect(${JSON.stringify(name)})`);
    const centre = async (name, at = [.5, .5]) => { const r = await rect(name); if (!r) throw new Error(`Not on the page: ${name}`); return { x: r.x + r.w * at[0], y: r.y + r.h * at[1], r }; };
    const button = (type) => { const z = s.cam.z; return send('Input.dispatchMouseEvent', { type, x: 960 - s.cam.x * z + s.cur.x * z, y: 540 - s.cam.y * z + s.cur.y * z, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); };

    const tour = {
      s, move, wait, run, rect, centre, ev, cues,
      now: () => t,
      target: (name, body) => ev(`stage.target(${JSON.stringify(name)}, ${JSON.stringify(body)})`),
      camera: (x, y, z, dur = 1.3, opt) => move(s.cam, { x, y, z }, dur, ease.glide, opt),
      /** Moves the pointer along a slight arc, as a hand does. */
      pointer(x, y, dur = .9, bend = .08, opt = {}) {
        const a = { ...s.cur }, dx = x - a.x, dy = y - a.y, k = { p: 0 };
        return move(k, { p: 1 }, dur, ease.hand, { ...opt, each: () => { const arc = Math.sin(Math.PI * k.p) * bend; s.cur.x = a.x + dx * k.p - dy * arc; s.cur.y = a.y + dy * k.p + dx * arc; } });
      },
      async focus(name, dim = 1) { Object.assign(s.focus, { name, o: 0, from: null, m: 1 }); s.focus.dim = dim; cues.push({ t, kind: 'focus' }); return move(s.focus, { o: 1 }, .6, ease.out); },
      /** Glides the outline from where it is to another target. */
      async slide(name, dur = .45) {
        Object.assign(s.focus, { from: await rect(s.focus.name), name, m: 0 });
        return move(s.focus, { m: 1 }, dur, ease.glide);
      },
      /** Types into the field inside a target. Fast, and faster the longer the text. */
      async type(name, text, dur = Math.min(.95, .28 + text.length * .0145)) {
        const ty = { id: ++typed, name, text, t: 0, dur };
        for (let i = 0; i < text.length; i += 2) cues.push({ t: t + (i / text.length) * dur, kind: 'key' });
        s.type = ty;
        await run(move(ty, { t: dur + .26 }, dur + .26, (p) => p));
        s.type = null;
      },
      /** Scrolls the target by a distance. */
      async scroll(name, by, dur = .7) {
        s.scroll = { name, y: await ev(`(() => { const r = stage.el(${JSON.stringify(name)}); return r.scrollTop; })()`) };
        await run(move(s.scroll, { y: s.scroll.y + by }, dur));
        s.scroll = null;
      },
      /** Holds the film, not the clock on the wall, until something is on the page (a route still loading). */
      async until(name) {
        for (let i = 0; i < 200; i++) {
          if (await rect(name)) return;
          await ev(`document.getElementById('app').contentWindow.__clock.tick(1)`);
          await new Promise((r) => setTimeout(r, 50));
        }
        throw new Error(`Never appeared: ${name}`);
      },
      unfocus: () => move(s.focus, { o: 0 }, .3, ease.out),
      async note(n) { await ev(`stage.setNote(${JSON.stringify(n)})`); Object.assign(s.note, { at: n.at, side: n.side, o: 0 }); cues.push({ t, kind: 'note' }); return move(s.note, { o: 1 }, .6, ease.spring); },
      unnote: () => move(s.note, { o: 0 }, .25, ease.out),
      async press() {
        cues.push({ t, kind: 'down' });
        const c = { x: s.cur.x, y: s.cur.y, p: 0 };
        await run(move(s.cur, { s: .78 }, .1, ease.out));
        s.clicks.push(c); move(c, { p: 1 }, .85, (p) => p);
        live = true; down = true; await button('mousePressed');
      },
      async release(drop = false) {
        await button('mouseReleased'); down = false;
        cues.push({ t, kind: drop ? 'drop' : 'up' });
        if (drop) { const c = { x: s.cur.x, y: s.cur.y, p: 0 }; s.clicks.push(c); move(c, { p: 1 }, .85, (p) => p); }
        move(s.cur, { s: 1 }, .4, ease.spring);
      },
      async click() { await tour.press(); await wait(.07); await tour.release(); },
      async key(key) { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: { Escape: 27, Enter: 13 }[key] }); },
      async title(x) { await ev(`stage.setTitle(${JSON.stringify(x)})`); Object.assign(s.title, { in: 0, out: 0, y: x.y ?? 520 }); cues.push({ t, kind: 'title' }); return move(s.title, { in: 1 }, 1.5, (p) => p); },
      untitle: () => move(s.title, { out: 1 }, .5, ease.in),
    };
    await script(tour);
    video.stdin.end();
    await done;
    return { seconds: t, cues };
  } finally {
    chrome.kill();
    video?.stdin.destroy();
    await new Promise((r) => setTimeout(r, 800));
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome still holds it; the system clears it later. */ }
  }
}
