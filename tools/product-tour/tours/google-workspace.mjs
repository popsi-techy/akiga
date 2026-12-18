/** Onboard Google Workspace: from the catalog to an authorized connection (the video), or on to its first sync (the clickable tour). */
export const url = '/iga/directory/applications/onboard';
export const size = [1280, 764];
export const storage = { 'iga.sidebarCollapsed': '1' };

const drawer = `[...doc.querySelectorAll('.MuiDrawer-paper')].pop()`;
/** A field in the open drawer, by its label. */
const field = (label) => `[...(${drawer}?.querySelectorAll('.MuiInputBase-root') ?? [])].find((e) => {
  let p = e.parentElement; while (p && !p.querySelector('label')) p = p.parentElement;
  return p?.querySelectorAll('.MuiInputBase-root').length === 1 && p.querySelector('label').textContent.replace(/[*\\s]+$/, '').trim() === '${label}';
})`;
const button = (text, root = 'doc') => `[...(${root}?.querySelectorAll('button') ?? [])].find((e) => e.textContent.trim().startsWith('${text}'))`;

/** Where everything is, as code the page runs. The clickable tour uses the same list. */
export const targets = {
  search: `doc.querySelector('input[aria-label="Search Application Types"]')?.closest('.MuiInputBase-root')`,
  google: `doc.querySelector('button[aria-label="Select Google Workspace"]')?.parentElement`,
  name: field('Application Name'),
  description: field('Description'),
  access: field('Application Access URL'),
  lifecycle: `doc.querySelector('input[aria-label="Automated lifecycle provisioning"]')?.closest('.MuiSwitch-root')`,
  provisioning: `(() => { let e = doc.querySelector('input[aria-label="Automated lifecycle provisioning"]'); while (e && !e.textContent.includes('Cannot be edited')) e = e.parentElement; return e; })()`,
  continue: button('Continue', drawer),
  add: button('Add Authorization', `doc.querySelector('main')`),
  oauth: `[...(${drawer}?.querySelectorAll('[role="radio"], [role="radiogroup"] label') ?? [])].find((e) => e.textContent.includes('OAuth') || e.getAttribute('aria-label')?.includes('OAuth'))`,
  grant: field('Grant Type'),
  code: `[...doc.querySelectorAll('[role="option"]')].find((e) => e.textContent.includes('Authorization Code'))`,
  id: field('Client ID'),
  secret: field('Client Secret'),
  authUrl: field('Authorization Endpoint'),
  tokenUrl: field('Token Endpoint'),
  scope: field('Scope'),
  body: `${drawer}?.querySelector('.ds-scroll')`,
  test: button('Test Authorization', drawer),
  save: button('Save and Authorize', drawer),
  status: `[...doc.querySelectorAll('main h1')].map((h) => h.parentElement).find((e) => e.textContent.includes('Authorized') && !e.textContent.includes('Not Authorized'))`,
  next: button('Next: Manage'),
  navApps: `doc.querySelector('a[href="/iga/directory/applications"]')`,
  navDirectory: `[...doc.querySelectorAll('aside button, nav button')].find((b) => b.textContent.trim() === 'Directory')`,
  onboard: button('Onboard New Application'),
  drawer: drawer,
  identitySwitch: `doc.querySelector('input[aria-label="Authoritative identity source"]')?.closest('.MuiSwitch-root')`,
  identity: `(() => { let e = doc.querySelector('input[aria-label="Authoritative identity source"]'); while (e && !e.textContent.includes('Authoritative Identity Source')) e = e.parentElement; return e; })()`,
  requestSwitch: `doc.querySelector('input[aria-label="Requestable by users"]')?.closest('.MuiSwitch-root')`,
  requestable: `(() => { let e = doc.querySelector('input[aria-label="Requestable by users"]'); while (e && !e.textContent.includes('Requestable by Users')) e = e.parentElement; return e; })()`,
  allSwitch: `doc.querySelector('input[aria-label="Make all imported entitlements requestable by default"]')?.closest('.MuiSwitch-root')`,
  allRow: `(() => { let e = doc.querySelector('input[aria-label="Make all imported entitlements requestable by default"]'); while (e && !e.textContent.includes('Make All Imported Entitlements')) e = e.parentElement; return e; })()`,
  catalog: `doc.querySelector('main')`,
  useCases: `[...(${drawer}?.querySelectorAll('h2') ?? [])].find((h) => h.textContent.trim() === 'Application Use Cases')?.parentElement`,
  configure: `[...doc.querySelectorAll('main *')].filter((e) => { const t = e.textContent, r = e.getBoundingClientRect(); return t.includes('Manage Connections') && t.includes('Authorization') && !t.includes('Add Authorization') && !t.includes('Overview') && r.left < innerWidth / 2; }).sort((a, b) => { const A = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; }; return A(b) - A(a); })[0]`,
  methods: `${drawer}?.querySelector('[role="radiogroup"]')`,
  grants: `doc.querySelector('[role="listbox"]')`,
  redirect: field('Redirect URL'),
  toast: `[...doc.querySelectorAll('[role="status"]')].find((e) => e.textContent.includes('test passed'))`,
  details: `(() => { const a = ${field('Application Name')}, b = ${field('Application Access URL')}; let e = a; while (e && !e.contains(b)) e = e.parentElement; return e; })()`,
  credentials: `(() => { const a = ${field('Client ID')}, b = ${field('Token Endpoint')}; let e = a; while (e && !e.contains(b)) e = e.parentElement; return e; })()`,
  manage: `[...doc.querySelectorAll('main button, main a, main [role="button"]')].find((e) => e.textContent.trim().startsWith('Manage Connections'))`,
  connections: `[...doc.querySelectorAll('main *')].filter((e) => { const t = e.textContent.trim(); return t.startsWith('Connections') && t.includes('Inbound'); }).sort((a, b) => { const A = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; }; return A(b) - A(a); })[0]`,
  reconTab: `[...doc.querySelectorAll('[role="tab"]')].find((e) => e.textContent.trim() === 'Reconciliation')`,
  syncNow: button('Sync Now', `doc.querySelector('main')`),
  allRecords: `[...(${drawer}?.querySelectorAll('label, [role="radio"]') ?? [])].find((e) => e.textContent.includes('All Records'))`,
  syncBody: `${drawer}?.querySelector('.ds-scroll') ?? ${drawer}`,
  runPreview: button('Run Preview', drawer),
  importChanges: button('Import Changes', drawer),
  checklistClose: `(() => { const h = [...doc.querySelectorAll('h1, h2, h3, p, span, div')].find((e) => e.children.length === 0 && e.textContent.trim() === 'Setup Checklist'); let e = h; while (e && !e.querySelector('button')) e = e.parentElement; return e?.querySelector('button'); })()`,
  synced: `[...doc.querySelectorAll('[role="status"]')].find((e) => e.textContent.includes('Sync finished'))`,
  history: `doc.querySelector('main table')?.closest('.MuiPaper-root') ?? doc.querySelector('main table')?.parentElement`,
  syncTable: `doc.querySelector('main table')`,
  inbound: `(() => { const t = [...doc.querySelectorAll('main *')].filter((e) => { const x = e.textContent; return x.includes('Accounts Fetch') && x.includes('Entitlements Fetch') && !x.includes('Outbound'); }); return t.sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0]; })()`,
  syncActions: `(() => { const a = ${button('Set schedule', `doc.querySelector('main')`)}, b = ${button('Sync Now', `doc.querySelector('main')`)}; let e = a; while (e && !e.contains(b)) e = e.parentElement; return e; })()`,
};

