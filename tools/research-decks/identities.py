
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from iso_art import ART
OUT = os.path.join(HERE, '..', '..', 'apps', 'design-system', 'public', 'research', 'identities-navigation.html')
IMG = json.load(open(os.path.join(HERE, 'images', 'identities.json')))

# ============================================================== helpers
def shot(alt, style=''):
    d = IMG[alt]
    pins = ''.join(f'<span class="pin" style="{st}">{n}</span>' for st, n in d['pins'])
    return f'<div class="shot" style="{style}"><img src="{d["src"]}" alt="{alt}" />{pins}</div>'

def side(items, cls=''):
    out = ''
    for item in items:
        lvl, label, st = (tuple(item) + ('',))[:3]
        if lvl == 'chips':
            out += '<div class="chips">' + ''.join(f'<span>{c}</span>' for c in label) + '</div>'
        else:
            out += f'<div class="it l{lvl} {st}">{label}</div>'
    return f'<div class="side {cls}">{out}</div>'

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

SEV = {'Major': 'major', 'Minor': 'minor', 'Cosmetic': 'cosmetic'}


# Thin flowing lines over the middle card, as on the reference.
WAVES = ''.join(
    f'<path d="M {-40 + i * 26} 0 C {20 + i * 26} 120, {-60 + i * 26} 260, {10 + i * 26} 400" />' for i in range(18))
# ============================================================== cover
slide('Cover', f'''
<div class="hd cover-hd">
  <div><p class="lbl">UX Research · October 2026</p><h1>How should we organize Identities?</h1></div>
  <p class="aside">Competitor research, a task walkthrough and a UX audit of the current product.</p>
</div>
<div class="orbs">
  <div class="gcard gc1"><div><h3>Employees</h3><p>Comes from HR</p></div></div>
  <div class="gcard gc2"><svg class="waves" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">{WAVES}</svg><div><h3>External Identities</h3><p>From an external organization</p></div></div>
  <div class="gcard gc3"><div><h3>Non-Human Identities</h3><p>Service accounts, API keys, AI agents</p></div></div>
</div>'''.replace('{WAVES}', WAVES), cls='plain')

# ============================================================== the answer
stats = [('9', 'of 10', 'everyday and review tasks with one clear place in option C, the prototype’s structure'),
         ('3', '', 'small refinements to the sidebar, nothing moves'),
         ('35', '', 'usability issues found; 21 already fixed in the prototype')]
slide('The answer', head('Summary', 'Keep the prototype’s structure.<br />Fix the product’s screens.') + '<div class="g3 fill">' + ''.join(
    f'<div class="card stat"><b>{n}<small>{s}</small></b><span>{t}</span></div>' for n, s, t in stats) + '</div>')

# ============================================================== approach
steps = [('01', 'Heuristic audit', 'Nine live screens, scored on 10 heuristics', '03'),
         ('02', 'Persona and tasks', 'Who uses Identities, and for what', '01'),
         ('03', 'Competitor research', 'Entra, SailPoint, Saviynt and Okta', '02'),
         ('04', 'Task walkthrough', 'Three options, 14 tasks, clicks counted', '04')]
slide('Approach', head('Approach', 'How we solved the product’s issues') + '<div class="g4 fill">' + ''.join(
    f'<figure><div class="card stepcard"><span class="sn">{n}</span>{ART[o]}</div>{cap(t, d)}</figure>' for n, t, d, o in steps) + '</div>')

# ============================================================== chapters
def chapter(num, word, line, kind):
    slide(f'Chapter {num}', f'''
<div class="chap">
  <div><p class="lbl">Chapter {num}</p><h1>{word}</h1><p class="aside" style="justify-self:start; margin-top:18px">{line}</p></div>
  <div class="card chapcard">{orb(kind, 300)}</div>
</div>''', cls='plain')

chapter('02', 'Research', 'Who uses Identities, and how the market organizes it.', 'o1')

# ============================================================== persona
pstats = [('6,000', 'employees'), ('800', 'contractors'), ('120', 'connected apps'), ('2,420', 'non-human identities')]
goals = ['Know who to call when an identity goes wrong', 'See every identity at once: counts, risks, who manages whom', 'Every identity has an accountable owner or manager', 'No access outlives its need']
frustr = ['No single view: he adds up three lists by hand', 'Opening an app account leaves the identity he was on', 'The workforce list shows little beyond name and status']
AVATAR = ('<span class="avatar"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="47" r="21" fill="#fff" fill-opacity=".92" />'
          '<path d="M18 120c3-27 20-41 42-41s39 14 42 41z" fill="#fff" fill-opacity=".92" /></svg></span>')
def plist(cls, items):
    return '<ul class="plist">' + ''.join(f'<li><i class="mk {cls}"></i>{t}</li>' for t in items) + '</ul>'
slide('Persona', head('Persona', 'Meet John, the IAM engineer who lives in this navigation') + f'''
<div class="persona2 fill">
  <div class="card who">{AVATAR}<h3>John Doe</h3><p>Senior IAM Engineer · 8 years in identity</p>
    <div class="pstats">{"".join(f'<div><b>{v}</b><span>{l}</span></div>' for v, l in pstats)}</div></div>
  <div class="card pcol"><p class="lbl">Goals</p>{plist("goal", goals)}</div>
  <div class="card pcol"><p class="lbl">Frustrations</p>{plist("pain", frustr)}</div>
</div>''')

