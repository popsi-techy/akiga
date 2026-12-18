/** Customize Your Dashboard: from opening Customize to saving the layout, in five steps. */
export const url = '/iga/dashboard';
export const size = [1440, 860];
export const storage = { 'iga.sidebarCollapsed': '1' };

const item = (text) => `[...doc.querySelectorAll('[aria-roledescription="sortable"]')].find((e) => e.textContent.includes('${text}'))`;
const button = (text) => `[...doc.querySelectorAll('button')].find((e) => e.textContent.trim() === '${text}')`;

/** `still`: once the window has risen into place it stays in the center, and the camera never moves. */
export const script = (tour) => play(tour, {});

export async function play(tour, { still = false }) {
  if (still) tour = { ...tour, camera: () => {} };
  const { s, move, wait, run, centre } = tour;
  const wide = [720, 430, still ? 1.17 : 1.07];
  const step = (n, title, body, at, side) => tour.note({ title, body, count: `${n} of 5`, at, side });

  await tour.target('customize', button('Customize'));
  await tour.target('done', button('Done'));
  await tour.target('cards', `doc.querySelector('button[aria-label="Dashboard Cards"]')`);
  await tour.target('tile', item('Orphan Accounts'));
  await tour.target('tile-first', item('Applications'));
  await tour.target('card', item('Quick Actions'));
  await tour.target('card-first', item('Access Certification'));
  await tour.target('option', `[...doc.querySelectorAll('[role="menuitemcheckbox"], .MuiPopover-paper label, .MuiPopover-paper [role="checkbox"], .MuiPopover-paper li')].find((e) => e.textContent.trim() === 'SoD Policies')`);

  // Opening: the promise, then the product rises into place.
  [s.cam.x, s.cam.y, s.cam.z] = still ? wide : [720, 430, .98];
  Object.assign(s.win, { o: 0, dy: 240, tilt: 16, s: still ? .88 : .94 });
  tour.title({ logo: true, text: 'Customize your dashboard', sub: 'Five quick steps to make it yours' });
  await wait(2.9);
  tour.untitle();
  await wait(.3);
  move(s.win, { o: 1 }, .6, (p) => p);
  move(s.win, { dy: 0, tilt: 0, s: 1 }, 1.5);
  tour.camera(...wide, 1.5);
  await wait(1.75);

  // 1. Customize
  const c = await centre('customize', [.5, .55]);
  Object.assign(s.cur, { x: 900, y: 560 });
  move(s.cur, { o: 1 }, .3, (p) => p);
  tour.camera(1090, 250, 1.75, 1.5);
  await wait(.15);
  tour.pointer(c.x, c.y, 1.3, -.1);
  await wait(1.05);
  tour.focus('customize');
  await wait(.15);
  step(1, 'Click Customize', 'Tiles and cards become movable.', 'customize', 'left');
  await wait(2.3);
  await tour.click();
  tour.unfocus(); tour.unnote();
  await wait(.35);

  // 2. A tile to the front of its row
  tour.camera(720, 285, 1.3, 1.4);
  await wait(.5);
  const a = await centre('tile', [.42, .6]);
  await run(tour.pointer(a.x, a.y, .95, .12));
  step(2, 'Drag a tile to reorder', 'Put the number you check most first.', 'cursor', 'bottom');
  await wait(1.5);
  const a1 = await centre('tile-first', [.42, .6]);
  await tour.press();
  await wait(.15);
  await run(tour.pointer(a1.x - 12, a1.y, 1.9, .035));
  await wait(.35);
  await tour.release(true);
  await wait(.75);
  tour.unnote();
  await wait(.2);

  // 3. A card to the front of its row
  tour.camera(720, 430, 1.2, 1.3);
  const b = await centre('card', [.4, .07]);
  await run(tour.pointer(b.x, b.y, 1.2, -.08));
  step(3, 'Move any card', 'The others make room as you go.', 'cursor', 'top');
  await wait(1.5);
  const b1 = await centre('card-first', [.4, .07]);
  await tour.press();
  await wait(.15);
  await run(tour.pointer(b1.x - 6, b1.y + 6, 1.9, -.05));
  await wait(.35);
  await tour.release(true);
  await wait(.8);
  tour.unnote();
  await wait(.2);

  // 4. Choose what is shown
  const d = await centre('cards', [.5, .55]);
  tour.camera(1010, 330, 1.45, 1.4);
  await run(tour.pointer(d.x, d.y, 1.25, -.1));
  tour.focus('cards');
  step(4, 'Choose what to show', 'Every tile and card is listed here.', 'cards', 'left');
  await wait(1.9);
  await tour.click();
  tour.unfocus(); tour.unnote();
  tour.camera(745, 470, 1.24, 1.3);
  await wait(.7);
  const e = await centre('option', [.1, .5]);
  await run(tour.pointer(e.x, e.y, .9, .12));
  step(4, 'Clear a box to hide it', 'The rest of the row fills the space.', 'option', 'left');
  await wait(1.7);
  await tour.click();
  await wait(1.5);
  tour.unnote();

  // 5. Done
  const f = await centre('done', [.5, .55]);
  await tour.key('Escape');
  tour.camera(1090, 250, 1.65, 1.4);
  await run(tour.pointer(f.x, f.y, 1.2, -.12));
  tour.focus('done');
  step(5, 'Click Done to save', 'Your layout is kept for next time.', 'done', 'left');
  await wait(2.2);
  await tour.click();
  tour.unfocus(); tour.unnote();
  await wait(.5);

  // The finished dashboard, then goodbye.
  tour.camera(...wide, 1.5);
  move(s.cur, { o: 0 }, .4, (p) => p);
  await wait(3);
  if (!still) move(s.win, { dy: 160, tilt: 12, s: .95 }, 1.1, (p) => p ** 3);
  move(s.win, { o: 0 }, .55, (p) => p, { delay: still ? .2 : .5 });
  await wait(1);
  tour.title({ logo: true, text: 'Your dashboard, your way', y: 540 });
  await wait(3);
  tour.untitle();
  await wait(.7);
}
