/**
 * Design system guardrail: product code composes design system parts and builds none by hand
 * (ADR-0098), and avoids the drift the layout ADRs ban (ADR-0048, ADR-0050 to ADR-0057).
 *
 * The design system now owns spacing, section headings, the ⓘ hover tip, link-style actions and
 * table behaviour. This check flags product code that rebuilds any of them by hand, the patterns
 * the Design System gap audit (December 2026) counted.
 *
 * **Baseline ratchet.** The prototype already has hundreds of these. Failing on all of them would
 * make the check useless on day one, so existing hits live in `layout-baseline.json` as a count
 * per rule per file:
 *
 * - **A count above its baseline fails.** That covers a new file, or a new hit in an old file, so
 *   new code cannot add drift.
 * - **A count below its baseline passes**, with a note to run `--update`. The baseline then
 *   shrinks and can never grow back.
 * - **`--update` refuses to run while any count is above baseline**, so it cannot be used to bless
 *   new drift.
 * - **A rule that is new to the baseline** has its first counts recorded by `--init`, which leaves
 *   every rule already in the baseline alone.
 *
 * Scope: product code only (`src/components/product`, `src/app/iga`). The design system itself and
 * its docs pages are where these patterns are built.
 *
 * Run: `npm run check:layout`
 * Shrink the baseline after a migration: `npm run check:layout -- --update`
 * Record a rule that is not in the baseline yet: `npm run check:layout -- --init`
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', 'src');
const ROOTS = [join(SRC, 'components', 'product'), join(SRC, 'app', 'iga')];
const BASELINE_FILE = join(__dirname, 'layout-baseline.json');

interface Rule {
  id: string;
  adr: string;
  /** What is wrong, in one line. */
  message: string;
  /** What to use instead. */
  fix: string;
  /** Returns the character offsets of each hit in the file. */
  find: (source: string, file: string) => number[];
}

const offsets = (re: RegExp, source: string, accept?: (m: RegExpExecArray) => boolean) => {
  const out: number[] = [];
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m: RegExpExecArray | null;
  while ((m = r.exec(source))) {
    if (!accept || accept(m)) out.push(m.index);
    if (m[0].length === 0) r.lastIndex += 1;
  }
  return out;
};

/** The end of a JSX opening tag that starts at `i`, skipping `>` inside `{…}`. */
function openTagEnd(s: string, i: number): { end: number; selfClosing: boolean } | null {
  let depth = 0;
  let start = i + 1;
  // Skip the tag name and a type argument (`<DataTable<Row>`), whose `>` is not the tag's end.
  while (start < s.length && /[\w.]/.test(s[start])) start++;
  if (s[start] === '<') {
    let g = 1;
    while (++start < s.length && g > 0) if (s[start] === '<') g++;
    else if (s[start] === '>') g--;
  }
  for (let j = start; j < s.length; j++) {
    const c = s[j];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) return { end: j, selfClosing: s[j - 1] === '/' };
  }
  return null;
}

/** Every opening tag of a component, as its full text (props included). */
function openingTags(source: string, name: string): { index: number; tag: string }[] {
  const out: { index: number; tag: string }[] = [];
  for (const i of offsets(new RegExp(`<${name}\\b`), source)) {
    const t = openTagEnd(source, i);
    if (t) out.push({ index: i, tag: source.slice(i, t.end + 1) });
  }
  return out;
}

// A section stack is 12px or more. Tighter gaps (4–8px) are field-internal, e.g. a label over its
// control (ADR-0050), and are not what the body stack replaces.
const GAP_STACK = /\bspace-y-(?:[3-9]|1\d)(?![.\d])|\bflex-col\b[^"'`]*\bgap-(?:[3-9]|1\d)(?![.\d])|\bgap-(?:[3-9]|1\d)(?![.\d])[^"'`]*\bflex-col\b/;

/** Blanks out comments, keeping every offset, so a tag named in a comment is not a hit. */
const withoutComments = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gm, (c) => c.replace(/[^\n]/g, ' '));

const rawTags = (names: string) => (s: string) => offsets(new RegExp(`<(?:${names})(?=[\\s/>])`), withoutComments(s));