/**
 * Sets up the two fetch calls on the new application, as Manage Connections would after its API
 * calls are added: the tour explains that screen but does not walk through building each call.
 */
const seedFetches = `(() => {
  const app = location.pathname.split('/').pop();
  const auths = JSON.parse(localStorage.getItem('iga.appAuthorizations.v1')).authorizations;
  const authId = Object.values(auths).find((a) => a.applicationId === app && a.authorized)?.id;
  const store = JSON.parse(localStorage.getItem('iga.connectionEvents.v1'));
  const urls = { 'accounts-fetch': 'https://admin.googleapis.com/admin/directory/v1/users', 'entitlements-fetch': 'https://admin.googleapis.com/admin/directory/v1/groups' };
  for (const kind of Object.keys(urls)) {
    const t = Object.values(store.events).find((e) => e.kind === kind && e.attributes.length && e.url);
    const id = 'evt-' + app + '-' + kind;
    store.events[id] = { ...structuredClone(t), id, applicationId: app, authorizationId: authId, url: urls[kind], enabled: true, updatedAt: new Date().toISOString() };
  }
  localStorage.setItem('iga.connectionEvents.v1', JSON.stringify(store));
  return app;
})()`;

export async function script(tour) {
  const { s, move, wait, run, centre } = tour;
  const STEPS = 6;
  const step = (n, title, body, at, side) => tour.note({ title, body, count: `${n} of ${STEPS}`, at, side });
  const go = async (name, dur = .9, bend = .08, at = [.5, .55]) => { const c = await centre(name, at); await run(tour.pointer(c.x, c.y, dur, bend)); };
  const clear = () => { tour.unfocus(); tour.unnote(); };

  for (const [name, body] of Object.entries(targets)) await tour.target(name, body);

  // Opening: the promise, then the product rises into place and stays there.
  [s.cam.x, s.cam.y, s.cam.z] = [640, 382, 1.32];
  Object.assign(s.win, { o: 0, dy: 240, tilt: 16, s: .88 });
  tour.title({ logo: true, text: 'Onboard Google Workspace', sub: 'Connected in six quick steps' });
  await wait(2.8);
  tour.untitle();
  await wait(.3);
  move(s.win, { o: 1 }, .6, (p) => p);
  move(s.win, { dy: 0, tilt: 0, s: 1 }, 1.5);
  await wait(1.7);

  // 1. Find it
  Object.assign(s.cur, { x: 860, y: 560 });
  move(s.cur, { o: 1 }, .3, (p) => p);
  await go('search', 1, -.1, [.3, .6]);
  await tour.click();
  tour.focus('search');
  step(1, 'Find Google Workspace', 'Search the catalog by name.', 'search', 'bottom');
  await wait(.8);
  await tour.type('search', 'Google', .4);
  await wait(1);
  clear();
  await go('google', .85, .1, [.5, .5]);
  await wait(.15);
  await tour.click();
  await wait(.75);

  // 2. Name it
  await go('name', .75, -.1, [.4, .6]);
  await tour.click();
  tour.focus('name');
  step(2, 'Name the application', 'Say what it is for, and where it opens.', 'name', 'left');
  await wait(1.1);
  move(s.cur, { o: 0 }, .25, (p) => p);
  await tour.type('name', 'Acme Google Workspace');
  await wait(.15);
  s.note.at = 'description';
  tour.slide('description');
  await wait(.35);
  await tour.type('description', 'Mail, Calendar and Drive for the whole company');
  await wait(.15);
  s.note.at = 'access';
  tour.slide('access');
  await wait(.35);
  await tour.type('access', 'https://workspace.google.com');
  await wait(.7);
  clear();

  // 3. Let IGA manage it
  move(s.cur, { o: 1 }, .25, (p) => p);
  await go('lifecycle', .8, .1);
  tour.focus('provisioning');
  step(3, 'Turn on provisioning', 'IGA creates and removes accounts for you.', 'provisioning', 'left');
  await wait(1.3);
  await tour.click();
  await wait(1);
  clear();
  await go('continue', .8, -.08);
  await wait(.1);
  await tour.click();
  await wait(.3);
  await tour.until('add');
  await wait(.7);

  // 4. How IGA signs in
  await go('add', 1, .1);
  tour.focus('add');
  step(4, 'Add an authorization', 'This is how IGA signs in to Google.', 'add', 'bottom');
  await wait(1.6);
  await tour.click();
  clear();
  await wait(.65);
  await go('oauth', .75, -.1, [.2, .5]);
  await wait(.1);
  await tour.click();
  await wait(.5);
  await go('grant', .6, .1, [.5, .6]);
  await tour.click();
  await wait(.45);
  await go('code', .4, .1, [.3, .5]);
  await tour.click();
  await wait(.5);

  // 5. The credentials: the outline runs down the form and each field fills as it lands
  await tour.scroll('body', 190, .6);
  await go('id', .5, -.1, [.4, .6]);
  await tour.click();
  tour.focus('id');
  step(5, 'Paste Google credentials', 'Copy them from the Google Cloud console.', 'id', 'left');
  await wait(1.2);
  move(s.cur, { o: 0 }, .25, (p) => p);
  await tour.type('id', '482910365712-acme-iga.apps.googleusercontent.com');
  const fill = async (name, text) => {
    await wait(.06);
    s.note.at = name;
    tour.slide(name, .38);
    await wait(.3);
    await tour.type(name, text);
  };
  await fill('secret', 'sample-secret-for-the-demo');
  await fill('authUrl', 'https://accounts.google.com/o/oauth2/v2/auth');
  await fill('tokenUrl', 'https://oauth2.googleapis.com/token');
  const low = await tour.ev(`(() => { const b = stage.el('body').getBoundingClientRect(), r = stage.rect('scope'); return Math.max(0, r.y + r.h + 24 - b.bottom); })()`);
  if (low) { const d = tour.scroll('body', low + 30, .5); await d; }
  await fill('scope', 'https://www.googleapis.com/auth/admin.directory.user');
  await wait(.5);
  clear();

  // 6. Test, then save
  move(s.cur, { o: 1 }, .25, (p) => p);
  await go('test', .85, .1);
  tour.focus('test');
  step(6, 'Test, then authorize', 'The test signs in once and saves nothing.', 'test', 'top');
  await wait(1.5);
  await tour.click();
  await wait(1.9);
  clear();
  await go('save', .8, -.12);
  await wait(.1);
  await tour.click();
  await wait(.9);

  // Connected
  move(s.cur, { o: 0 }, .4, (p) => p);
  tour.focus('status');
  tour.note({ title: 'Google Workspace is connected', body: 'Next, choose what IGA syncs.', at: 'status', side: 'bottom' });
  await wait(3);
  clear();
  await wait(.5);
  move(s.win, { o: 0 }, .55, (p) => p, { delay: .1 });
  await wait(.9);
  tour.title({ logo: true, text: 'Connected, and under control', y: 540 });
  await wait(3);
  tour.untitle();
  await wait(.7);
}