# ============================================================== competitors
comp = [('Microsoft Entra', 'Users, External Identities and Agents', 'Microsoft Entra Manage menu', 'contain'),
        ('SailPoint', 'Human and Machine Identities', 'SailPoint Machine Identities', 'cover'),
        ('Saviynt', 'All, Workforce, External, Non-Human', 'Saviynt Identities tabs', 'cover'),
        ('Okta', 'One people list; a user type on each person', 'Okta Add Person user type', 'contain')]
slide('Competitors', head('Competitors', 'No two vendors group alike',
                          'Okta keeps one people list with user types. No vendor treats orphans as an identity type.')
      + '<div class="g4 fill">' + ''.join(
          f'<figure><div class="card frame"><img src="{IMG[a]["src"]}" alt="{a}" style="object-fit:{fit}" /></div>{cap(n, c)}</figure>' for n, c, a, fit in comp) + '</div>',
      section='Sources: vendor documentation; team screenshots; Okta Admin Console via AppsFlyer’s Okta SSO guide')

# ============================================================== comparison
rows = [('Microsoft Entra', 'Users · External Identities', 'App registrations', 'Own item', 'Account state'),
        ('SailPoint', 'Human · Non-employee module', 'Machine Identities', 'Under Machine', 'Uncorrelated accounts'),
        ('Saviynt', 'All · Workforce · External', 'Non-Human tab', 'Agents tab', 'Risk analytics'),
        ('Okta', 'One list, user types', 'Separate product', 'Under non-human', 'Not a people type')]
tr = ''.join(f'<tr><td><b>{r[0]}</b></td>' + ''.join(f'<td>{c}</td>' for c in r[1:]) + '</tr>' for r in rows)
tr += '<tr class="us"><td><b>Our prototype</b></td><td>Workforce · External Identities</td><td>Non-Human Identities</td><td>Inside Non-Human</td><td>Beside App Accounts</td></tr>'
slide('Comparison', head('Comparison', 'Same pattern everywhere.')
      + f'<div class="card panel fill"><table class="tbl"><tr><th style="width:18%">Vendor</th><th>People</th><th>Non-human</th><th>AI agents</th><th>Orphans</th></tr>{tr}</table></div>',
      section='Sources: Microsoft Entra, SailPoint, Saviynt (team screenshots); Okta documentation')

# ============================================================== groupings: where the three options come from
AXES = [
    ('01', 'By what the identity is', 'Is it a person or a machine?',
     [('Human', 'Employees, contractors, guests'), ('Non-Human', 'Service accounts, API keys, AI agents')],
     'SailPoint, Okta', 'Never changes over the identity’s life', 'Mixes HR-managed employees with sponsor-managed guests'),
    ('02', 'By which side of the company', 'Does it belong to us or to someone outside?',
     [('Internal', 'Employees, internal service accounts'), ('External', 'Contractors, partners, guests, vendor apps')],
     'Microsoft Entra', 'Follows the trust boundary that access risk follows', 'Mixes people and machines in both groups'),
    ('03', 'By who governs it', 'Who answers for its access?',
     [('Workforce', 'Has an HR record; the manager reviews'), ('External', 'No HR record; a sponsor reviews'), ('Non-Human', 'A technical owner reviews')],
     'Saviynt', 'Each group has one owner and one lifecycle trigger', 'Needs a rule for vendor non-human identities'),
]
ax = ''
for n, title, q, splits, seen, holds, breaks in AXES:
    sp = ''.join(f'<li><b>{g}</b><span>{d}</span></li>' for g, d in splits)
    ax += (f'<div class="card axis"><span class="n">{n}</span><h3>{title}</h3><p class="q">{q}</p>'
           f'<p class="sub">Splits into</p><ul class="splits">{sp}</ul>'
           f'<dl><dt>Seen in</dt><dd>{seen}</dd><dt>Holds</dt><dd>{holds}</dd><dt>Breaks</dt><dd>{breaks}</dd></dl></div>')
slide('Groupings', head('Research · Groupings', 'Three questions behind every vendor’s grouping',
                        'Each vendor splits identities at the top by one attribute. Reduced to the question each one answers, the market has three.')
      + f'<div class="g3 fill">{ax}</div>',
      section='Sources: Microsoft Entra, SailPoint, Saviynt (team screenshots); Okta documentation')

# ============================================================== chapter 02 + audit
chapter('01', 'UX audit', 'Nine views of the current product, against Nielsen’s heuristics.', 'o2')

heur = [('H4', 'Consistency and standards', 8), ('H5', 'Error prevention', 6), ('H8', 'Aesthetic and minimalist design', 6),
        ('H1', 'Visibility of system status', 4), ('H7', 'Flexibility and efficiency', 4), ('H6', 'Recognition over recall', 3),
        ('H3', 'User control and freedom', 2), ('H2', 'Match with the real world', 1), ('H10', 'Help and documentation', 1)]