const RULES: Rule[] = [
  {
    id: 'mui-import',
    adr: 'ADR-0098',
    message: 'product code imports MUI directly',
    fix: 'import it from @ds/components: Menu, Popover, Modal, Drawer, IconButton, Spinner, Select, MultiSelect. Not there? Add it to the design system first',
    find: (s) => offsets(/(?:from|import|require\()\s*['"]@mui\/(?!icons-material)/, withoutComments(s)),
  },
  {
    id: 'raw-button',
    adr: 'ADR-0098',
    message: 'raw <button>',
    fix: 'use Button, IconButton, DismissButton, TextAction, DecisionButton, DisclosureHeader, SelectableList, RadioCardGroup, CatalogCard or Pressable',
    find: rawTags('button'),
  },
  {
    id: 'raw-field',
    adr: 'ADR-0098',
    message: 'raw <input>, <textarea> or <select>',
    fix: 'use Input, TextArea, Select, MultiSelect, Checkbox, Radio, Switch or FileAttachmentField',
    find: rawTags('input|textarea|select'),
  },
  {
    id: 'raw-table',
    adr: 'ADR-0098',
    message: 'raw <table>',
    fix: 'use DataTable',
    find: rawTags('table'),
  },
  {
    id: 'raw-dialog',
    adr: 'ADR-0098',
    message: 'raw <dialog>',
    fix: 'use Dialog, Modal, Drawer or Popover',
    find: rawTags('dialog'),
  },
  {
    id: 'raw-clipboard',
    adr: 'ADR-0065',
    message: 'navigator.clipboard called by hand',
    fix: 'use CopyButton, CopyValue, useCopyToClipboard, or an Input with withCopy or copyable',
    find: (s) => offsets(/\bnavigator\.clipboard\b/, s),
  },
  {
    id: 'blank-header',
    adr: 'ADR-0079',
    message: 'table column with a blank heading',
    fix: "name the column; one of menus or buttons is 'Actions'",
    find: (s) => offsets(/\bheader:\s*(?:''|""|<><\/>|null)/, s),
  },
  {
    id: 'drawer-body-gap',
    adr: 'ADR-0052',
    message: 'Drawer or Modal body wrapped in its own space-y / gap stack',
    fix: 'pass sections as direct children; the body spaces them 16px',
    find: (source) => {
      const hits: number[] = [];
      for (const name of ['Drawer', 'Modal']) {
        for (const { index, tag } of openingTags(source, name)) {
          if (tag.endsWith('/>') || /\bdisablePadding\b|\bfilled\b/.test(tag)) continue;
          const bodyStart = index + tag.length;
          const body = source.slice(bodyStart, bodyStart + 1200).replace(/^\s*(\{\/\*[\s\S]*?\*\/\}\s*)*/, '');
          const first = body.match(/^<([A-Za-z][\w.]*)\b/);
          if (!first || first[1] !== 'div') continue;
          const t = openTagEnd(body, 0);
          if (t && GAP_STACK.test(body.slice(0, t.end))) hits.push(bodyStart + source.slice(bodyStart).indexOf('<div'));
        }
      }
      return hits;
    },
  },
  {
    id: 'local-section-helper',
    adr: 'ADR-0052',
    message: 'local section helper re-implements a titled section',
    fix: 'use Section from @ds/components',
    find: (s) =>
      offsets(/^(?:export\s+)?(?:function|const)\s+(?:Section|SectionHeading|SectionTitle|SectionLabel|DetailSection|GroupLabel|ConfigSection|SettingsGroup|Block)\b/m, s),
  },
  {
    id: 'hand-rolled-link',
    adr: 'ADR-0034',
    message: 'raw <button> styled as a link (text-text-link)',
    fix: 'use TextAction (or a row link for the first column)',
    // A filled callout (bg-*) or an icon-only button (centred glyph) is not a text link; a link-blue
    // icon button is what ADR-0048 asks for when an ⓘ opens something.
    find: (s) =>
      openingTags(s, 'button')
        .filter((t) => /\btext-text-link\b/.test(t.tag) && !/\bbg-|place-items-center/.test(t.tag))
        .map((t) => t.index),
  },
  {
    id: 'hand-rolled-info-tip',
    adr: 'ADR-0048',
    message: 'hand-built ⓘ trigger (span + InfoOutlined)',
    fix: 'use InfoTip (with HoverCard for a details card)',
    find: (s) => offsets(/<span\b[^>]*?(?:cursor-help|tabIndex=\{0\})[^>]*>\s*<InfoOutlined\b/s, s),
  },
  {
    id: 'row-click',
    adr: 'ADR-0037',
    message: 'DataTable onRowClick: rows are not clickable',
    fix: 'make the first column the link',
    find: (s) => openingTags(s, 'DataTable').filter((t) => /\bonRowClick=/.test(t.tag)).map((t) => t.index),
  },
  {
    id: 'auto-layout',
    adr: 'ADR-0056',
    message: 'DataTable layout="auto" overflows and cannot truncate',
    fix: 'drop it and give each column a width',
    find: (s) => openingTags(s, 'DataTable').filter((t) => /\blayout="auto"/.test(t.tag)).map((t) => t.index),
  },
  {
    id: 'hand-built-panel',
    adr: 'ADR-0054',
    message: 'hand-built bordered panel',
    fix: 'plain Section (no border), Section boxed for rows, or Card',
    find: (s) =>
      offsets(/className=(?:"|\{`)([^"`]*)/, s, (m) => /\brounded-(?:lg|xl)\b/.test(m[1]) && /\bborder\b/.test(m[1]) && /\bborder-border(?:-subtle)?\b/.test(m[1]) && !/\bborder-dashed\b/.test(m[1])),
  },
  {
    id: 'hand-built-settings-row',
    adr: 'ADR-0055',
    message: 'label and Switch laid out by hand',
    fix: 'use SettingsRow (or SettingsNested / SettingsSubOption)',
    find: (s) =>
      offsets(/className="[^"]*\bjustify-between\b[^"]*"[\s\S]{0,500}?<Switch\b/, s, (m) => !/<Settings|<DataTable|<td\b|TableCell/.test(m[0])),
  },
  {
    id: 'heading-role',
    adr: 'ADR-0053',
    message: 'heading uses a style outside the four heading roles',
    fix: 'page h1 text-h2 (detail text-h3), section text-h5, panel text-body-sm-strong, eyebrow text-overline',
    // Email bodies preview an outgoing email, which keeps its own typography.
    find: (s, file) =>
      /[\\/]email-templates[\\/]/.test(file)
        ? []
        : offsets(/<h[1-6]\b[^>]*className=(?:"|\{`)[^"`]*\btext-(?:body-strong|h4|h6|caption-strong|body-sm-medium|body-medium)\b/, s),
  },
  {
    id: 'status-text',
    adr: 'ADR-0057',
    message: 'coloured text used outside a StatusChip, error message or notice',
    fix: 'StatusChip for a status; neutral text otherwise (validation messages are fine: add role="alert")',
    find: (s) =>
      offsets(/className=(?:"|\{`)([^"`]*\btext-(?:danger|success|warning)\b[^"`]*)/, s, (m) => {
        const around = s.slice(Math.max(0, m.index - 120), m.index + m[0].length + 60);
        // Required-field asterisks and announced validation messages are allowed uses of colour.
        return !/role="alert"|aria-live|>\s*\*\s*</.test(around);
      }),
  },
  {
    id: 'hex-colour',
    adr: 'ADR-0057',
    message: 'hard-coded hex colour',
    fix: 'use a colour token',
    find: (s, file) => (/BrandingSettingsPage\.tsx$/.test(file) ? [] : offsets(/(?<![&\w])#[0-9a-fA-F]{6}\b/, s)),
  },
  {
    id: 'raw-font-size',
    adr: 'ADR-0098',
    message: 'arbitrary text size',
    fix: 'use a text-* type style (text-body-sm, text-caption)',
    // `!text-[18px]` sizes an icon, which has no type style.
    find: (s) => offsets(/(?<![!\w-])text-\[\d/, withoutComments(s)),
  },
  {
    id: 'raw-colour',
    adr: 'ADR-0057',
    message: 'rgb(), hsl() or a Tailwind palette colour',
    fix: 'use a colour token',
    // The branding preview draws the customer's own colours.
    find: (s, file) =>
      /BrandingSettingsPage\.tsx$/.test(file)
        ? []
        : offsets(
            /\b(?:rgb|hsl)a?\(\s*\d|\b(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
            withoutComments(s),
          ),
  },
];

type Counts = Record<string, Record<string, number>>;
interface Hit {
  rule: Rule;
  file: string;
  line: number;
}

const hits: Hit[] = [];
const counts: Counts = Object.fromEntries(RULES.map((r) => [r.id, {}]));

function walk(dir: string) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === '.next') continue;
      walk(full);
      continue;
    }
    if (!entry.endsWith('.tsx')) continue;
    const rel = full.replace(/\\/g, '/').replace(/.*?\/src\//, 'src/');
    const source = readFileSync(full, 'utf8');
    for (const rule of RULES) {
      const found = rule.find(source, rel);
      if (!found.length) continue;
      counts[rule.id][rel] = found.length;
      for (const at of found) hits.push({ rule, file: rel, line: source.slice(0, at).split('\n').length });
    }
  }
}

for (const root of ROOTS) if (existsSync(root)) walk(root);

const baseline: Counts = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : {};
// `--init` records rules the baseline has never held; a rule already in it can only shrink.
if (process.argv.includes('--init')) for (const rule of RULES) baseline[rule.id] ??= { ...counts[rule.id] };
const update = process.argv.includes('--update') || process.argv.includes('--init');

const over: { rule: Rule; file: string; now: number; was: number }[] = [];
let shrunk = 0;
for (const rule of RULES) {
  const was = baseline[rule.id] ?? {};
  for (const [file, now] of Object.entries(counts[rule.id])) {
    const before = was[file] ?? 0;
    if (now > before) over.push({ rule, file, now, was: before });
  }
  for (const [file, before] of Object.entries(was)) if ((counts[rule.id][file] ?? 0) < before) shrunk += before - (counts[rule.id][file] ?? 0);
}

const total = (c: Counts, id: string) => Object.values(c[id] ?? {}).reduce((a, b) => a + b, 0);

console.log('\n  Layout check — product code is built from the design system (ADR-0050 to ADR-0057, ADR-0098)\n');
for (const rule of RULES) {
  const now = total(counts, rule.id);
  const was = total(baseline, rule.id);
  const mark = now > was ? '✗' : now < was ? '↓' : '·';
  console.log(`    ${mark} ${rule.id.padEnd(24)} ${String(now).padStart(4)}  (baseline ${was})  ${rule.adr}`);
}
console.log('');

if (over.length) {
  console.error(`  ✗ ${over.length} file/rule pair(s) went above the baseline. New code must use the design system.\n`);
  for (const o of over) {
    console.error(`    ${o.rule.id}: ${o.file}  (${o.now}, baseline ${o.was})  ${o.rule.message}  →  ${o.rule.fix}`);
    for (const h of hits.filter((h) => h.rule === o.rule && h.file === o.file)) console.error(`        ${h.file}:${h.line}`);
  }
  console.error('');
  if (update) console.error('  --update refused: fix the new hits first, so the baseline cannot grow.\n');
  process.exit(1);
}

if (update) {
  const next: Counts = {};
  for (const rule of RULES) {
    next[rule.id] = Object.fromEntries(Object.entries(counts[rule.id]).sort(([a], [b]) => a.localeCompare(b)));
  }
  writeFileSync(BASELINE_FILE, JSON.stringify(next, null, 2) + '\n');
  console.log(`  ✓ Baseline written (${hits.length} existing hits). It can only shrink from here.\n`);
  process.exit(0);
}

if (shrunk) console.log(`  ↓ ${shrunk} fewer than the baseline. Run \`npm run check:layout -- --update\` to lock that in.\n`);
console.log(`  ✓ No new layout drift (${hits.length} existing hits tracked in the baseline).\n`);
