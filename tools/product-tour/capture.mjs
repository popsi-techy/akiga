/**
 * Builds a clickable tour: one HTML file a visitor steps through by clicking.
 *
 *   node tools/product-tour/capture.mjs <tour> <out.html> [--base URL]
 *
 * It opens the real product, walks the tour's steps, and at each step saves the screen as a page of
 * its own (the markup, every style it uses, its fonts and pictures), plus where the spot to click is.
 * player.html plays them back. Nothing in the file talks to the product, so it opens anywhere.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cdp } from './recorder.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FONT = join(REPO, 'apps/design-system/node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2');
const LOGO = join(REPO, 'apps/design-system/public/brand/logo-primary.svg');

const [name, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf(`--${k}`); return i < 0 ? d : rest[i + 1]; };
const base = opt('base', 'http://127.0.0.1:3055');
const tour = await import(`./tours/${name}.mjs`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs in the product: saves the screen as it is now. */
const SNAP = `(() => {
  const live = document.documentElement, copy = live.cloneNode(true);
  const pair = (sel) => [live.querySelectorAll(sel), copy.querySelectorAll(sel)];
  // What the person typed or chose lives on the element, not in the markup.
  const [li, ci] = pair('input, textarea, select');
  li.forEach((el, i) => {
    const c = ci[i];
    if (el.tagName === 'TEXTAREA') c.textContent = el.value;
    else if (el.type === 'checkbox' || el.type === 'radio') el.checked ? c.setAttribute('checked', '') : c.removeAttribute('checked');
    else c.setAttribute('value', el.value);
  });
  const [la, ca] = pair('*');
  la.forEach((el, i) => { if (el.scrollTop || el.scrollLeft) ca[i].setAttribute('data-tour-scroll', el.scrollLeft + ',' + el.scrollTop); });
  copy.querySelectorAll('script, noscript, link, style, iframe, nextjs-portal, next-route-announcer, [data-nextjs-toast], [data-nextjs-dialog-overlay]').forEach((e) => e.remove());
  copy.querySelectorAll('img').forEach((e) => { e.removeAttribute('srcset'); e.removeAttribute('loading'); });
  const css = [];
  for (const sheet of document.styleSheets) { try { for (const r of sheet.cssRules) css.push(r.cssText); } catch { /* another site's sheet */ } }
  copy.querySelector('head').innerHTML = '<meta charset="utf-8">';
  return { html: copy.outerHTML, css };
})()`;

