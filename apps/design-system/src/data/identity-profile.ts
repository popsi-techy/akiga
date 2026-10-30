/**
 * HR attributes of a user identity that the directory seed does not carry — employee ID,
 * location, employee type, cost center and manager. They are what birthright eligibility
 * criteria read, and what a joiner's identity snapshot shows.
 *
 * Kept beside `seed.ts` rather than in it so the canonical directory rows stay one line each.
 * An identity with no entry here simply has none of these attributes — which is a real state
 * (HR sent no location), and eligibility reports it as "attribute missing", not "not eligible".
 */
import { userIdentities } from './seed';
import type { EligibilityAttributes } from './eligibility-criteria';
import { getCreatedIdentity } from './identity-create';

export interface IdentityProfile {
  employeeId: string;
  location?: string;
  employeeType?: string;
  costCenter?: string;
  /** User identity id of their manager. */
  managerId?: string;
  company?: string;
}

const PROFILES: Record<string, IdentityProfile> = {
  // Emily has no cost center: the HR feed left it empty, so a policy keyed on it cannot decide.
  'o-emily': { employeeId: 'EMP-1042', location: 'Bangalore', employeeType: 'Full-time', managerId: 'o-henry' },
  'o-liam': { employeeId: 'EMP-1001', location: 'New York', employeeType: 'Full-time', costCenter: 'CC-100', managerId: 'o-priya' },
  'o-daniel': { employeeId: 'EMP-2088', location: 'San Francisco', employeeType: 'Full-time', costCenter: 'CC-450', managerId: 'o-marcus' },
  'o-grace': { employeeId: 'EMP-3310', location: 'Remote', employeeType: 'Full-time', costCenter: 'CC-200', managerId: 'o-hana' },
  'o-sofia': { employeeId: 'EMP-1002', location: 'Berlin', employeeType: 'Full-time', costCenter: 'CC-900', managerId: 'o-marcus' },
  // A contractor in Compliance: no attached birthright policy covers her (WF-3098).
  'o-olivia': { employeeId: 'CTR-0417', location: 'Remote', employeeType: 'Contractor', costCenter: 'CC-200', managerId: 'o-hana' },
  // The rest of the workforce, so peer groups and the Overview read real attributes for everyone.
  'o-marcus': { employeeId: 'EMP-1007', location: 'New York', employeeType: 'Full-time', costCenter: 'CC-100', managerId: 'o-henry' },
  'o-frank': { employeeId: 'EMP-2014', location: 'Bangalore', employeeType: 'Full-time', costCenter: 'CC-310', managerId: 'o-priya' },
  'o-priya': { employeeId: 'EMP-1120', location: 'Bangalore', employeeType: 'Full-time', costCenter: 'CC-310', managerId: 'o-henry' },
  'o-bob': { employeeId: 'EMP-3002', location: 'London', employeeType: 'Full-time', costCenter: 'CC-450', managerId: 'o-hana' },
  'o-catherine': { employeeId: 'EMP-2230', location: 'New York', employeeType: 'Full-time', costCenter: 'CC-100', managerId: 'o-marcus' },
  'o-hana': { employeeId: 'EMP-3001', location: 'London', employeeType: 'Full-time', costCenter: 'CC-450' },
  'o-henry': { employeeId: 'EMP-1003', location: 'New York', employeeType: 'Full-time', costCenter: 'CC-100' },
  'o-nathan': { employeeId: 'EMP-2101', location: 'Bangalore', employeeType: 'Full-time', costCenter: 'CC-310', managerId: 'o-priya' },
};

export function identityProfile(id: string): IdentityProfile | null {
  // Everyone in the seed works for Acme Corp unless their profile says otherwise.
  if (PROFILES[id]) return { company: 'Acme Corp', ...PROFILES[id] };
  // Someone added by hand: their profile is what the form captured.
  const c = getCreatedIdentity(id);
  return c
    ? { employeeId: c.employeeId ?? '', location: c.location || undefined, employeeType: c.employeeType || undefined, managerId: c.managerId || undefined, company: c.company || undefined }
    : null;
}

/** Manager's display name and email, when the identity has one. */
export function identityManager(id: string): { id: string; name: string; email: string } | null {
  const managerId = identityProfile(id)?.managerId;
  const m = managerId ? userIdentities.find((u) => u.id === managerId) : undefined;
  return m ? { id: m.id, name: m.name, email: m.email } : null;
}

/**
 * Everything eligibility criteria can read about an identity, keyed by attribute. A missing
 * key means the identity has no value for it.
 */
export function eligibilityAttributesOf(id: string): EligibilityAttributes {
  const u = userIdentities.find((x) => x.id === id);
  const p = identityProfile(id);
  const attrs: EligibilityAttributes = { specificUser: id };
  if (u?.department) attrs.department = u.department;
  if (u?.jobTitle) attrs.jobTitle = u.jobTitle;
  if (p?.employeeId) attrs.employeeId = p.employeeId;
  if (p?.location) attrs.location = p.location;
  if (p?.employeeType) attrs.employeeType = p.employeeType;
  if (p?.costCenter) attrs.costCenter = p.costCenter;
  const manager = identityManager(id);
  if (manager) attrs.manager = manager.name;
  return attrs;
}