hb = ''.join(f'<div class="hb"><span>{c} · {n}</span><span class="tr"><i style="width:{v / 8 * 100}%"></i></span><b>{v}</b></div>' for c, n, v in heur)
slide('Audit summary', head('Audit summary', '35 issues. Inconsistency and bad data lead.',
                            'Across user identities, external identities, app accounts and orphan accounts.') + f'''
<div class="sumgrid fill">
  <div class="card sumcard"><div class="huge">35</div>
    <div><div class="sevbar"><i class="major" style="flex:12"></i><i class="minor" style="flex:16"></i><i class="cosmetic" style="flex:7"></i></div>
    <div class="sevleg"><span><i class="major"></i>12 Major</span><span><i class="minor"></i>16 Minor</span><span><i class="cosmetic"></i>7 Cosmetic</span></div></div></div>
  <div class="card sumcard"><p class="lbl">Issues by heuristic</p>{hb}</div>
</div>''', section='Source: Nielsen Norman Group, 10 Usability Heuristics and Severity Ratings')

AUD = [
    ('Workforce list', 'The list says who, not what', [('The current User Identity list in the product', 'width:60%'), ('Product user identity page, account rows', 'width:51%')], [
        ('No single view of all identities', 'Major', 'H6 · Recognition over recall', 'An All Identities dashboard'),
        ('Weak information scent', 'Major', 'H6 · Recognition over recall', 'Type, manager and last modified as columns'),
        ('Search, but no filter', 'Major', 'H7 · Flexibility and efficiency', 'Filters for department, type, manager, status'),
        ('Opening an account leaves the identity', 'Minor', 'H3 · User control and freedom', 'The account opens in a side panel; the identity stays')]),
    ('Identity page', 'The identity page buries what matters', [('The current user identity page', 'width:100%')], [
        ('Email as the heading', 'Minor', 'H4 · Consistency and standards', 'Name first, email beneath'),
        ('Flat visual hierarchy', 'Major', 'H5 · Error prevention', 'One Edit button; Disable in the menu, confirmed'),
        ('Tabs pushed below the fold', 'Minor', 'H8 · Aesthetic and minimalist design', 'Overview becomes the first tab'),
        ('Unclear manager affordance', 'Minor', 'H4 · Consistency and standards', 'Assign or change the manager in place, list and page'),
        ('Noise in empty values', 'Cosmetic', 'H8 · Aesthetic and minimalist design', 'A quiet “Not set”; dates with time')]),
    ('Peer analysis', 'The right idea, hidden in a drawer', [('Peer Group Analysis drawer over a user identity', 'width:100%')], [
        ('Hidden in a drawer', 'Minor', 'H7 · Flexibility and efficiency', 'A Peer Analysis tab'),
        ('Truncated explanations', 'Minor', 'H1 · Visibility of system status', '“1 of 13 · 8%” with a bar, meaning in full'),
        ('Groups split by spelling', 'Major', 'H5 · Error prevention', 'Pick from values in use; case-insensitive'),
        ('No overview of outliers', 'Minor', 'H1 · Visibility of system status', 'Four classes with counts, as filters')]),
    ('Adding identities', 'Free text in, split data out', [('The Add New User Identity form', 'width:42%'), ('The Import User Identities via CSV modal', 'width:58%')], [
        ('One long list of fields', 'Minor', 'H8 · Aesthetic and minimalist design', 'Related fields paired in rows; settings in their own cards'),
        ('System language', 'Major', 'H2 · Match with the real world', 'Role keeps End User and adds Reviewer or Admin'),
        ('Free text forks data', 'Major', 'H5 · Error prevention', 'Suggest values in use, keep their spelling'),
        ('Hidden import types, no review', 'Major', 'H5 · Error prevention', 'Choose by cards, upload, review every row'),
        ('Always-on note', 'Cosmetic', 'H8 · Aesthetic and minimalist design', 'Shown only when it changes the address')]),
    ('Accounts and orphans', 'Ownership is the point, and it is invisible', [('App Accounts list', 'width:72%'), ('Edit Account drawer', 'width:28%')], [
        ('Ownership is invisible', 'Major', 'H1 · Visibility of system status', 'Orphan tag, Link in place, potential matches by confidence'),
        ('Required fields that do not apply', 'Minor', 'H5 · Error prevention', 'Required checks run per form'),
        ('Two ways to sync', 'Cosmetic', 'H4 · Consistency and standards', 'One selection, one Sync, last sync per app')]),
    ('Identity details', 'Actions that say too little', [('Product user identity page with assigned accounts', 'width:100%')], [
        ('One page, three names', 'Minor', 'H4 · Consistency and standards', 'User Identities in the nav, title and breadcrumb'),
        ('One-item menus', 'Cosmetic', 'H8 · Aesthetic and minimalist design', 'Edit as an icon; Import as its own button'),
        ('“Delete” without an object', 'Major', 'H5 · Error prevention', 'Remove from This Identity, with a confirmation'),
        ('Unlabeled filter', 'Minor', 'H6 · Recognition over recall', 'A labeled Application filter')]),
    ('External identities', 'An empty page with no way forward', [('Product External Identities empty state', 'width:100%')], [
        ('A dead-end empty state', 'Major', 'H10 · Help and documentation', 'Say where externals come from; add one here'),
        ('Unlabeled export of nothing', 'Cosmetic', 'H4 · Consistency and standards', 'A labeled Export, hidden when the list is empty')]),
    ('App accounts', 'Accounts lead nowhere', [('Product App Accounts filter', 'width:100%')], [
        ('“Email” column holds usernames', 'Minor', 'H4 · Consistency and standards', 'An Account column: name, then email'),
        ('Rows open nothing', 'Minor', 'H7 · Flexibility and efficiency', 'Each account opens its owner and entitlements'),
        ('3,345 apps, ten at a time', 'Minor', 'H7 · Flexibility and efficiency', 'Search with the chosen apps as chips'),
        ('Every table behaves differently', 'Minor', 'H4 · Consistency and standards', 'One pattern for sort, filter and page size')]),
    ('Orphan accounts', 'The orphan list is not only orphans', [('Product Orphan Accounts list', 'width:100%')], [
        ('Opens on every status', 'Major', 'H1 · Visibility of system status', 'Open on Orphan (520); the tiles switch views'),
        ('“Ignored”, but no Ignore action', 'Minor', 'H3 · User control and freedom', 'Ignore with a reason, and undo'),
        ('Account line repeats itself', 'Cosmetic', 'H8 · Aesthetic and minimalist design', 'One line when name and email match'),
        ('No page heading', 'Cosmetic', 'H4 · Consistency and standards', 'Title and description like every list')]),
]
for name, h, shots, issues in AUD:
    figs = ''.join(shot(a, st) for a, st in shots)
    il = ''.join(f'''<li><span class="n">{i}</span><div><div class="ih"><h3>{t}</h3><span class="sev {SEV[sv]}">{sv}</span></div>
      <p class="heur">{hn}</p><p class="fix"><span>Fix</span>{fx}</p></div></li>''' for i, (t, sv, hn, fx) in enumerate(issues, 1))
    slide(f'Audit: {name}', head(f'UX audit · {name}', h) + f'<div class="audit fill"><div class="card figs{" stack" if name == "Workforce list" else ""}">{figs}</div><ol class="issues">{il}</ol></div>',
          section='Source: miniOrange IGA, current product')

