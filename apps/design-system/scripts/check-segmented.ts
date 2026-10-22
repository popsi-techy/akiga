/**
 * Segmented control guardrail.
 *
 * The rule: **product code picks a `SegmentedControl` by its job — `variant="view" | "compact" |
 * "inline"` — and never sets `size`, `fullWidth` or `segments` by hand.**
 *
 * - `view` — switches what the list or table below it shows. Large, spans the row, segments
 *   at label width from the left.
 * - `compact` — a small switch in a narrow panel or palette. Small, segments share the width.
 * - `inline` — sits among buttons in a header or toolbar. Medium, sized to its labels.
 *
 * Why a gate: the look of a view switch is three props that must agree. They drifted — the
 * sync changes drawer shipped a full-width `fill` switch above its table while the
 * Reconciliation, Correlation and Authorization views used `lg` + `start`. A preset per job
 * makes the right look the only one product code can ask for.
 *
 * Scope: `src/app` and `src/components`, excluding the docs pages (which show the raw props).
 *
 * Run: `npm run check:segmented`
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..', 'src');
const DIRS = ['app', 'components'].map((d) => join(ROOT, d));

/** One `<SegmentedControl …>` opening tag, across lines, lazily so it stops at the tag's end. */
const TAG = /<SegmentedControl\b[\s\S]*?(?<!=)>/g;

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === '(docs)' || name === 'node_modules') continue;
      walk(p, out);
    } else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const problems: string[] = [];
let checked = 0;
for (const file of DIRS.flatMap((d) => walk(d))) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(TAG)) {
    checked += 1;
    const tag = m[0];
    const line = src.slice(0, m.index).split('\n').length;
    const where = `${relative(join(ROOT, '..'), file)}:${line}`;
    if (!/\bvariant=/.test(tag)) problems.push(`${where} — no variant (use view, compact or inline)`);
    const raw = ['size', 'fullWidth', 'segments'].filter((prop) => new RegExp(`\\b${prop}\\b(=|\\s|$)`).test(tag));
    if (raw.length) problems.push(`${where} — sets ${raw.join(', ')} by hand; the variant decides these`);
  }
}

if (problems.length) {
  console.error(`✗ ${problems.length} segmented control problem${problems.length === 1 ? '' : 's'}:`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`  ✓ All ${checked} segmented controls pick their look by variant (view, compact, inline).`);
