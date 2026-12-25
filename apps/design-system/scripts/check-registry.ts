/**
 * Registry guardrail: the list of components matches the code (ADR-0098).
 *
 * People and AI models look a component up in `registries/components.json` before building one. A
 * component missing from it gets built a second time, so this fails when:
 *
 * - a design system folder has no component in the registry
 * - an entry's source file or docs page does not exist
 * - an entry's docs page never names the component
 * - a docs page is missing from the docs navigation
 * - two entries share a name
 *
 * Run: `npm run check:registry`
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const APP = join(__dirname, '..');
const REPO = join(APP, '..', '..');
const COMPONENTS = 'apps/design-system/src/design-system/components';
const DOCS = 'apps/design-system/src/app/(docs)/components';

interface Entry {
  name: string;
  source?: string;
  docs?: string | null;
}

const entries: Entry[] = JSON.parse(readFileSync(join(REPO, 'registries', 'components.json'), 'utf8')).components;
const folders = (dir: string) => readdirSync(join(REPO, dir)).filter((f) => statSync(join(REPO, dir, f)).isDirectory());

const problems: string[] = [];

for (const folder of folders(COMPONENTS)) {
  if (!entries.some((e) => e.source?.startsWith(`${COMPONENTS}/${folder}/`)))
    problems.push(`${folder}: in the design system but not in registries/components.json  →  add an entry with its source and docs page`);
}

const seen = new Set<string>();
for (const e of entries) {
  if (seen.has(e.name)) problems.push(`${e.name}: listed twice  →  merge the two entries`);
  seen.add(e.name);
  if (!e.source || !existsSync(join(REPO, e.source))) problems.push(`${e.name}: source not found (${e.source ?? 'none'})  →  correct the path, or remove the entry`);
  if (!e.docs || !existsSync(join(REPO, e.docs))) {
    problems.push(`${e.name}: no docs page (${e.docs ?? 'none'})  →  add one under ${DOCS}, or a section on a related page`);
  } else if (!new RegExp(`\\b${e.name}\\b`).test(readFileSync(join(REPO, e.docs), 'utf8'))) {
    problems.push(`${e.name}: its docs page never names it  →  show it there, or point docs at the right page`);
  }
}

const nav = readFileSync(join(APP, 'src', 'lib', 'navigation.ts'), 'utf8');
for (const page of folders(DOCS)) {
  if (!nav.includes(`'/components/${page}'`)) problems.push(`${page}: docs page not in the docs navigation  →  add it to src/lib/navigation.ts`);
}

console.log('\n  Registry check — every component is listed, documented and findable (ADR-0098)\n');
if (problems.length) {
  for (const p of problems) console.error(`    ✗ ${p}`);
  console.error('');
  process.exit(1);
}
console.log(`  ✓ ${entries.length} components, all with a source file and a docs page.\n`);