# ============================================================== chapter 03 + decision
chapter('03', 'Decision', 'Three ways to organize identities, walked through 14 of John’s tasks.', 'o4')

# --- 1. where the options come from
patterns = [
    ('A', 'By what the identity is', 'Human / Non-Human', 'SailPoint'),
    ('B', 'By which side of the company', 'Internal / External', 'Microsoft Entra'),
    ('C', 'By who governs it', 'Workforce / External / Non-Human', 'Saviynt'),
]
pc = ''.join(f'<div class="card pat"><span class="ol">{l}</span><div><p class="muted">{how}</p><h3>{split}</h3></div><span class="pill">{v}</span></div>'
             for l, how, split, v in patterns)
slide('Three patterns', head('Decision · Options', 'The market splits identities three ways, so we tested three options',
                             'App Accounts and Orphan Accounts stay separate in every option: an orphan is linked to no identity, so it cannot be sorted into any group.')
      + f'<div class="g3 fill">{pc}</div>',
      section='Sources: vendor navigation (team screenshots); miniOrange IGA, current product')

# --- 2. the three options, as flows. Each group is a card (one click opens it); types such as
# contractor or AI agent are tabs inside a list (the first open by default, no All tab), never cards.
FLOWS = [
    ('A · Human / Non-Human', [('Human', ['Internal', 'External']), ('Non-Human', ['Internal', 'External'])], '4 lists, 2 clicks deep'),
    ('B · Internal / External', [('Internal', ['Human', 'Non-Human']), ('External', ['Human', 'Non-Human'])], '4 lists, 2 clicks deep'),
    ('C · Workforce / External / Non-Human', [('Workforce', []), ('External', ['Human', 'Non-Human']), ('Non-Human', [])], '4 lists, 1 or 2 clicks deep'),
]
FW, GUT, GAP = 1152, 64, 16
RW = (FW - GUT - 2 * GAP) / 3
ROWS = {'start': 70, 'c1': 160, 'c2': 250, 'flt': 340}
NH = 32

def node(cx, cy, w, label, kind):
    x, y = cx - w / 2, cy - NH / 2
    if kind == 'root':
        return (f'<rect x="{x:.1f}" y="{y}" width="{w}" height="{NH}" rx="8" fill="#0a0a0a"/>'
                f'<text x="{cx:.1f}" y="{cy + 4.5}" text-anchor="middle" class="fn root">{label}</text>')
    return (f'<rect x="{x:.1f}" y="{y}" width="{w:.1f}" height="{NH}" rx="8" fill="#fff" stroke="#d9d9d6"/>'
            f'<text x="{cx:.1f}" y="{cy + 4.5}" text-anchor="middle" class="fn {kind}">{label}</text>')

def edge(x1, y1, x2, y2, dash=False):
    m = (y1 + y2) / 2
    return (f'<path d="M{x1:.1f} {y1} C{x1:.1f} {m} {x2:.1f} {m} {x2:.1f} {y2}" fill="none" stroke="#c4c4c0" stroke-width="1.5"'
            + (' stroke-dasharray="3 4"' if dash else '') + '/>')

