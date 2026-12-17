/**
 * The access snapshot role mining reads: the directory's own active employees with their real
 * accounts, plus a generated workforce. Fourteen employees are too few for any pattern to repeat, and
 * adding two hundred to the directory would change every count in the product, so they live here only.
 * Generated from a fixed seed, so every run over the same scope finds the same roles.
 */
import { appAccounts, userIdentities } from './seed';

export interface MinedPerson {
  id: string;
  name: string;
  email: string;
  jobTitle: string;
  department: string;
  location: string;
  /** The person exists in the directory, so a screen can link to them. */
  inDirectory: boolean;
  entitlementIds: string[];
}

/** People with one job, and how likely each of them is to have each entitlement. */
interface Job {
  department: string;
  jobTitle: string;
  people: number;
  access: Record<string, number>;
}

const JOBS: Job[] = [
  { department: 'Engineering', jobTitle: 'Software Engineer', people: 34, access: { 'ent-gh-write': 0.97, 'ent-jira-contrib': 0.95, 'ent-aws-ro': 0.9, 'ent-flake-read': 0.12 } },
  { department: 'Engineering', jobTitle: 'DevOps Engineer', people: 11, access: { 'ent-aws-power': 1, 'ent-gh-maintain': 0.93, 'ent-jira-project': 0.9, 'ent-snow-fulfiller': 0.55 } },
  { department: 'Data', jobTitle: 'Data Analyst', people: 15, access: { 'ent-flake-read': 1, 'ent-sf-dc-user': 0.9, 'ent-jira-contrib': 0.85, 'ent-flake-sys': 0.2 } },
  { department: 'Finance', jobTitle: 'Accountant', people: 16, access: { 'ent-sap-journal': 0.97, 'ent-sap-report': 0.97, 'ent-ns-viewer': 0.92 } },
  { department: 'Finance', jobTitle: 'Accounts Payable Specialist', people: 10, access: { 'ent-sap-vendor': 1, 'ent-ns-ap': 1, 'ent-sap-pay': 0.9, 'ent-sap-journal': 0.82 } },
  { department: 'Sales', jobTitle: 'Account Executive', people: 30, access: { 'ent-sf-sales': 1, 'ent-zc-standard': 0.92, 'ent-zc-forecasts': 0.84 } },
  { department: 'Sales', jobTitle: 'Sales Manager', people: 8, access: { 'ent-sf-view-all': 0.95, 'ent-zc-sales-manager': 1, 'ent-zc-export': 0.9, 'ent-zc-forecasts': 0.7, 'ent-sf-sales': 0.6 } },
  { department: 'Customer Support', jobTitle: 'Support Agent', people: 24, access: { 'ent-sf-service': 1, 'ent-zc-support': 0.94, 'ent-snow-fulfiller': 0.9 } },
  { department: 'IT', jobTitle: 'IT Administrator', people: 9, access: { 'ent-entra-user-admin': 1, 'ent-okta-helpdesk': 0.95, 'ent-snow-change': 0.95, 'ent-snow-fulfiller': 0.9, 'ent-entra-helpdesk-admin': 0.6 } },
  { department: 'Marketing', jobTitle: 'Marketing Specialist', people: 13, access: { 'ent-adobe-user': 1, 'ent-sf-dc-specialist': 0.9, 'ent-zc-import': 0.82 } },
  { department: 'People', jobTitle: 'HR Specialist', people: 7, access: { 'ent-wday-admin': 0.95, 'ent-wday-comp': 0.95, 'ent-okta-report-admin': 0.85 } },
  // No shared pattern on purpose: these are the people mining cannot place.
  { department: 'Legal', jobTitle: 'Legal Counsel', people: 4, access: { 'ent-adobe-user': 0.5, 'ent-sap-report': 0.4, 'ent-okta-ro': 0.4 } },
  { department: 'Product', jobTitle: 'Product Manager', people: 5, access: { 'ent-jira-admin': 0.5, 'ent-sf-view-all': 0.4, 'ent-zc-read-only': 0.5, 'ent-oob-viewer': 0.5 } },
];

/** What nearly everyone has, whatever their job. */
const EVERYONE: Record<string, number> = { 'ent-entra-user': 1, 'ent-gw-user': 0.95, 'ent-wday-ess': 0.97 };
/** Access one person picked up that their colleagues do not have. */
const STRAY = ['ent-sf-tableau', 'ent-aws-ro', 'ent-oob-viewer', 'ent-flake-read', 'ent-zc-read-only', 'ent-okta-ro', 'ent-jira-contrib', 'ent-aws-power'];

const FIRST = ['Aarav', 'Amara', 'Anton', 'Beatriz', 'Caleb', 'Chloe', 'Dario', 'Elena', 'Ethan', 'Farah', 'Felix', 'Giulia', 'Hugo', 'Imani', 'Ines', 'Jonah', 'Kavya', 'Leila', 'Lucas', 'Maya', 'Noah', 'Omar', 'Petra', 'Rohan', 'Saanvi', 'Simon', 'Tara', 'Theo', 'Yuki', 'Zoe'];
const LAST = ['Abbott', 'Alvarez', 'Bauer', 'Castillo', 'Chandra', 'Dubois', 'Eriksen', 'Fischer', 'Gupta', 'Hughes', 'Ibrahim', 'Jansen', 'Kaur', 'Larsen', 'Mendes', 'Novak', 'Okafor', 'Park', 'Quinn', 'Rao', 'Santos', 'Tanaka', 'Usman', 'Varga', 'Walsh', 'Zhang'];
const LOCATIONS = ['New York Office', 'London Office', 'Bengaluru Office'];

/** A small seeded generator (mulberry32): the same numbers in the same order every time. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(): MinedPerson[] {
  const random = seeded(20261217);
  const out: MinedPerson[] = [];
  for (const job of JOBS) {
    for (let i = 0; i < job.people; i += 1) {
      const n = out.length;
      // Each round through the first names starts at a different last name, so full names stay unique.
      const first = FIRST[n % FIRST.length];
      const last = LAST[(n * 7 + Math.floor(n / FIRST.length)) % LAST.length];
      const held = [...Object.entries(EVERYONE), ...Object.entries(job.access)].filter(([, p]) => random() < p).map(([id]) => id);
      if (random() < 0.14) held.push(STRAY[Math.floor(random() * STRAY.length)]);
      out.push({
        id: `mp-${n + 1}`,
        name: `${first} ${last}`,
        email: `${first}.${last}@acme.com`.toLowerCase(),
        jobTitle: job.jobTitle,
        department: job.department,
        location: LOCATIONS[Math.floor(random() * LOCATIONS.length)],
        inDirectory: false,
        entitlementIds: [...new Set(held)],
      });
    }
  }
  return out;
}

const fromDirectory = (): MinedPerson[] =>
  userIdentities
    .filter((u) => u.kind === 'internal' && u.status === 'active')
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      jobTitle: u.jobTitle,
      department: u.department,
      location: '',
      inDirectory: true,
      entitlementIds: [...new Set(appAccounts.filter((a) => a.identityId === u.id).flatMap((a) => a.entitlementIds))],
    }));

let people: MinedPerson[] | undefined;

export function minedPopulation(): MinedPerson[] {
  people ??= [...fromDirectory(), ...generate()];
  return people;
}

export const minedPerson = (id: string) => minedPopulation().find((p) => p.id === id);
