/**
 * Docs guardrail: the short docs an AI model reads first stay short and true.
 *
 * Fails when:
 * - AGENTS.md or docs/design.md grows past its limit
 * - a component in the registry is missing from docs/components.md, or the page names one that is gone
 * - a page, file or link named in the docs does not exist
 *
 * Run: `npm run check:docs`
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const REPO = join(__dirname, '..', '..', '..');
const read = (file: string) => readFileSync(join(REPO, file), 'utf8');
const problems: string[] = [];

/* ---- Length ---- */
const agentsLines = read('AGENTS.md').split('\n').length;
if (agentsLines > 200) problems.push(`AGENTS.md has ${agentsLines} lines, the limit is 200  →  shorten or remove a rule`);
const designWords = read('docs/design.md').split(/\s+/).length;
if (designWords > 3000) problems.push(`docs/design.md has ${designWords} words, the limit is 3,000  →  shorten or remove a rule`);

/* ---- Components ---- */
const registered: string[] = JSON.parse(read('registries/components.json')).components.map((c: { name: string }) => c.name);
const listed = new Set(
  read('docs/components.md')
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .flatMap((line) => [...line.split('|')[1].matchAll(/`(\w+)`/g)].map((m) => m[1])),
);
for (const name of registered) if (!listed.has(name)) problems.push(`${name}: not in docs/components.md  →  add a line saying what to use it for`);
for (const name of listed) if (!registered.includes(name)) problems.push(`${name}: in docs/components.md but not in the registry  →  correct the name or remove it`);

/* ---- Pages in status.md ---- */
for (const [, page] of read('docs/status.md').matchAll(/`(\/[\w\-/[\]]+)`/g)) {
  if (page === '/iga') continue;
  if (!existsSync(join(REPO, 'apps/design-system/src/app/iga', page, 'page.tsx'))) problems.push(`docs/status.md: page ${page} does not exist  →  correct or remove it`);
}
for (const [, file] of read('docs/status.md').matchAll(/`(apps\/[^`]+)`/g)) {
  if (!existsSync(join(REPO, file))) problems.push(`docs/status.md: ${file} does not exist  →  correct or remove it`);
}

/* ---- Links ---- */
const inFolder = (folder: string) => readdirSync(join(REPO, folder)).filter((f) => f.endsWith('.md')).map((f) => `${folder}/${f}`);
const files = ['AGENTS.md', 'README.md', ...inFolder('docs'), ...inFolder('docs/research'), ...inFolder('docs/handoffs')];
for (const file of files) {
  for (const [, target] of read(file).matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)[^)]*\)/g)) {
    if (!existsSync(join(REPO, dirname(file), decodeURI(target)))) problems.push(`${file}: broken link to ${target}  →  correct or remove it`);
  }
}

console.log('\n  Docs check — the docs are short, and everything they name exists\n');
if (problems.length) {
  for (const p of problems) console.error(`    ✗ ${p}`);
  console.error('');
  process.exit(1);
}
console.log(`  ✓ ${files.length} files, ${registered.length} components.\n`);
