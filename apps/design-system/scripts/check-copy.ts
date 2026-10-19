/**
 * Product copy guardrail (ADR-0027).
 *
 * Four rules, all mechanical:
 *  1. **Sentence case** for UI strings — labels, titles, headers, buttons, tabs, toasts.
 *     Only the first word and proper nouns (IGA, SCIM, Google Workspace, Governance Team…)
 *     are capitalized. "Baseline access", not "Baseline Access".
 *  2. **American English** — color, catalog, license, organization, canceled.
 *  3. **No contractions** in product copy — "they will appear here", not "they'll".
 *  4. **Toasts are sentences** — they end with a period (or "…" for work in progress).
 *
 * Scope: product UI (`src/app/iga`, `src/components`, `src/lib`, DS components) plus the
 * `label` / `title` fields of `src/data`. Docs pages and code comments are not checked.
 * Examples after "e.g." are data and keep their own casing.
 *
 * Run: `npm run check:copy`
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..', 'src');

const PROPER = new Set(
  `IGA API APIs SCIM OAuth SoD SSO URL URLs ID IDs JSON CSV HR AD LDAP JWT IAM PAM UMAPI MFA SAML HTTP HTTPS REST AI PDF UI UX CRM ERP SaaS KPI KPIs SLA IST GMT UTC PEM RSA IdP VP IT
  Google Workspace Microsoft Entra Okta Salesforce Slack GitHub AWS Azure Active Directory Adobe Workday Zoom Jira ServiceNow SAP Oracle Dropbox Box Atlassian Confluence Teams Outlook Office Gmail Duo Ping CyberArk BeyondTrust HashiCorp Vault Snowflake Tableau NetSuite Zendesk HubSpot Figma Notion Linear Stripe Twilio PagerDuty Datadog Splunk Creative Cloud Tiptap MIT
  Jane Doe Acme Emily Davis Marcus Lee Sofia Rossi Henry Taylor Priya Sharma Liam Turner Frank Wilson Bob Smith Nathan Green Catherine Brown Arjun Nair Hana Kim Park Northwind
  Team Teams Kolkata London Configure Sync Owners Overview DM Sans
  January February March April May June July August September October November December
  Jan Feb Mar Apr Jun Jul Aug Sep Sept Oct Nov Dec Monday Tuesday Wednesday Thursday Friday Saturday Sunday Mon Tue Wed Thu Fri Sat Sun English I`
    .split(/\s+/)
    .filter(Boolean),
);

const UI_PROPS =
  'label|title|header|heading|addLabel|confirmLabel|cancelLabel|nameHeader|descriptionHeader|subtitle|cta|emptyTitle|tooltip|optionHeader|eyebrow|submitLabel|actionLabel|statusLabel|emptyLabel';
const DATA_PROPS = 'label|title|header|heading|cta|optionHeader|nameHeader|descriptionHeader|statusLabel';
const propRe = (props: string) => new RegExp(`\\b(?:${props})\\s*[=:]\\s*\\{?\\s*(["'])([^"'\`{}$\\n]{3,120})\\1`, 'g');
const JSX_TEXT = />[ \t]*([A-Z][^<>{}\n]{2,120}?)[ \t]*</g;

const BRITISH =
  /\b(colour(s|ed|ing)?|grey(s)?|catalogue(s|d)?|organisation(s)?|licence(s|d)?|centre(s|d)?|centring|programme(s)?|labelled|labelling|behaviour(s)?|fulfilment|enrolment|cancelled|cancelling|summaris(e|es|ed|ing)|recognis(e|es|ed|able|ably)|emphasised|analyse|normalis(e|es|ing))\b/i;
const CONTRACTION = /\b(they|it|you|we)[’']ll\b|\b(don|doesn|isn|aren|can|won|wasn|didn|hasn|haven|couldn|shouldn|wouldn)[’']t\b/i;
const TOAST = /toast\.(?:success|info|error|warning)\((['`"])([^'`"\n]*?)\1/g;

/** Strings that are record data, not UI chrome: job titles, team and policy names. */
const ALLOW = new Set([
  'Data Scientist', 'Finance Analyst', 'HR Business Partner', 'HR Manager', 'Product Manager', 'Sales Rep',
  'Security Analyst', 'Support Lead', 'IT Operations', 'Security Governance', 'UX Designer', 'VP of Engineering',
  'VP, Internal Audit', 'Senior Reviewer', 'Access Reviewer',
]);

function titleCased(s: string): boolean {
  // Time zones (America/New_York) are identifiers, not copy.
  if (ALLOW.has(s) || s.includes('akiga') || /All Employees|Number\(|^[A-Z][a-z]+\/[A-Za-z_]+/.test(s)) return false;
  // Quoted names (“Report sections”) are references to a label elsewhere and keep its casing.
  const head = s.split('e.g.')[0].replace(/Governance Team/g, 'governance team').replace(/“[^”]*”/g, 'x');
  // Each sentence may start with a capital; after that, only proper nouns.
  return head.split(/[.?!:·]\s+/).some((sentence) => {
    const words = sentence.match(/[A-Za-z][A-Za-z']*/g) ?? [];
    return words
      .slice(1)
      .some((w) => /^[A-Z]/.test(w) && w !== w.toUpperCase() && !PROPER.has(w) && !/[a-z][A-Z]/.test(w));
  });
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

const problems: string[] = [];
for (const file of walk(ROOT)) {
  const isData = file.includes(`${join('src', 'data')}`);
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const t = line.trim();
    if (/^(\/\/|\*|\/\*|\{\/\*|import )/.test(t)) return;
    const where = `${relative(ROOT, file)}:${i + 1}`;
    for (const m of line.matchAll(propRe(isData ? DATA_PROPS : UI_PROPS))) {
      if (titleCased(m[2])) problems.push(`${where}  case  "${m[2]}"`);
    }
    if (!isData) {
      // A label on its own line between tags: <Button …>\n  Add Owners\n</Button>
      const prev = (lines[i - 1] ?? '').trimEnd();
      const next = (lines[i + 1] ?? '').trim();
      if (
        file.endsWith('.tsx') && prev.endsWith('>') && next.startsWith('<') &&
        t && !/[<>{}=;()]/.test(t) && (t.match(/[A-Za-z]+/g) ?? []).length >= 2 && titleCased(t)
      ) {
        problems.push(`${where}  case  "${t}"`);
      }
      for (const m of line.matchAll(JSX_TEXT)) {
        if ((m[1].match(/[A-Za-z]+/g) ?? []).length >= 2 && titleCased(m[1])) problems.push(`${where}  case  "${m[1]}"`);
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
console.log('  ✓ UI copy is sentence case, American English, contraction-free, and toasts are sentences.');
