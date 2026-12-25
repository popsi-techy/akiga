/**
 * Product copy guardrail (ADR-0028, which replaces ADR-0027's casing rule).
 *
 * Five rules, all mechanical:
 *  1. **Title Case for names** — buttons, column headers, tabs, empty-state titles, CTAs:
 *     every word capitalized except short words mid-title (a, an, the, and, or, of, to, in, on,
 *     for, by, with, via, per…). "Baseline Access", "Add Owners". Sentences — descriptions,
 *     tooltips, toasts, help text — stay in sentence case and are not checked for casing.
 *  2. **American English** — color, catalog, license, organization, canceled.
 *  3. **No contractions** in product copy — "they will appear here", not "they'll".
 *  4. **Toasts are sentences** — they end with a period (or "…" for work in progress).
 *  5. **Never "IGA"**: "the product" in a sentence, "miniOrange" where a name is needed.
 *
 * Scope: product UI (`src/app/iga`, `src/components`, `src/lib`, DS components) plus the
 * `label` / `title` fields of `src/data`. Docs pages and code comments are not checked.
 * Examples after "e.g." are data and keep their own casing.
 *
 * Run: `npm run check:copy`
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ROOT = join(__dirname, '..', 'src');

/** Name contexts: these always hold a name, never a sentence. */
const NAME_PROPS = 'header|nameHeader|descriptionHeader|confirmLabel|addLabel|cta|optionHeader|emptyTitle';
const propRe = (props: string) => new RegExp(`\\b(?:${props})\\s*[=:]\\s*\\{?\\s*(["'])([^"'\`{}$\\n]{2,80})\\1`, 'g');
/** A button's own label: <Button …>Add Owners</Button>, on one line or alone on its line. */
const BUTTON_TEXT = />[ \t]*([A-Z][^<>{}\n]{1,60}?)[ \t]*<\/Button>/g;

const BRITISH =
  /\b(colour(s|ed|ing)?|grey(s)?|catalogue(s|d)?|organisation(s)?|licence(s|d)?|centre(s|d)?|centring|programme(s)?|labelled|labelling|behaviour(s)?|fulfilment|enrolment|cancelled|cancelling|summaris(e|es|ed|ing)|recognis(e|es|ed|able|ably)|emphasised|analyse|normalis(e|es|ing))\b/i;
const CONTRACTION = /\b(they|it|you|we)[’']ll\b|\b(don|doesn|isn|aren|can|won|wasn|didn|hasn|haven|couldn|shouldn|wouldn)[’']t\b/i;
const TOAST = /toast\.(?:success|info|error|warning)\((['`"])([^'`"\n]*?)\1/g;

const MINOR = new Set('a an the and but or nor for so yet on at to by in of up as via per with from into vs than over off out'.split(' '));

/** A name that is not in Title Case: a lowercase word that is not a short connecting word. */
function notTitleCase(s: string): boolean {
  const t = s.trim();
  // Sentences, fragments and code are not names.
  if (/[.?!…]$/.test(t) || /[.?!:;]\s+\S/.test(t) || t.includes('e.g.') || /^[a-z]/.test(t) || /\w\(|=>|\$\{/.test(t)) return false;
  const words = t.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
  if (words.length < 2 || words.length > 7) return false;
  return words.some((w, i) => (i > 0 && i < words.length - 1 ? /^[a-z]/.test(w) && !MINOR.has(w) : /^[a-z]/.test(w)));
}

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === 'node_modules' || name === '(docs)') continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|ts)$/.test(name) && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

/** Lines whose text (strings, templates, JSX text) says "IGA". Comments and names in code are left alone. */
function igaLines(file: string, source: string): number[] {
  if (!/\bIGA\b/.test(source)) return [];
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: number[] = [];
  const visit = (n: ts.Node) => {
    const isText = ts.isStringLiteralLike(n) || ts.isJsxText(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n);
    if (isText && /\bIGA\b/.test(n.text)) found.push(sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

const problems: string[] = [];
for (const file of walk(ROOT)) {
  for (const n of igaLines(file, readFileSync(file, 'utf8'))) {
    if (!file.includes(join('components', 'shell'))) problems.push(`${relative(ROOT, file)}:${n}  naming  "IGA": say "the product", or "miniOrange" for a name`);
  }
  const isData = file.includes(`${join('src', 'data')}`);
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const t = line.trim();
    if (/^(\/\/|\*|\/\*|\{\/\*|import )/.test(t)) return;
    const where = `${relative(ROOT, file)}:${i + 1}`;
    for (const m of line.matchAll(propRe(NAME_PROPS))) {
      if (notTitleCase(m[2])) problems.push(`${where}  case  "${m[2]}" should be Title Case`);
    }
    if (!isData) {
      for (const m of line.matchAll(BUTTON_TEXT)) {
        if (notTitleCase(m[1])) problems.push(`${where}  case  "${m[1]}" should be Title Case`);
      }
      const next = (lines[i + 1] ?? '').trim();
      if (next.startsWith('</Button>') && t && !/[<>{}=;()]/.test(t) && notTitleCase(t)) {
        problems.push(`${where}  case  "${t}" should be Title Case`);
      }
      const code = line.split(' // ')[0];
      // Only inside quotes or JSX text — identifiers are code.
      const strings = [...code.matchAll(/(['"`])((?:(?!\1).)*)\1/g)].map((m) => m[2]).concat([...code.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]));
      for (const s of strings) {
        if (BRITISH.test(s)) problems.push(`${where}  spelling  "${s.match(BRITISH)![0]}"`);
        if (CONTRACTION.test(s)) problems.push(`${where}  contraction  "${s.match(CONTRACTION)![0]}"`);
      }
      for (const m of line.matchAll(TOAST)) {
        if (m[2] && !/[.?!…]$/.test(m[2].trim())) problems.push(`${where}  toast  "${m[2]}" needs a period`);
      }
    }
  });
}

if (problems.length) {
  console.error(`✗ ${problems.length} copy issue(s):\n` + problems.map((p) => `  ${p}`).join('\n'));
  process.exit(1);
}
console.log('  ✓ Names are Title Case, copy is American English and contraction-free, and toasts are sentences.');
