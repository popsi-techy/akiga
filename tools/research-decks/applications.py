"""Applications deck: UX audit of the current flow, research, and the prototype as the solution.
Same visual system as the Identities deck (deck.css, iso art, deck.js)."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from iso_art import ART
OUT = os.path.join(HERE, '..', '..', 'apps', 'design-system', 'public', 'research', 'applications-flow.html')
IMG = json.load(open(os.path.join(HERE, 'images', 'applications.json')))

# ============================================================== helpers (as in the Identities deck)
def shot(alt, style=''):
    d = IMG[alt]
    pins = ''.join(f'<span class="pin" style="{st}">{n}</span>' for st, n in d['pins'])
    return f'<div class="shot" style="{style}"><img src="{d["src"]}" alt="{alt}" />{pins}</div>'

def head(label, h2, aside=''):
    return (f'<div class="hd"><div><p class="lbl">{label}</p><h2>{h2}</h2></div>'
            + (f'<p class="aside">{aside}</p>' if aside else '<span></span>') + '</div>')

def cap(title, text=''):
    return f'<div class="cap"><b>{title}</b>' + (f'<span>{text}</span>' if text else '') + '</div>'

def orb(kind, size):
    return f'<span class="orb {kind}" style="width:{size}px; height:{size}px"></span>'

slides = []
def slide(title, body, section='', cls=''):
    slides.append((title, body, section, cls))

def chapter(num, word, line, kind):
    slide(f'Chapter {num}', f'''
<div class="chap">
  <div><p class="lbl">Chapter {num}</p><h1>{word}</h1><p class="aside" style="justify-self:start; margin-top:18px">{line}</p></div>
  <div class="card chapcard">{orb(kind, 300)}</div>
</div>''', cls='plain')

SEV = {'Major': 'major', 'Minor': 'minor', 'Cosmetic': 'cosmetic'}
PRODUCT = 'Source: miniOrange IGA, current product (test tenant); personal data blurred'
PROTO = 'Source: akiga prototype'

# ============================================================== cover
WAVES = ''.join(f'<path d="M {-40 + i * 26} 0 C {20 + i * 26} 120, {-60 + i * 26} 260, {10 + i * 26} 400" />' for i in range(18))
slide('Cover', f'''
<div class="hd cover-hd">
  <div><p class="lbl">UX Research · November 2026</p><h1>How should applications be onboarded and run?</h1></div>
  <p class="aside">A UX audit of the current Applications flow, competitor research, and the fixes built in the prototype.</p>
</div>
<div class="orbs">
  <div class="gcard gc1"><div><h3>Onboard</h3><p>Pick a connector, name the application</p></div></div>
  <div class="gcard gc2"><svg class="waves" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">{WAVES}</svg><div><h3>Connect</h3><p>Authorize, test, choose what to sync</p></div></div>
  <div class="gcard gc3"><div><h3>Run</h3><p>Owners, accounts, entitlements, sync</p></div></div>
</div>''', cls='plain')

# ============================================================== approach
steps = [('01', 'Heuristic audit', 'The current Applications flow, against Nielsen’s 10', '03'),
         ('02', 'Persona and tasks', 'Who onboards and runs applications', '01'),
         ('03', 'Competitor research', 'Microsoft Entra, Okta and SailPoint', '02'),
         ('04', 'Prototype', 'Where each fix is built and checked', '04')]
slide('Approach', head('Approach', 'How we solved the product’s issues') + '<div class="g4 fill">' + ''.join(
    f'<figure><div class="card stepcard"><span class="sn">{n}</span>{ART[o]}</div>{cap(t, d)}</figure>' for n, t, d, o in steps) + '</div>')

# ============================================================== chapter 01: audit
chapter('01', 'UX audit', 'Nine views of the current Applications flow, against Nielsen’s heuristics.', 'o2')

AUD = [
    ('Applications list', 'The list hides what it shows', [('Product Applications list', 'width:62%'), ('Product Applications search for Slack', 'width:38%')], [
        ('Columns cut off their values', 'Major', 'H1 · Visibility of system status', '“Pendi…”, “Microsoft Entra…”, “Custom Provisio…”', True),
        ('Actions column off screen', 'Major', 'H7 · Flexibility and efficiency', 'The table scrolls sideways; with the sidebar open, actions disappear', True),
        ('The same icon for every app', 'Minor', 'H6 · Recognition over recall', 'An orange grid on every row; no vendor logos', True),
        ('“Type” shows the connector', 'Major', 'H2 · Match with the real world', 'An app named slack reads as type Google', False),
        ('3,350 apps, ten at a time', 'Minor', 'H7 · Flexibility and efficiency', 'No count in the heading; 335 pages', False)]),
    ('Filter', 'The filter misses what needs work', [('Product Filter Applications drawer', 'width:100%')], [
        ('No status filter', 'Major', 'H7 · Flexibility and efficiency', 'Every pending or unsynced app must be found by scrolling', False),
        ('Filters and columns disagree', 'Minor', 'H4 · Consistency and standards', 'Connection Type has no column; Authorization Status has no filter', False),
        ('“Select multiple entities to filter”', 'Cosmetic', 'H2 · Match with the real world', 'System language in the subtitle', False)]),
    ('Onboarding', 'The chosen connector disappears', [('Product connector catalog', 'width:54%'), ('Product Add Application drawer', 'width:46%')], [
        ('Letter tiles beside logos', 'Minor', 'H4 · Consistency and standards', 'PB, SS and WO next to real vendor logos', True),
        ('The drawer forgets the connector', 'Major', 'H1 · Visibility of system status', 'After picking Google Workspace: “Add Application”, a generic icon', True),
        ('Three names for one task', 'Minor', 'H4 · Consistency and standards', 'Onboard New Application, Select a connector, Add Application', False),
        ('Settings explained by icons only', 'Minor', 'H10 · Help and documentation', 'Application Prefix and four switches, each behind an ⓘ', False),
        ('Saved, but not connected', 'Major', 'H5 · Error prevention', 'Save ends the flow; credentials come later, on another page', False)]),
    ('Application page', 'Status looks like a button', [('Product application page, provisioning not set up', 'width:100%'), ('Product application page, opening tab', 'width:100%')], [
        ('Status looks like a button', 'Major', 'H4 · Consistency and standards', '“Not Authorized” is styled like Basic Details beside it', True),
        ('Two names for one status', 'Minor', 'H4 · Consistency and standards', '“Pending” in the list, “Not Authorized” here', True),
        ('Sync offered before setup', 'Major', 'H5 · Error prevention', 'Manage & Sync beside Configure: two primary buttons', True),
        ('Settings as red error chips', 'Minor', 'H2 · Match with the real world', '“False” and “Disabled” read as failures', True),
        ('Cramped cards', 'Cosmetic', 'H8 · Aesthetic and minimalist design', 'Headings wrap; the button overlaps “Provisioning Setup”', True),
        ('No overview', 'Minor', 'H8 · Aesthetic and minimalist design', 'The page opens on Assigned Owners, below the fold', True)]),
    ('Basic Details', 'Key switches hide in “Basic Details”', [('Product Edit Application drawer', 'width:100%')], [
        ('Use cases behind “Basic Details”', 'Major', 'H6 · Recognition over recall', 'Provisioning, identity source and requests sit in a drawer named for the name field', True),
        ('Icons instead of words', 'Minor', 'H10 · Help and documentation', 'No switch says what it does without a hover', False),
        ('Entitlements requestable, app not', 'Minor', 'H5 · Error prevention', 'The two switches can contradict each other', False)]),
    ('Empty tabs', 'Every tab is empty in its own way', [('Product Request Configuration tab', 'width:33.3%'), ('Product Baseline Access Governance tab', 'width:33.3%'), ('Product Provisioning Events tab', 'width:33.3%')], [
        ('Three empty-state styles', 'Minor', 'H4 · Consistency and standards', 'An illustration, centred text, a plain sentence', True),
        ('“Enable requestable”, but how?', 'Major', 'H3 · User control and freedom', 'No button; the switch is in Basic Details', True),
        ('Provisioning Events points elsewhere', 'Major', 'H3 · User control and freedom', '“Enable provisioning in basic details”, with no link', True)]),
    ('Accounts and entitlements', 'Accounts without owners', [('Product Accounts tab', 'width:55%'), ('Product Entitlements tab', 'width:45%')], [
        ('“Email” column holds names', 'Minor', 'H4 · Consistency and standards', 'Name and email under an Email header', True),
        ('The owner is not shown', 'Major', 'H1 · Visibility of system status', 'No user identity, no orphan tag, no way to link', True),
        ('No add, no filter', 'Minor', 'H7 · Flexibility and efficiency', 'Search only; accounts cannot be added here', True),
        ('Shouting type labels', 'Cosmetic', 'H4 · Consistency and standards', '“PERMISSION” in capitals', False)]),
    ('Provisioning setup', 'A tick for a step not done', [('Product provisioning, Authorization step', 'width:100%'), ('Product Application Authorization Configuration drawer', 'width:100%'), ('Product provisioning, Connection Configuration step', 'width:100%')], [
        ('A tick for a step not done', 'Major', 'H1 · Visibility of system status', 'Authorization turns green with no method added', True),
        ('The only next step looks optional', 'Minor', 'H8 · Aesthetic and minimalist design', 'Add Authorization is secondary; a search over an empty list', True),
        ('No copy, mixed casing', 'Minor', 'H4 · Consistency and standards', '“Redirect Url”, “Client Id”; the URL is copied by hand', True),
        ('Nothing to test', 'Major', 'H5 · Error prevention', 'Credentials are saved without a connection test', True),
        ('Two banners and “Add Events”', 'Minor', 'H8 · Aesthetic and minimalist design', 'Stacked notes; the button does not say what it adds', False)]),
    ('Reconciliation', 'Sync Now for an app that cannot connect', [('Product Reconciliation page', 'width:100%')], [
        ('Sync Now before it can connect', 'Major', 'H5 · Error prevention', 'Offered while the app is Not Authorized', False),
        ('Two primary buttons', 'Minor', 'H4 · Consistency and standards', 'Sync Now and Refresh, both orange', True),
        ('A separate page', 'Minor', 'H3 · User control and freedom', 'Reconciliation leaves the application’s tabs', True),
        ('Numbers for a sync that never ran', 'Cosmetic', 'H8 · Aesthetic and minimalist design', '“+0 −0” and “N/A” instead of “Never synced”', False)]),
]
ISSUES = [i for _, _, _, iss in AUD for i in iss]
N = len(ISSUES)
sev = {k: sum(i[1] == k for i in ISSUES) for k in SEV}
fixed = sum(i[4] for i in ISSUES)
heur = {}
for i in ISSUES:
    code, name = i[2].split(' · ')
    heur.setdefault(code, [name, 0])[1] += 1
heur = sorted(heur.items(), key=lambda kv: (-kv[1][1], int(kv[0][1:])))
top = heur[0][1][1]
assert (N, sev['Major'], sev['Minor'], sev['Cosmetic'], fixed) == (38, 15, 19, 4, 24), (N, sev, fixed)

hb = ''.join(f'<div class="hb"><span>{c} · {n}</span><span class="tr"><i style="width:{v / top * 100}%"></i></span><b>{v}</b></div>' for c, (n, v) in heur)
slide('Audit summary', head('Audit summary', f'{N} issues. Inconsistency leads.',
                            'Across the list, onboarding, the application page, provisioning setup and reconciliation.') + f'''
<div class="sumgrid fill">
  <div class="card sumcard"><div class="huge">{N}</div>
    <div><div class="sevbar"><i class="major" style="flex:{sev['Major']}"></i><i class="minor" style="flex:{sev['Minor']}"></i><i class="cosmetic" style="flex:{sev['Cosmetic']}"></i></div>
    <div class="sevleg"><span><i class="major"></i>{sev['Major']} Major</span><span><i class="minor"></i>{sev['Minor']} Minor</span><span><i class="cosmetic"></i>{sev['Cosmetic']} Cosmetic</span></div></div></div>
  <div class="card sumcard"><p class="lbl">Issues by heuristic</p>{hb}</div>
</div>''', section='Source: Nielsen Norman Group, 10 Usability Heuristics and Severity Ratings')

# Screenshots are all landscape: one fills the card, two or three stack at a width that fits its height.
FIT = {1: 'width:100%', 2: 'width:56%', 3: 'width:37%'}
def figs_of(shots):
    return f'<div class="card figs{" stack" if len(shots) > 1 else ""}">' + ''.join(shot(a, FIT[len(shots)]) for a, _ in shots) + '</div>'
for v, (name, h, shots, issues) in enumerate(AUD, 1):
    il = ''.join(f'''<li><span class="n">{i}</span><div><div class="ih"><h3>{t}</h3><span class="sev {SEV[sv]}">{sv}</span></div>
      <p class="heur">{hn}</p><p class="fix"><span>Seen</span>{seen}</p></div></li>''' for i, (t, sv, hn, seen, _) in enumerate(issues, 1))
    slide(f'Audit: {name}', head(f'UX audit · {v}. {name}', h) + f'<div class="audit fill">{figs_of(shots)}<ol class="issues">{il}</ol></div>',
          section=PRODUCT)

# ============================================================== chapter 02: research
chapter('02', 'Research', 'Who runs applications, and how the market onboards them.', 'o1')

pstats = [('120', 'connected apps'), ('9', 'apps onboarded a quarter'), ('40', 'app owners'), ('2', 'syncs a day per app')]
goals = ['Onboard a new app in one sitting, connected and tested', 'Know which apps are not connected or not syncing', 'Every app has an owner', 'Turn on access requests without hunting for a switch']
frustr = ['Setup is split across a drawer, a page and a stepper', 'An app looks done but is still Not Authorized', 'Accounts show no owner, so orphans stay hidden']
AVATAR = ('<span class="avatar"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="47" r="21" fill="#fff" fill-opacity=".92" />'
          '<path d="M18 120c3-27 20-41 42-41s39 14 42 41z" fill="#fff" fill-opacity=".92" /></svg></span>')
def plist(cls, items):
    return '<ul class="plist">' + ''.join(f'<li><i class="mk {cls}"></i>{t}</li>' for t in items) + '</ul>'
slide('Persona', head('Persona', 'John, now onboarding apps') + f'''
<div class="persona2 fill">
  <div class="card who">{AVATAR}<h3>John Doe</h3><p>Senior IAM Engineer · 8 years in identity</p>
    <div class="pstats">{"".join(f'<div><b>{v}</b><span>{l}</span></div>' for v, l in pstats)}</div></div>
  <div class="card pcol"><p class="lbl">Goals</p>{plist("goal", goals)}</div>
  <div class="card pcol"><p class="lbl">Frustrations</p>{plist("pain", frustr)}</div>
</div>''')

VENDORS = [
    ('01', 'Microsoft Entra', 'Enterprise applications', 'Starts from the Entra app gallery',
     [('Overview', '“Getting Started” steps on the app’s own page'), ('Provisioning', 'Admin credentials, then Test Connection'), ('Logs', 'Provisioning logs per app')],
     'Before saving', 'Provisioning on or off, with its last cycle', 'Provisioning logs'),
    ('02', 'Okta', 'Applications', 'Starts from the Okta Integration Network catalog',
     [('General', 'Name and settings'), ('Provisioning', 'Enable API integration, then Test API Credentials'), ('Import', 'Pull accounts in and match them to people')],
     'Before saving', 'Integration enabled per app', 'Import tab'),
    ('03', 'SailPoint', 'Sources', 'Starts from a connector list',
     [('Configuration', 'Connection settings in one place'), ('Test Connection', 'Run before any aggregation'), ('Aggregation', 'Accounts and entitlements pulled in')],
     'Before aggregating', 'Source health on the source', 'Aggregation history'),
]
vc = ''
for n, name, where, starts, splits, tests, status, hist in VENDORS:
    sp = ''.join(f'<li><b>{g}</b><span>{d}</span></li>' for g, d in splits)
    vc += (f'<div class="card axis"><span class="n">{n}</span><h3>{name}</h3><p class="q">{where} · {starts}</p>'
           f'<p class="sub">Setup</p><ul class="splits">{sp}</ul>'
           f'<dl><dt>Tests</dt><dd>{tests}</dd><dt>Status</dt><dd>{status}</dd><dt>History</dt><dd>{hist}</dd></dl></div>')
slide('Competitors', head('Competitors', 'Every vendor tests before it saves',
                          'Each keeps setup on the application’s own page and checks the credentials before anything syncs.')
      + f'<div class="g3 fill">{vc}</div>', section='Sources: Microsoft Learn, Okta Help Center, SailPoint documentation')

YES, NO, PART = '<span class="mk2 ok">✓</span>', '<span class="mk2 bad">✕</span>', '<span class="mk2 part">◐</span>'
rows = [('Microsoft Entra', YES + 'Gallery', YES + 'Test Connection', YES + 'Getting Started steps', YES + 'One status per app', YES + 'Provisioning logs'),
        ('Okta', YES + 'Integration catalog', YES + 'Test API Credentials', PART + 'Tabs, no checklist', YES + 'Integration on or off', YES + 'Import tab'),
        ('SailPoint', YES + 'Connector list', YES + 'Test Connection', YES + 'Configuration steps', YES + 'Source health', YES + 'Aggregation history')]
tr = ''.join(f'<tr><td><b>{r[0]}</b></td>' + ''.join(f'<td>{c}</td>' for c in r[1:]) + '</tr>' for r in rows)
tr += (f'<tr><td><b>miniOrange today</b></td><td>{PART}Letter tiles for some</td><td>{NO}None</td><td>{PART}A stepper on another page</td>'
       f'<td>{NO}Pending and Not Authorized</td><td>{PART}A separate page</td></tr>')
tr += (f'<tr class="us"><td><b>Our prototype</b></td><td>{YES}A logo for every connector</td><td>{YES}Test Connection</td><td>{YES}Configure tab with counts</td>'
       f'<td>{YES}Not Authorized, everywhere</td><td>{YES}Reconciliation tab</td></tr>')
slide('Comparison', head('Comparison', 'The prototype closes the gaps')
      + f'<div class="card panel fill"><table class="tbl walk"><tr><th style="width:16%">Vendor</th><th>Catalog</th><th>Connection test</th><th>Setup on the app page</th><th>Status</th><th>Sync history</th></tr>{tr}</table></div>',
      section='Sources: Microsoft Learn, Okta Help Center, SailPoint documentation; miniOrange IGA test tenant; akiga prototype')

# ============================================================== chapter 03: solution
chapter('03', 'Solution', 'Built in the prototype: the fixes, screen by screen.', 'o3')

SOL = [
    ('List', 'Every app recognizable at a glance', [('Prototype Applications list', 'width:100%')], [
        ('A logo on every row', 'Fixes 1.3', 'The vendor’s logo, the connector beneath the name'),
        ('Values in full', 'Fixes 1.1', 'Fewer, wider columns: status and owner never truncate'),
        ('Actions always in view', 'Fixes 1.2', 'No sideways scroll; the menu sits in the last column')]),
    ('Onboarding', 'The chosen connector stays with you', [('Prototype connector catalog', 'width:52%'), ('Prototype Onboard Google Workspace drawer', 'width:48%')], [
        ('A logo for every connector', 'Fixes 3.1', 'No letter tiles in the catalog'),
        ('The drawer names the app', 'Fixes 3.2', '“Onboard Google Workspace”, with its logo and a suggested name'),
        ('Use cases, not switches', 'Fixes 5.1', 'Provisioning, identity source and requests grouped as use cases')]),
    ('Application page', 'Overview first; status reads as status', [('Prototype application Overview', 'width:100%'), ('Prototype Overview, provisioning off', 'width:100%')], [
        ('A status chip by the name', 'Fixes 4.1, 4.2', '“Not Authorized” in the list and on the page'),
        ('Overview as the first tab', 'Fixes 4.5, 4.6', 'Details, governance, reconciliation and resources in balanced cards'),
        ('Use cases as plain chips', 'Fixes 4.4', 'No red “False”; edited in place'),
        ('Tabs only when they apply', 'Fixes 4.3, 6.3', 'Configure and Reconciliation appear once provisioning is on'),
        ('Needs Attention with the fix', 'Fixes 6.2', 'No approval policy? Assign Policy, right there')]),
    ('Configure and sync', 'Setup and sync live on the application', [('Prototype Configure tab', 'width:100%'), ('Prototype Reconciliation tab', 'width:100%')], [
        ('Counts, not ticks', 'Fixes 8.1', 'Authorization and connections show how many exist'),
        ('One clear next step', 'Fixes 8.2', 'Add Authorization is the primary action'),
        ('Copy and test', 'Fixes 8.3, 8.4', 'Copyable redirect URL; Test Connection before saving'),
        ('Reconciliation as a tab', 'Fixes 9.2, 9.3', 'One primary Sync Now; schedule beside it')]),
    ('Resources', 'One empty state; accounts with owners', [('Prototype Application Resources, empty', 'width:100%')], [
        ('One empty state', 'Fixes 6.1', 'Icon, reason and the action, the same on every tab'),
        ('Accounts with owners', 'Fixes 7.1, 7.2', 'An Account column, the user identity, an Orphan tag and Link'),
        ('Add here', 'Fixes 7.3', 'Add New Account from the application')]),
]
cited = sorted({c for _, _, _, fx in SOL for _, ref, _ in fx for c in ref.replace('Fixes ', '').split(', ')})
expect = sorted(f'{v}.{i}' for v, (_, _, _, iss) in enumerate(AUD, 1) for i, x in enumerate(iss, 1) if x[4])
assert cited == expect, (set(cited) ^ set(expect))
for name, h, shots, fixes in SOL:
    il = ''.join(f'''<li><span class="n">{i}</span><div><div class="ih"><h3>{t}</h3><span class="sev fixed">{ref}</span></div>
      <p class="fix" style="margin-top:4px">{d}</p></div></li>''' for i, (t, ref, d) in enumerate(fixes, 1))
    slide(f'Solution: {name}', head(f'Solution · {name}', h) + f'<div class="audit fill">{figs_of(shots)}<ol class="issues">{il}</ol></div>',
          section=PROTO)

built = []
for v, (name, _, _, iss) in enumerate(AUD, 1):
    k = sum(x[4] for x in iss)
    if k:
        built.append((name, k, len(iss)))
WHAT = {'Applications list': 'Logos, values in full, actions in view', 'Onboarding': 'A logo per connector; the drawer names the app',
        'Application page': 'Overview first, status chip, tabs that apply', 'Basic Details': 'Use cases shown and edited in place',
        'Empty tabs': 'One empty state, with the action', 'Accounts and entitlements': 'Owners, Orphan tag, Link and Add',
        'Provisioning setup': 'Counts, a primary next step, copy and test', 'Reconciliation': 'A tab with one primary action'}
slide('Built in the prototype', head('Solution · Prototype', f'{fixed} of {N} already fixed') + '<div class="built fill">' + ''.join(
    f'<div class="card"><b>{n}</b><span>{WHAT[n]}</span><i class="pill">{k} of {t} fixed</i></div>' for n, k, t in built) + '</div>')

stats = [(str(N), '', 'usability issues across nine views of the Applications flow'),
         (str(sev['Major']), '', 'are Major: they block a task or mislead the admin'),
         (str(fixed), f'of {N}', 'already fixed in the prototype')]
slide('The answer', head('Summary', 'Setup is where it breaks.<br />The prototype fixes most of it.') + '<div class="g3 fill">' + ''.join(
    f'<div class="card stat"><b>{n}<small>{s}</small></b><span>{t}</span></div>' for n, s, t in stats) + '</div>')

open_major = [f'{v}.{i}' for v, (_, _, _, iss) in enumerate(AUD, 1) for i, x in enumerate(iss, 1) if x[1] == 'Major' and not x[4]]
assert open_major == ['1.4', '2.1', '3.5', '9.1'], open_major
nxt = [('Finish setup in one flow', 'Onboarding ends with a tested connection, so no app starts Not Authorized and no sync runs before it can. Fixes 3.5, 9.1.'),
       ('Make status findable', 'Filter by authorization and sync status, and label the connector as a connector. Fixes 1.4, 2.1.')]
slide('Next steps', head('Next steps', f'The {len(open_major)} Major issues still open') + '<div class="g2 fill">' + ''.join(
    f'<figure><div class="card nextcard"><span class="sn">0{i}</span>{ART["n" + str(i)]}</div>{cap(t, d)}</figure>' for i, (t, d) in enumerate(nxt, 1)) + '</div>')

SOURCES = [
    ('Primary research', [
        ('miniOrange IGA, current product', 'Test tenant walkthrough: Applications list, onboarding, application page, provisioning, reconciliation', 'test.miniorange.in'),
        ('akiga prototype', 'Where the fixes are built: list, onboarding, application page, Configure, Reconciliation', ''),
    ]),
    ('Vendor documentation', [
        ('Microsoft Learn', 'Enterprise applications; configure automatic user provisioning', 'learn.microsoft.com/en-us/entra/identity/app-provisioning/configure-automatic-user-provisioning-portal'),
        ('Okta Help Center', 'Add existing app integrations; provisioning for app integrations', 'help.okta.com'),
        ('SailPoint', 'Identity Security Cloud: sources and connectors', 'documentation.sailpoint.com'),
    ]),
    ('Methods', [
        ('Nielsen Norman Group', '10 Usability Heuristics for User Interface Design', 'nngroup.com/articles/ten-usability-heuristics'),
        ('Nielsen Norman Group', 'Severity Ratings for Usability Problems', 'nngroup.com/articles/how-to-rate-the-severity-of-usability-problems'),
    ]),
]
def src_item(name, what, url):
    link = f'<a href="https://{url}" target="_blank" rel="noopener">{url}</a>' if '/' in url else (f'<span class="dom">{url}</span>' if url else '')
    return f'<li><b>{name}</b><span>{what}</span>{link}</li>'
slide('Sources', head('Sources', 'Where this comes from') + '<div class="g3 fill srcs">' + ''.join(
    f'<div class="card src"><p class="lbl">{grp}</p><ul>{"".join(src_item(*it) for it in items)}</ul></div>' for grp, items in SOURCES) + '</div>')

# ============================================================== order: evidence before judgement
ORDER = (['Cover', 'Approach', 'Chapter 01', 'Audit summary'] + [f'Audit: {a[0]}' for a in AUD]
         + ['Chapter 02', 'Persona', 'Competitors', 'Comparison', 'Chapter 03'] + [f'Solution: {s[0]}' for s in SOL]
         + ['Built in the prototype', 'The answer', 'Next steps', 'Sources'])
by = {t[0]: t for t in slides}
assert sorted(by) == sorted(ORDER), set(by) ^ set(ORDER)
slides = [by[t] for t in ORDER]

CSS = open(os.path.join(HERE, 'deck.css'), encoding='utf-8').read() + '''
.sev.fixed { background: var(--green-t); color: var(--green); white-space: nowrap; }
.mk2.bad { background: var(--red-t); color: var(--red); }
'''
JS = open(os.path.join(HERE, 'deck.js'), encoding='utf-8').read()
html_slides = ''
for i, (t, body, section, cls) in enumerate(slides, 1):
    foot = f'<div class="foot"><span>{section}</span><span>{i:02d}</span></div>'
    html_slides += f'<section class="slide {cls}" data-title="{t}">{body}{foot}</section>\n'
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Applications Flow — UX Research</title>
<link rel="preconnect" href="https://fonts.googleapis.com" /><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
<style>{CSS}</style></head><body>
<div class="progress" id="progress"></div>
<div class="stage"><div class="deck" id="deck">
{html_slides}</div></div>
<div class="chrome"><button id="prev" aria-label="Previous slide">←</button><span id="count">1 / {len(slides)}</span><button id="next" aria-label="Next slide">→</button></div>
<script>{JS}</script></body></html>'''
open(OUT, 'w', encoding='utf-8').write(html)
print(len(slides), 'slides')