svg = ''
for i, (lbl, groups, foot) in enumerate(FLOWS):
    x0 = GUT + i * (RW + GAP)
    svg += f'<rect x="{x0:.1f}" y="0" width="{RW:.1f}" height="420" rx="16" fill="#f5f5f4"/>'
    svg += f'<text x="{x0 + 20:.1f}" y="30" class="ft">{lbl}</text>'
    rc = x0 + RW / 2
    top = lambda y: y - NH / 2
    bot = lambda y: y + NH / 2
    leaves, nodes = [], ''
    n = len(groups)
    for j, (g, kids) in enumerate(groups):
        gx = x0 + RW * (j + .5) / n
        svg += edge(rc, bot(ROWS['start']), gx, top(ROWS['c1']))
        if kids:
            for k, kid in enumerate(kids):
                step = max(RW / n / len(kids), 88)
                kx = gx + (k - (len(kids) - 1) / 2) * step
                svg += edge(gx, bot(ROWS['c1']), kx, top(ROWS['c2']))
                leaves.append((kx, ROWS['c2']))
                nodes += node(kx, ROWS['c2'], 78, kid, 'l2')
        else:
            leaves.append((gx, ROWS['c1']))
        nodes += node(gx, ROWS['c1'], min(RW / n - 14, 132), g, 'l1')
    for lx, ly in leaves:
        svg += edge(lx, bot(ly), lx, top(ROWS['flt']), dash=True)
    svg += nodes + node(rc, ROWS['start'], 112, 'Identities', 'root')
    svg += (f'<rect x="{x0 + 14:.1f}" y="{top(ROWS["flt"])}" width="{RW - 28:.1f}" height="{NH}" rx="8" fill="#f5f5f4" stroke="#b9b9b5" stroke-dasharray="4 4"/>'
            f'<text x="{rc:.1f}" y="{ROWS["flt"] + 4.5}" text-anchor="middle" class="fn flt">Type tabs inside each list</text>')
    svg += f'<text x="{x0 + 20:.1f}" y="398" class="ff">{foot}</text>'
for key, txt in (('start', 'Start'), ('c1', 'Click 1'), ('c2', 'Click 2'), ('flt', 'Tabs')):
    svg += f'<text x="0" y="{ROWS[key] + 4}" class="fg">{txt}</text>'
slide('Options', head('Decision · Options', 'Three options, one difference: how identities are grouped',
                      'Each group is a card: one click opens it. Types such as contractor or AI agent are tabs inside a list. App Accounts and Orphan Accounts sit beside Identities in all three.')
      + f'<div class="fill flowwrap"><svg class="flow" viewBox="0 0 {FW} 420" role="img" aria-label="The three options as navigation flows">{svg}</svg></div>')

# --- 3. John's tasks, walked through each option (16 tasks over three slides, then clicks)
OK, PART = 'ok', 'part'
MK = {OK: '<span class="mk2 ok" aria-label="One clear place">✓</span>', PART: '<span class="mk2 part" aria-label="Two places to check">◐</span>'}
LEGEND = '<span class="mk2 ok">✓</span> one clear place &nbsp; <span class="mk2 part">◐</span> two places, or a rule to learn'
OPT_TH = '<th>A · Human / Non-Human</th><th>B · Internal / External</th><th class="cc">C · Workforce / External / Non-Human</th>'
CC = ' class="cc"'

def walk(title, n, h2, tasks):
    sc = [sum(c[k][0] == OK for _, c in tasks) for k in range(3)]
    rows = ''.join(f'<tr><td><b>{t}</b></td>' + ''.join(f'<td{CC if k == 2 else ""}>{MK[m]}{w}</td>' for k, (m, w) in enumerate(cells)) + '</tr>'
                   for t, cells in tasks)
    rows += ('<tr class="netrow"><td>One clear place</td>' + ''.join(f'<td{CC if k == 2 else ""}>{v} of {len(tasks)}</td>' for k, v in enumerate(sc)) + '</tr>')
    slide(title, head(f'Decision · Walkthrough {n} of 4', h2, LEGEND)
          + f'<div class="card panel fill"><table class="tbl walk"><tr><th style="width:28%">Task</th>{OPT_TH}</tr>{rows}</table></div>')
    return sc

EVERYDAY = [
    ('Offboard a contractor whose contract ended', [(OK, 'Human › External, Contractors tab'), (OK, 'External › Human, Contractors tab'), (OK, 'External › Human, Contractors tab')]),
    ('Find the AI agents that have no owner', [(OK, 'Non-Human, AI Agents tab'), (PART, 'Internal › Non-Human and External › Non-Human'), (PART, 'Non-Human and External')]),
    ('Review everyone HR added this month', [(OK, 'Human › Internal'), (OK, 'Internal › Human'), (OK, 'Workforce')]),
    ('Recertify all external access', [(PART, 'Human › External and Non-Human › External'), (OK, 'External'), (OK, 'External')]),
    ('Link orphan accounts to identities', [(OK, 'Orphan Accounts'), (OK, 'Orphan Accounts'), (OK, 'Orphan Accounts')]),
]
REVIEWS = [
    ('Process leavers from the HR feed', [(OK, 'Human › Internal'), (OK, 'Internal › Human'), (OK, 'Workforce')]),
    ('Find external identities whose sponsor left', [(PART, 'Human › External and Non-Human › External'), (OK, 'External'), (OK, 'External')]),
    ('Rotate internal service account credentials', [(OK, 'Non-Human › Internal'), (OK, 'Internal › Non-Human'), (OK, 'Non-Human')]),
    ('Match the identity count to HR headcount', [(OK, 'Human › Internal'), (OK, 'Internal › Human'), (OK, 'Workforce')]),
    ('Name the one owner of each group', [(PART, 'Human: HR and sponsors'), (PART, 'Internal: HR and app owners'), (OK, 'HR, sponsor, owner')]),
]
EDGE = [
    ('Apply a policy to every person, such as MFA', [(OK, 'Human'), (PART, 'Internal › Human and External › Human'), (PART, 'Workforce and External › Human')]),
    ('Audit every API key', [(OK, 'Non-Human, API Keys tab'), (PART, 'Internal › Non-Human and External › Non-Human'), (PART, 'Non-Human and External')]),
    ('Offboard a whole vendor, people and agents', [(PART, 'Human › External and Non-Human › External'), (OK, 'External'), (OK, 'External')]),
    ('Tell the groups apart without a definition', [(OK, 'Human or not'), (PART, '“Internal” mixes people and machines'), (PART, 'Workforce needs the HR rule')]),
]
s1 = walk('Task walkthrough', 1, 'Where John goes for everyday tasks', EVERYDAY)
s2 = walk('Walkthrough: Reviews', 2, 'Where John goes for reviews', REVIEWS)
s3 = walk('Walkthrough: Edge cases', 3, 'Where John goes for policy and vendors', EDGE)
assert (s1, s2, s3) == ([4, 4, 4], [3, 4, 5], [3, 1, 1]), (s1, s2, s3)
NTASK = len(EVERYDAY) + len(REVIEWS) + len(EDGE)
total = [a + b + c for a, b, c in zip(s1, s2, s3)]