const profile = mkdtempSync(join(tmpdir(), 'tour-'));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
try {
  const { send, on } = await cdp(port);
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const [W, H] = tour.size;
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: Object.entries(tour.interactiveStorage ?? tour.storage ?? {}).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('') });
  const loaded = new Promise((r) => (on['Page.loadEventFired'] = r));
  await send('Page.navigate', { url: base + (tour.interactiveUrl ?? tour.url) });
  await loaded;
  // The note says what a button does; the product's own tooltip would say it twice.
  await ev(`document.head.insertAdjacentHTML('beforeend', '<style>.MuiTooltip-popper{display:none!important}</style>'); true`);
  await sleep(7000);
  await ev('document.fonts.ready.then(() => true)');

  const el = (n) => `((doc) => (${tour.targets[n]}))(document)`;
  const rect = (n) => ev(`(() => { const e = ${el(n)}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  const until = async (n) => { for (let i = 0; i < 400; i++) { if (await rect(n)) return; await sleep(100); } throw new Error(`Never appeared: ${n}`); };
  const mouse = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
  };
  const click = async (n, settle = 700) => { await until(n); const r = await rect(n); await mouse(r.x + r.w / 2, r.y + r.h / 2); await sleep(settle); };
  /** Follows a link to another page. A development build can drop the first click while it compiles, so it tries again. */
  const follow = async (n, settle = 1500) => {
    const from = await ev('location.pathname');
    await click(n, 0);
    for (let i = 0; i < 300 && (await ev('location.pathname')) === from; i++) { if (i === 100) await ev(`(${el(n)})?.click()`); await sleep(100); }
    if ((await ev('location.pathname')) === from) throw new Error(`Did not leave ${from} from ${n}`);
    await sleep(settle);
  };

  const shots = [], css = [], seen = new Set();
  const cap = {
    rect, until, click, follow,
    /** Runs code in the page, for setup the tour does not show. */
    run: (js) => ev(js),
    /** Opens another page of the product and waits for it to load. */
    async go(path) {
      const done = new Promise((r) => (on['Page.loadEventFired'] = r));
      await send('Page.navigate', { url: base + path });
      await done;
      await sleep(2500);
    },
    /** On screen, not hidden in a closed group. */
    visible: async (n) => { const r = await rect(n); return !!r && r.w > 0 && r.h > 0; },
    wait: sleep,
    async type(n, text) {
      await until(n);
      await ev(`(() => { const f = ${el(n)}.querySelector('input, textarea:not([aria-hidden])'); f.focus(); f.select?.(); return true; })()`);
      await send('Input.insertText', { text });
      await sleep(250);
    },
    /** Scrolls the open drawer only when the target is not comfortably in view. */
    async reveal(n) {
      await until(n);
      await ev(`(() => { const e = ${el(n)}, b = e.closest('.ds-scroll'); if (!b) return true; const r = e.getBoundingClientRect(), v = b.getBoundingClientRect();
        if (r.top < v.top + 40 || r.bottom > v.bottom - 40) b.scrollTop += r.top - v.top - v.height * .3; return true; })()`);
      await sleep(300);
    },
    async scroll(n, by) { await ev(`(() => { ${el(n)}.scrollTop += ${by}; return true; })()`); await sleep(300); },
    async scrollIntoView(n, n2) { await ev(`(() => { const e = ${el(n)}, b = ${el(n2)}; b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - 44; return true; })()`); await sleep(300); },
    /** Saves the screen as one step. */
    async step(s) {
      // A field left focused would show its focus ring in every later step.
      await ev(`(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) a.blur(); document.body.dispatchEvent(new MouseEvent('mousemove')); return true; })()`);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: W - 2, y: H - 2 });
      await sleep(350);
      const spot = s.hotspot ? await rect(s.hotspot) : null;
      if (s.hotspot && !spot) throw new Error(`Not on the page: ${s.hotspot}`);
      const outline = s.outline ? await rect(s.outline) : spot;
      const dark = await ev(`(() => { let e = ${el(s.outline ?? s.hotspot)}; while (e) { const c = getComputedStyle(e).backgroundColor.match(/[\\d.]+/g); if (c && (c[3] === undefined || +c[3] > .5)) return (+c[0] * .3 + +c[1] * .59 + +c[2] * .11) < 110; e = e.parentElement; } return false; })()`);
      const fill = [];
      for (const [i, [f, text]] of (s.fill ?? []).entries()) {
        const r = await rect(f);
        if (!r || (!s.scroller && r.y + r.h > H)) throw new Error(`Field not in view: ${f}`);
        await ev(`(() => { ${el(f)}.querySelector('input, textarea:not([aria-hidden])').setAttribute('data-tour-field', '${i}'); return true; })()`);
        fill.push({ rect: r, text });
      }
      // A step the visitor may scroll: the wheel moves this element of the saved screen.
      if (s.scroller) await ev(`(() => { ${el(s.scroller)}.setAttribute('data-tour-scroller', ''); return true; })()`);
      const snap = await ev(SNAP);
      await ev(`(() => { document.querySelectorAll('[data-tour-field], [data-tour-scroller]').forEach((e) => { e.removeAttribute('data-tour-field'); e.removeAttribute('data-tour-scroller'); }); return true; })()`);
      for (const rule of snap.css) if (!seen.has(rule)) { seen.add(rule); css.push(rule); }
      shots.push({ html: snap.html, spot, outline, dark, fill, scroller: !!s.scroller, note: s.note, chapter: s.chapter ?? null, end: !!s.end });
      console.log(`step ${shots.length}: ${s.note?.title ?? ''}`);
    },
  };
  try { await tour.interactive(cap); } catch (e) {
    // What the page showed when it went wrong, beside the output file.
    writeFileSync(`${out}.error.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    throw e;
  }

  // Pictures and fonts go inside the file, so it opens without the product.
  const cache = new Map();
  const inline = async (u) => {
    if (u.startsWith('data:') || u.startsWith('#')) return u;
    const abs = new URL(u, base + tour.url).href;
    if (!cache.has(abs)) {
      const r = await fetch(abs);
      if (!r.ok) { console.warn(`Left out (${r.status}): ${abs}`); cache.set(abs, u); } else {
        const type = (r.headers.get('content-type') ?? 'application/octet-stream').split(';')[0];
        cache.set(abs, `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`);
      }
    }
    return cache.get(abs);
  };
  const swap = async (text, re) => {
    let outText = '', last = 0;
    for (const m of text.matchAll(re)) { outText += text.slice(last, m.index) + m[1] + (await inline(m[2])) + m[3]; last = m.index + m[0].length; }
    return outText + text.slice(last);
  };
  let style = css.join('\n');
  style = await swap(style, /(url\(\s*["']?)([^"')]+)(["']?\s*\))/g);
  for (const s of shots) s.html = await swap(s.html, /(<img[^>]*?\ssrc=")([^"]+)(")/g);

  const data = {
    title: tour.interactiveTitle, size: tour.size, style, shots,
    font: `data:font/woff2;base64,${readFileSync(FONT).toString('base64')}`,
    logo: `data:image/svg+xml;base64,${readFileSync(LOGO).toString('base64')}`,
  };
  const page = readFileSync(join(HERE, 'player.html'), 'utf8')
    .replace('<title>Product tour</title>', `<title>${tour.interactiveTitle.text}</title>`)
    .replace('/*TOUR*/null', () => JSON.stringify(data).replace(/<\/(script)/gi, '<\\/$1'));
  writeFileSync(out, page);
  console.log(`${shots.length} steps, ${(page.length / 1e6).toFixed(1)} MB: ${out}`);
} finally {
  chrome.kill();
  await sleep(800);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome still holds it */ }
}