/** The clickable version: from the dashboard to a connected Google Workspace, and the visitor clicks. */
export const interactiveUrl = '/iga/dashboard';
export const interactiveStorage = { 'iga.sidebarCollapsed': '0' };
export const interactiveTitle = { text: 'Onboard Google Workspace', sub: 'From the catalog to its first sync. Click through it yourself.', end: 'Connected and synced', endSub: 'Its accounts and entitlements are in IGA now.' };

/**
 * The clickable tour, in 14 steps: an overview of each screen, one click that does what it describes.
 * A form fills itself in when clicked, and a long one can be scrolled first. Notes sit beside what they
 * point at, never over it.
 */
export async function interactive(cap) {
  const note = (title, body, side) => ({ title, body, side });

  // 1–3. Finding Google Workspace
  await cap.until('navApps');
  if (!(await cap.visible('navApps'))) await cap.click('navDirectory');
  await cap.step({ hotspot: 'navApps', note: note('Applications', 'Every application IGA governs, and where new ones are onboarded.', 'right') });
  await cap.follow('navApps');
  await cap.until('onboard');
  await cap.wait(800);
  await cap.step({ hotspot: 'onboard', note: note('Onboard New Application', 'Opens a catalog of application types, each with the settings it needs.', 'bottom') });
  await cap.follow('onboard');
  await cap.until('google');
  await cap.wait(800);
  await cap.step({ hotspot: 'google', note: note('The Application Catalog', 'Every application IGA can connect, grouped by category and searchable by name. Google Workspace opens its setup.', 'top-left') });
  await cap.click('google', 1200);

  // 4–5. What it is, and what IGA does with it
  await cap.until('name');
  const details = [
    ['name', 'Acme Google Workspace'],
    ['description', 'Mail, Calendar and Drive for the whole company'],
    ['access', 'https://workspace.google.com'],
  ];
  await cap.step({
    hotspot: 'details',
    note: note('Application Details', 'The name shown across IGA, what this instance is for, and the link people use to open it.', 'left'),
    fill: details,
  });
  for (const [f, text] of details) await cap.type(f, text);
  await cap.click('lifecycle');
  await cap.click('requestSwitch');
  await cap.wait(400);
  await cap.reveal('useCases');
  await cap.step({
    hotspot: 'useCases',
    note: note(
      'Application Use Cases',
      'Lifecycle Provisioning: IGA creates, updates and disables accounts. Authoritative Identity Source: its records create user identities, as an HR system does, so it stays off here. Requestable by Users: people can ask for access.',
      'left',
    ),
  });
  await cap.follow('continue');

  // 6–9. How IGA signs in
  await cap.until('add');
  await cap.wait(800);
  await cap.step({ hotspot: 'add', note: note('Add Authorization', 'How IGA signs in to Google Workspace. Nothing is read or changed until it can.', 'bottom') });
  await cap.click('add', 1200);
  await cap.click('oauth');
  await cap.click('grant');
  await cap.click('code');
  await cap.wait(400);
  const creds = [
    ['id', '482910365712-acme-iga.apps.googleusercontent.com'],
    ['secret', 'sample-secret-for-the-demo'],
    ['authUrl', 'https://accounts.google.com/o/oauth2/v2/auth'],
    ['tokenUrl', 'https://oauth2.googleapis.com/token'],
    ['scope', 'https://www.googleapis.com/auth/admin.directory.user'],
  ];
  await cap.step({
    hotspot: 'body',
    scroller: 'body',
    note: note(
      'OAuth 2.0, Authorization Code',
      'A Google admin approves IGA once; IGA refreshes its token after that. The client ID and secret come from the Google Cloud console. Scroll the form, or fill it in.',
      'left',
    ),
    fill: creds,
  });
  for (const [f, text] of creds) await cap.type(f, text);
  await cap.until('test');
  await cap.step({ hotspot: 'test', note: note('Test Authorization', 'Signs in to Google once with these values, and saves nothing.', 'top') });
  await cap.click('test', 400);
  await cap.until('toast');
  await cap.wait(700);
  await cap.step({ hotspot: 'toast', note: note('The Test Passed', 'Google accepted the credentials. Next, Save and Authorize keeps them.', 'left') });
  await cap.click('save', 1500);
  await cap.until('status');

  // 10. What IGA reads
  const app = await cap.run(seedFetches);
  await cap.go(`/iga/directory/applications/${app}?tab=provisioning`);
  await cap.until('manage');
  if (await cap.visible('checklistClose')) await cap.click('checklistClose', 600);
  await cap.click('manage', 1200);
  await cap.until('inbound');
  await cap.step({
    hotspot: 'inbound',
    note: note('Manage Connections', 'The calls IGA makes once signed in. Accounts Fetch reads Google users; Entitlements Fetch reads groups.', 'left'),
  });

  // 11–14. The first sync
  await cap.click('reconTab', 1200);
  await cap.until('syncActions');
  await cap.step({
    hotspot: 'syncActions',
    note: note('Reconciliation', 'Set Schedule syncs on a regular cadence. Sync Now runs once, right away.', 'bottom'),
  });
  await cap.click('syncNow', 1000);
  await cap.until('allRecords');
  await cap.click('allRecords', 400);
  await cap.step({
    hotspot: 'syncBody',
    note: note('What to Read', 'Accounts and entitlements, every record. The first sync always shows a preview, so nothing is imported unseen.', 'left'),
  });
  await cap.click('runPreview', 400);
  await cap.until('importChanges');
  await cap.wait(500);
  await cap.step({
    hotspot: 'importChanges',
    note: note('Sync Preview', 'What the sync read, and what it would add. Nothing is in IGA until Import Changes.', 'top'),
  });
  await cap.click('importChanges', 400);
  await cap.until('synced');
  await cap.wait(900);
  await cap.step({
    hotspot: 'syncTable',
    end: true,
    note: note(
      'All Data Fetched',
      'One row per resource synced: when it ran, whether by hand or on schedule, which call read it, how many records were added or removed, and that it succeeded.',
      'bottom',
    ),
  });
}