# --- 3b. clicks per trip. Model: from the open Identities menu, every card and every tab is 1 click;
# a list opens on its first tab (Service Accounts; Contractors), and there is no All tab, so seeing
# every type means visiting each tab. A trip that spans two lists counts both.
TRIPS = [
    ('Open every external identity', [(9, 'Human › External, both tabs; Non-Human › External, all 5 tabs'), (9, 'External › Human, both tabs; External › Non-Human, all 5 tabs'), (9, 'External › Human, both tabs; External › Non-Human, all 5 tabs')]),
    ('Open the employee list', [(2, 'Human › Internal'), (2, 'Internal › Human'), (1, 'Workforce')]),
    ('Open every AI agent', [(6, 'Non-Human › Internal; Non-Human › External, AI Agents tab each'), (6, 'Internal › Non-Human; External › Non-Human, AI Agents tab each'), (5, 'Non-Human; External › Non-Human, AI Agents tab each')]),
    ('Open internal service accounts', [(2, 'Non-Human › Internal, first tab'), (2, 'Internal › Non-Human, first tab'), (1, 'Non-Human, first tab')]),
    ('Open every person', [(5, 'Human › Internal; Human › External, both tabs'), (5, 'Internal › Human; External › Human, both tabs'), (4, 'Workforce; External › Human, both tabs')]),
    ('Open orphan accounts', [(1, 'Orphan Accounts'), (1, 'Orphan Accounts'), (1, 'Orphan Accounts')]),
    ('Find one identity by name', [(1, 'All Identities, search'), (1, 'All Identities, search'), (1, 'All Identities, search')]),
]
clicks = [sum(c[k][0] for _, c in TRIPS) for k in range(3)]
assert clicks == [26, 26, 22], clicks
crow = ''
for t, cells in TRIPS:
    lo = min(v for v, _ in cells)
    crow += f'<tr><td><b>{t}</b></td>' + ''.join(
        f'<td{CC if k == 2 else ""}><span class="clk{" lo" if v == lo else ""}">{v}</span>{w}</td>' for k, (v, w) in enumerate(cells)) + '</tr>'
crow += ('<tr class="netrow"><td>Total clicks</td>' + ''.join(f'<td{CC if k == 2 else ""}>{v}</td>' for k, v in enumerate(clicks)) + '</tr>')
slide('Walkthrough: Clicks', head('Decision · Walkthrough 4 of 4', 'How many clicks each trip takes',
                                  'From the open Identities menu: each card and each tab is 1 click. A list opens on its first tab, and there is no All tab. Lowest per row in dark.')
      + f'<div class="card panel fill"><table class="tbl walk clicks"><tr><th style="width:24%">Trip</th>{OPT_TH}</tr>{crow}</table></div>')

# --- 4. the decision
why = [('Each group has one owner', 'HR answers for Workforce, a sponsor for External, an owner for each non-human identity.'),
       ('Every review in one place', f'{s2[2]} of {len(REVIEWS)} lifecycle and review tasks, against {s2[0]} for A and {s2[1]} for B.'),
       ('It matches the market', 'Saviynt uses the same three groups: Workforce, External and Non-Human.')]
MATRIX = [('Everyday tasks', [f'{v}<small>/{len(EVERYDAY)}</small>' for v in s1]),
          ('Lifecycle and reviews', [f'{v}<small>/{len(REVIEWS)}</small>' for v in s2]),
          ('Policy and vendors', [f'{v}<small>/{len(EDGE)}</small>' for v in s3]),
          ('All tasks', [f'{v}<small>/{NTASK}</small>' for v in total]),
          ('Clicks, seven trips', [str(v) for v in clicks])]
mx = ''.join(f'<tr{" class=" + chr(34) + "tot" + chr(34) if r == "All tasks" else ""}><td>{r}</td>' + ''.join(f'<td{CC if k == 2 else ""}>{v}</td>' for k, v in enumerate(vals)) + '</tr>'
             for r, vals in MATRIX)
slide('Decision', head('Decision', 'C wins the reviews') + f"""
<div class="dec fill">
  <div class="card panel"><table class="tbl dm"><tr><th></th><th>A</th><th>B</th><th class="cc">C</th></tr>{mx}</table></div>
  <div class="decwhy"><ol class="refs">{"".join(f'<li><span class="n">0{i}</span><div><h3>{t}</h3><p>{d}</p></div></li>' for i, (t, d) in enumerate(why, 1))}</ol>
    <p class="gap"><span class="mk2 part">◐</span><span><b>The trade-off:</b> C also takes the fewest clicks ({clicks[2]}, against {clicks[0]} for A and {clicks[1]} for B), but A wins tasks that need every person or every machine in one group. In C those span two groups.</span></p></div>
</div>""")

# --- 5. B and C side by side: the facts only, no winner marked
BVC = [('Groups by', 'Which side of the company: inside or outside', 'What kind of identity: workforce, external or non-human'),
       ('Open the Workforce list', '2 clicks: Internal, then Human', '1 click: Workforce'),
       ('See every non-human identity', 'Two lists: Internal and External', 'One list: Non-Human Identities'),
       ('See who owns a machine', 'The group says it: internal or partner', 'A column or a tab inside the list'),
       ('Place a vendor’s AI agent', 'Internal or External, by a rule', 'Non-Human, then its owner'),
       ('Clicks, seven trips', f'{clicks[1]}', f'{clicks[2]}'),
       ('Suits customers with', 'Many contractors and vendors, few machines', 'Fast-growing machine identities')]
brow = ''.join(f'<tr><td><b>{q}</b></td><td>{b}</td><td>{c}</td></tr>' for q, b, c in BVC)
slide('B vs C', head('Decision · Comparison', 'B and C side by side',
                     'B groups identities by which side of the company they sit on, C by what kind of identity they are. The table sets the two next to each other on the same trips.')
      + f'''<div class="fill"><div class="card panel"><table class="tbl"><tr><th style="width:28%"></th><th style="width:36%">B · Internal / External</th><th>C · Workforce / External / Non-Human</th></tr>{brow}</table></div></div>''')

# ============================================================== chapter 04 + recommendation
chapter('04', 'Solution', 'Built in the prototype: the structure, the dashboard and every fix.', 'o3')

rec_side = side([(1, 'Identities', 'head'), (2, 'All Identities', ''), (2, 'Workforce', 'hl'), (2, 'External Identities', 'hl'),
                 (2, 'Non-Human Identities', 'hl'), ('chips', ['Service Accounts', 'API Keys', 'Workloads', 'AI Agents']),
                 (2, 'App Accounts', 'dim'), (2, 'Orphan Accounts', 'dim'), (2, 'IAM Groups', 'dim')], 'mid')
refs = [('Show the full label', 'Widen the sidebar so “Non-Human Identities” fits.'),
        ('Define the boundary', 'Workforce comes from HR. External has a sponsor, no HR record.'),
        ('Grow by tabs', 'New non-human types become tabs, never sidebar items.')]
slide('Recommendation', head('Solution · Navigation', 'Keep C, the prototype’s structure, with three refinements') + f'''
<div class="rec fill"><div class="card reccard">{rec_side}</div>
<ol class="refs">{"".join(f'<li><span class="n">0{i}</span><div><h3>{t}</h3><p>{d}</p></div></li>' for i, (t, d) in enumerate(refs, 1))}</ol></div>''')

def tile(title, tag, viz, why):
    return f'<div class="tile"><div class="th"><h4>{title}</h4><span class="pill{" dark" if tag == "New" else ""}">{tag}</span></div><div class="viz">{viz}</div><p>{why}</p></div>'
def donut(stops, items):
    return (f'<span class="ring" style="background:conic-gradient({stops})"></span><span class="legend">'
            + ''.join(f'<span><i style="background:{c}"></i>{l}</span>' for c, l in items) + '</span>')
C1, C2, C3 = '#0a0a0a', '#8f8f8f', '#d4d4d4'
tiles_top = (tile('Identity Classification', 'Kept', donut(f'{C1} 0 32%, {C2} 0 51%, {C3} 0 100%', [(C1, 'Workforce 14'), (C2, 'External 9'), (C3, 'Non-Human 23')]), 'Every identity by type, each linking to its list.')
             + tile('Orphan Accounts', 'Kept', '<b class="big">5</b><span class="muted">accounts not linked to an identity</span>', 'Counts and links; the fix lives in Orphan Accounts.'))
tiles_bot = (tile('SoD Violations by Identity Type', 'New', donut(f'{C1} 0 67%, {C3} 0 100%', [(C1, 'Workforce 10'), (C2, 'External 0'), (C3, 'AI Agents 5')]), 'AI agents can hold conflicting access too.')
             + tile('User Identities With SoD Violations', 'New', '<span class="rows"><span><i class="d bad"></i>Henry Adams · 8 violations</span><span><i class="d bad"></i>Jane Smith · 6 violations</span><span><i class="d bad"></i>Bob Wilson · 6 violations</span></span>', 'The people behind the conflicts, worst first; the same card as the main Dashboard.'))
slide('All Identities dashboard', head('Solution · All Identities', 'All Identities becomes a dashboard', 'Is every identity known, owned and current?')
      + f'<div class="card dash fill"><div class="d2">{tiles_top}</div><div class="d2">{tiles_bot}</div></div>')

built = [('Workforce list', 'Richer columns and real filters', 3), ('User identity page', 'Name first, tabs, accounts in a panel', 6),
         ('Peer Analysis tab', 'Groups, classes and shares in full', 3), ('Peer Groups', 'Criteria and members, any spelling', 1),
         ('Add User Identity', 'One form, suggested values', 3), ('App and Orphan Accounts', 'Ownership, one-click Link, potential matches', 2),
         ('Custom attributes', 'Required per form; quiet email note', 2), ('Import via CSV', 'Choose, upload, review every row', 1)]
assert sum(b[2] for b in built) == 21
slide('Built in the prototype', head('Solution · Prototype', '21 of 35 findings already have a working fix') + '<div class="built fill">' + ''.join(
    f'<div class="card"><b>{n}</b><span>{d}</span><i class="pill">{k} {"issue" if k == 1 else "issues"}</i></div>' for n, d, k in built) + '</div>')

nxt = [('Ship the refinements', 'Full label, the Workforce and External definition, non-human tabs.', 'o3'),
       ('Revisit when', 'Many identities appear that fit none of Workforce, External or Non-Human.', 'o2')]
slide('Next steps', head('Next steps', 'What happens next') + '<div class="g2 fill">' + ''.join(
    f'<figure><div class="card nextcard"><span class="sn">0{i}</span>{ART["n" + str(i)]}</div>{cap(t, d)}</figure>' for i, (t, d, o) in enumerate(nxt, 1)) + '</div>')


# ============================================================== sources
SOURCES = [
    ('Primary research', [
        ('miniOrange IGA, current product', 'Test tenant walkthrough: User Identities, External Identities, App Accounts, Orphan Accounts', 'test.miniorange.in'),
        ('Team screenshots', 'Microsoft Entra, SailPoint and Saviynt navigation; the current product', ''),
        ('akiga prototype', 'Where the fixes and the All Identities dashboard are built', ''),
    ]),
    ('Vendor documentation', [
        ('Microsoft Learn', 'B2B collaboration user properties; Entra admin center; Agent ID', 'learn.microsoft.com/en-us/entra/external-id/user-properties'),
        ('SailPoint', 'Machine Identity Security; Non-Employee Risk Management', 'sailpoint.com'),
        ('Saviynt', 'External Identity & Risk Management; Identiverse 2025', 'saviynt.com'),
        ('Okta', 'Custom user types; non-human identity announcement (2025)', 'okta.com'),
    ]),
    ('Methods', [
        ('Nielsen Norman Group', '10 Usability Heuristics for User Interface Design', 'nngroup.com/articles/ten-usability-heuristics'),
        ('Nielsen Norman Group', 'Severity Ratings for Usability Problems', 'nngroup.com/articles/how-to-rate-the-severity-of-usability-problems'),
        ('Task walkthrough', '14 tasks and seven trips traced through each option; a card or a tab is 1 click', ''),
    ]),
]
def src_item(name, what, url):
    link = f'<a href="https://{url}" target="_blank" rel="noopener">{url}</a>' if '/' in url else (f'<span class="dom">{url}</span>' if url else '')
    return f'<li><b>{name}</b><span>{what}</span>{link}</li>'
slide('Sources', head('Sources', 'Where this comes from') + '<div class="g3 fill srcs">' + ''.join(
    f'<div class="card src"><p class="lbl">{grp}</p><ul>{"".join(src_item(*it) for it in items)}</ul></div>' for grp, items in SOURCES) + '</div>')

# ============================================================== order: evidence before judgement
ORDER = ['Cover', 'Approach',
         'Chapter 01', 'Audit summary', 'Audit: Workforce list', 'Audit: Identity page', 'Audit: Identity details', 'Audit: Peer analysis',
         'Audit: Adding identities', 'Audit: External identities', 'Audit: Accounts and orphans', 'Audit: App accounts', 'Audit: Orphan accounts',
         'Chapter 02', 'Persona', 'Competitors', 'Comparison', 'Groupings',
         'Chapter 03', 'Three patterns', 'Options', 'Task walkthrough', 'Walkthrough: Reviews', 'Walkthrough: Edge cases', 'Walkthrough: Clicks', 'Decision', 'B vs C',
         'Chapter 04', 'Recommendation', 'All Identities dashboard', 'Built in the prototype', 'The answer', 'Next steps', 'Sources']
by = {t[0]: t for t in slides}
assert sorted(by) == sorted(ORDER), set(by) ^ set(ORDER)
slides = [by[t] for t in ORDER]

# ============================================================== assemble
CSS = open(os.path.join(HERE, 'deck.css'), encoding='utf-8').read()
JS = open(os.path.join(HERE, 'deck.js'), encoding='utf-8').read()
html_slides = ''
for i, (t, body, section, cls) in enumerate(slides, 1):
    foot = f'<div class="foot"><span>{section}</span><span>{i:02d}</span></div>'
    html_slides += f'<section class="slide {cls}" data-title="{t}">{body}{foot}</section>\n'
html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Organizing Identities — UX Research</title>
<link rel="preconnect" href="https://fonts.googleapis.com" /><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
<style>{CSS}</style></head><body>
<div class="progress" id="progress"></div>
<div class="stage"><div class="deck" id="deck">
{html_slides}</div></div>
<div class="chrome"><button id="prev" aria-label="Previous slide">←</button><span id="count">1 / {len(slides)}</span><button id="next" aria-label="Next slide">→</button></div>
<script>{JS}</script></body></html>'''
open(OUT, 'w', encoding='utf-8').write(html)
print(len(slides), 'slides')
