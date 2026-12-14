/**
 * Links between entitlements of one application: nested entitlements and their dependencies.
 *
 * Two families, shown on two tabs of an entitlement:
 * - **Hierarchy** (`gives`): a parent and its child. Holders of the parent inherit the child: it
 *   is effective access for every account holding the parent, shown as Inherited, not Direct.
 * - **Dependencies**, which grant nothing and are checks:
 *   - `requires`, a **prerequisite**: the second must be assigned before the first. Assigning
 *     the first assigns it too, and adding it later assigns it to every holder of the first;
 *     revoking it while the first stays is flagged. Read from the other
 *     side it is **Required By**.
 *   - `together`, **paired with**: the two are assigned and revoked together. It has no direction.
 *
 * Every link is stored parent -> child (`parentId`, `childId`); for a dependency that is only the
 * order it was made in. Links never cross applications, never point at themselves and never
 * duplicate.
 *
 * Circular nesting (a parent nested back under its own child) is allowed, because connectors
 * import it from real systems, but it is never hidden: everything in the circle grants everything
 * else in it, so its members are neither parent nor child. The hierarchy draws them side by side
 * as one group, marked Circular, and an account holding any of them gets a finding.
 *
 * The whole feature is switched by General Settings > Linked Entitlements; off hides the links
 * and stops the checks, and links already saved are kept.
 */
import { getAppAccountDetail, listAppAccounts, listEntitlementRows, type AppAccountRow, type EntitlementRow } from '@/data/directory';
import { SNOWFLAKE_DB_ROLES } from '@/data/seed';
import { accountEntitlementAssignedAt } from '@/data/app-accounts-store';

export type LinkKind = 'gives' | 'requires' | 'together';

export interface EntitlementLink {
  id: string;
  parentId: string;
  childId: string;
  kind: LinkKind;
  createdAt: string;
}

/** Read "<parent> ___ <child>". */
export const LINK_LABEL: Record<LinkKind, string> = {
  gives: 'Parent Of',
  requires: 'Requires',
  together: 'Paired With',
};

export const LINK_HELP: Record<LinkKind, string> = {
  gives: 'Holders of the parent inherit the child. It shows as Inherited, not Direct.',
  requires: 'The prerequisite must be assigned first. Assigning this entitlement assigns its missing prerequisites with it.',
  together: 'The two are assigned and revoked together. Holding one without the other is flagged.',
};

/** What a dependency is to the entitlement it is read from. */
export type DependencyKind = 'requires' | 'requiredBy' | 'paired';

export const DEPENDENCY_LABEL: Record<DependencyKind, string> = {
  requires: 'Prerequisites',
  requiredBy: 'Required For',
  paired: 'Paired With',
};

export interface Dependency {
  link: EntitlementLink;
  entitlement: EntitlementRow;
  kind: DependencyKind;
}

// v9 pairs Collaborative Forecasts and API Enabled a second time. v8 adds the links behind Hana's 40 Salesforce entitlements. v7 gives System Administrator a parent, a role that requires it and a paired one. v6 adds the 1,000 Snowflake database roles under SYSADMIN. v2 adds the seeded Salesforce permission-set hierarchy, v3 Zoho CRM, v4 the CPQ Admin loop, v5 the Okta admin roles. A new
// key each time, so a browser that saved links under an older one starts from the full seed.
const KEY = 'iga.entitlement-links.v9';

const SEED: EntitlementLink[] = [
  // Snowflake: ACCOUNTADMIN holds SYSADMIN, and SYSADMIN holds 1,000 database roles. NGREEN is
  // assigned both, so SYSADMIN is also assigned directly and every database role is inherited twice.
  { id: 'lnk-flake-sys', parentId: 'ent-flake-acct', childId: 'ent-flake-sys', kind: 'gives', createdAt: '2026-11-25T09:00:00.000Z' },
  ...SNOWFLAKE_DB_ROLES.map((r, i): EntitlementLink => ({
    id: `lnk-flake-db-${i}`,
    parentId: 'ent-flake-sys',
    childId: r.id,
    kind: 'gives',
    createdAt: '2026-11-25T10:00:00.000Z',
  })),
  { id: 'lnk-aws-1', parentId: 'ent-aws-admin', childId: 'ent-aws-power', kind: 'gives', createdAt: '2026-09-02T10:00:00.000Z' },
  { id: 'lnk-aws-2', parentId: 'ent-aws-power', childId: 'ent-aws-ro', kind: 'gives', createdAt: '2026-09-02T10:05:00.000Z' },
  { id: 'lnk-gh-1', parentId: 'ent-gh-org-admin', childId: 'ent-gh-maintain', kind: 'gives', createdAt: '2026-09-04T09:00:00.000Z' },
  { id: 'lnk-gh-2', parentId: 'ent-gh-maintain', childId: 'ent-gh-write', kind: 'gives', createdAt: '2026-09-04T09:02:00.000Z' },
  { id: 'lnk-sf-1', parentId: 'ent-sf-admin', childId: 'ent-sf-sales', kind: 'gives', createdAt: '2026-09-08T14:00:00.000Z' },
  { id: 'lnk-sf-2', parentId: 'ent-sf-admin', childId: 'ent-sf-service', kind: 'gives', createdAt: '2026-09-08T14:01:00.000Z' },
  { id: 'lnk-okta-1', parentId: 'ent-okta-admin', childId: 'ent-okta-ro', kind: 'gives', createdAt: '2026-09-10T08:30:00.000Z' },
  { id: 'lnk-okta-2', parentId: 'ent-okta-admin', childId: 'ent-okta-app-admin', kind: 'gives', createdAt: '2026-09-10T08:31:00.000Z' },
  { id: 'lnk-okta-3', parentId: 'ent-okta-admin', childId: 'ent-okta-report-admin', kind: 'gives', createdAt: '2026-09-10T08:32:00.000Z' },
  { id: 'lnk-okta-4', parentId: 'ent-okta-org-admin', childId: 'ent-okta-group-admin', kind: 'gives', createdAt: '2026-09-10T08:33:00.000Z' },
  { id: 'lnk-okta-5', parentId: 'ent-okta-group-admin', childId: 'ent-okta-helpdesk', kind: 'gives', createdAt: '2026-09-10T08:34:00.000Z' },
  { id: 'lnk-okta-6', parentId: 'ent-okta-org-admin', childId: 'ent-okta-user', kind: 'gives', createdAt: '2026-09-10T08:35:00.000Z' },
  { id: 'lnk-sap-1', parentId: 'ent-sap-pay', childId: 'ent-sap-vendor', kind: 'requires', createdAt: '2026-09-12T11:00:00.000Z' },
  { id: 'lnk-sap-2', parentId: 'ent-sap-journal', childId: 'ent-sap-report', kind: 'together', createdAt: '2026-09-12T11:05:00.000Z' },
  // Salesforce permission sets: the deep, tangled hierarchy. Five levels from System Administrator
  // down to Chatter Free User; diamonds (Report Viewer and Chatter Free User are each reached by
  // two paths); a child with two parents (Data Cloud for Marketing Admin); and checks on top.
  { id: 'lnk-sfx-1', parentId: 'ent-sf-admin', childId: 'ent-sf-modify-all', kind: 'gives', createdAt: '2026-10-01T09:00:00.000Z' },
  { id: 'lnk-sfx-2', parentId: 'ent-sf-modify-all', childId: 'ent-sf-view-all', kind: 'gives', createdAt: '2026-10-02T09:00:00.000Z' },
  { id: 'lnk-sfx-3', parentId: 'ent-sf-view-all', childId: 'ent-sf-report-viewer', kind: 'gives', createdAt: '2026-10-03T09:00:00.000Z' },
  { id: 'lnk-sfx-4', parentId: 'ent-sf-admin', childId: 'ent-sf-dc-admin', kind: 'gives', createdAt: '2026-10-04T09:00:00.000Z' },
  { id: 'lnk-sfx-5', parentId: 'ent-sf-admin', childId: 'ent-sf-cpq-admin', kind: 'gives', createdAt: '2026-10-05T09:00:00.000Z' },
  { id: 'lnk-sfx-6', parentId: 'ent-sf-dc-admin', childId: 'ent-sf-dc-architect', kind: 'gives', createdAt: '2026-10-06T09:00:00.000Z' },
  { id: 'lnk-sfx-7', parentId: 'ent-sf-dc-architect', childId: 'ent-sf-dc-specialist', kind: 'gives', createdAt: '2026-10-07T09:00:00.000Z' },
  { id: 'lnk-sfx-8', parentId: 'ent-sf-dc-specialist', childId: 'ent-sf-dc-user', kind: 'gives', createdAt: '2026-10-08T09:00:00.000Z' },
  { id: 'lnk-sfx-9', parentId: 'ent-sf-dc-user', childId: 'ent-sf-chatter', kind: 'gives', createdAt: '2026-10-09T09:00:00.000Z' },
  { id: 'lnk-sfx-10', parentId: 'ent-sf-dc-admin', childId: 'ent-sf-dcm-admin', kind: 'gives', createdAt: '2026-10-10T09:00:00.000Z' },
  { id: 'lnk-sfx-11', parentId: 'ent-sf-mc-admin', childId: 'ent-sf-dcm-admin', kind: 'gives', createdAt: '2026-10-11T09:00:00.000Z' },
  { id: 'lnk-sfx-12', parentId: 'ent-sf-dcm-admin', childId: 'ent-sf-dcm-manager', kind: 'gives', createdAt: '2026-10-12T09:00:00.000Z' },
  { id: 'lnk-sfx-13', parentId: 'ent-sf-dcm-manager', childId: 'ent-sf-dcm-specialist', kind: 'gives', createdAt: '2026-10-13T09:00:00.000Z' },
  { id: 'lnk-sfx-14', parentId: 'ent-sf-dcm-specialist', childId: 'ent-sf-dcm-data-aware', kind: 'gives', createdAt: '2026-10-14T09:00:00.000Z' },
  { id: 'lnk-sfx-15', parentId: 'ent-sf-dcm-data-aware', childId: 'ent-sf-dc-user', kind: 'gives', createdAt: '2026-10-15T09:00:00.000Z' },
  { id: 'lnk-sfx-16', parentId: 'ent-sf-dcm-manager', childId: 'ent-sf-report-builder', kind: 'gives', createdAt: '2026-10-16T09:00:00.000Z' },
  { id: 'lnk-sfx-17', parentId: 'ent-sf-report-builder', childId: 'ent-sf-report-viewer', kind: 'gives', createdAt: '2026-10-17T09:00:00.000Z' },
  { id: 'lnk-sfx-18', parentId: 'ent-sf-mc-admin', childId: 'ent-sf-mc-user', kind: 'gives', createdAt: '2026-10-18T09:00:00.000Z' },
  { id: 'lnk-sfx-19', parentId: 'ent-sf-mc-user', childId: 'ent-sf-chatter', kind: 'gives', createdAt: '2026-10-19T09:00:00.000Z' },
  { id: 'lnk-sfx-20', parentId: 'ent-sf-cpq-admin', childId: 'ent-sf-cpq-user', kind: 'gives', createdAt: '2026-10-20T09:00:00.000Z' },
  { id: 'lnk-sfx-21', parentId: 'ent-sf-sales', childId: 'ent-sf-cpq-user', kind: 'gives', createdAt: '2026-10-21T09:00:00.000Z' },
  { id: 'lnk-sfx-22', parentId: 'ent-sf-sales', childId: 'ent-sf-report-viewer', kind: 'gives', createdAt: '2026-10-22T09:00:00.000Z' },
  { id: 'lnk-sfx-23', parentId: 'ent-sf-service', childId: 'ent-sf-chatter', kind: 'gives', createdAt: '2026-10-23T09:00:00.000Z' },
  { id: 'lnk-sfx-24', parentId: 'ent-sf-admin', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-10-24T09:00:00.000Z' },
  { id: 'lnk-sfx-25', parentId: 'ent-sf-dc-admin', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-10-25T09:00:00.000Z' },
  { id: 'lnk-sfx-26', parentId: 'ent-sf-mc-admin', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-10-26T09:00:00.000Z' },
  { id: 'lnk-sfx-27', parentId: 'ent-sf-modify-all', childId: 'ent-sf-api', kind: 'requires', createdAt: '2026-10-27T09:00:00.000Z' },
  { id: 'lnk-sfx-28', parentId: 'ent-sf-mc-user', childId: 'ent-sf-dc-user', kind: 'together', createdAt: '2026-10-28T09:00:00.000Z' },
  // Zoho CRM. Profiles bundle permissions: Administrator holds every risky one, the Sales Manager
  // profile the pipeline ones. Roles form the data-sharing hierarchy, where a role sees the records
  // of every role under it: CEO, then VP Sales, then Regional Sales Manager, then Sales
  // Representative, with Support Lead as a second branch. A manager role is only held with the
  // manager profile.
  // A loop, as a connector would import it: CPQ Admin was set to include System Administrator, which
  // already includes CPQ Admin. The two now grant each other, so they are peers.
  { id: 'lnk-sfx-loop', parentId: 'ent-sf-cpq-admin', childId: 'ent-sf-admin', kind: 'gives', createdAt: '2026-11-20T10:00:00.000Z' },
  // System Administrator then has every kind of link: a parent (Org Owner), a role that requires it
  // (Login As Any User), and one assigned and revoked with it (View Setup Audit Trail).
  { id: 'lnk-sfx-owner', parentId: 'ent-sf-org-owner', childId: 'ent-sf-admin', kind: 'gives', createdAt: '2026-11-21T10:00:00.000Z' },
  { id: 'lnk-sfx-login-as', parentId: 'ent-sf-login-as', childId: 'ent-sf-admin', kind: 'requires', createdAt: '2026-11-21T10:05:00.000Z' },
  { id: 'lnk-sfx-audit', parentId: 'ent-sf-admin', childId: 'ent-sf-audit-trail', kind: 'together', createdAt: '2026-11-21T10:10:00.000Z' },
  // Hana's spread: a three-way loop (Manage Flows, Experience Cloud Admin, Revenue Cloud Billing), a
  // prerequisite chain (Deploy, Author Apex, Sandbox), met and broken pairs, MFA missing for two
  // more, and children also assigned directly (Pipeline Inspection, Manage Territories, Reset User Passwords).
  { id: 'lnk-sfh-loop3-1', parentId: 'ent-sf-flow-admin', childId: 'ent-sf-experience', kind: 'gives', createdAt: '2026-12-01T09:00:00.000Z' },
  { id: 'lnk-sfh-loop3-2', parentId: 'ent-sf-experience', childId: 'ent-sf-billing', kind: 'gives', createdAt: '2026-12-01T09:01:00.000Z' },
  { id: 'lnk-sfh-loop3-3', parentId: 'ent-sf-billing', childId: 'ent-sf-flow-admin', kind: 'gives', createdAt: '2026-12-01T09:02:00.000Z' },
  { id: 'lnk-sfh-deploy', parentId: 'ent-sf-deploy', childId: 'ent-sf-apex-author', kind: 'requires', createdAt: '2026-12-01T09:03:00.000Z' },
  { id: 'lnk-sfh-apex', parentId: 'ent-sf-apex-author', childId: 'ent-sf-sandbox', kind: 'requires', createdAt: '2026-12-01T09:04:00.000Z' },
  { id: 'lnk-sfh-loader', parentId: 'ent-sf-data-loader', childId: 'ent-sf-api', kind: 'requires', createdAt: '2026-12-01T09:05:00.000Z' },
  { id: 'lnk-sfh-export', parentId: 'ent-sf-export-weekly', childId: 'ent-sf-data-loader', kind: 'requires', createdAt: '2026-12-01T09:06:00.000Z' },
  { id: 'lnk-sfh-enc-shield', parentId: 'ent-sf-encryption', childId: 'ent-sf-shield', kind: 'requires', createdAt: '2026-12-01T09:07:00.000Z' },
  { id: 'lnk-sfh-enc-mfa', parentId: 'ent-sf-encryption', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-12-01T09:08:00.000Z' },
  { id: 'lnk-sfh-apps-mfa', parentId: 'ent-sf-connected-apps', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-12-01T09:09:00.000Z' },
  { id: 'lnk-sfh-psa', parentId: 'ent-sf-perm-set-assign', childId: 'ent-sf-manage-users', kind: 'requires', createdAt: '2026-12-01T09:10:00.000Z' },
  { id: 'lnk-sfh-reset', parentId: 'ent-sf-reset-pw', childId: 'ent-sf-manage-users', kind: 'requires', createdAt: '2026-12-01T09:11:00.000Z' },
  { id: 'lnk-sfh-omni', parentId: 'ent-sf-omni', childId: 'ent-sf-knowledge', kind: 'together', createdAt: '2026-12-01T09:12:00.000Z' },
  { id: 'lnk-sfh-forecast', parentId: 'ent-sf-forecast', childId: 'ent-sf-pipeline', kind: 'together', createdAt: '2026-12-01T09:13:00.000Z' },
  { id: 'lnk-sfh-fs', parentId: 'ent-sf-field-service', childId: 'ent-sf-fs-mobile', kind: 'together', createdAt: '2026-12-01T09:14:00.000Z' },
  { id: 'lnk-sfh-tableau-1', parentId: 'ent-sf-tableau', childId: 'ent-sf-einstein', kind: 'gives', createdAt: '2026-12-01T09:15:00.000Z' },
  { id: 'lnk-sfh-tableau-2', parentId: 'ent-sf-tableau', childId: 'ent-sf-pipeline', kind: 'gives', createdAt: '2026-12-01T09:16:00.000Z' },
  { id: 'lnk-sfh-sharing', parentId: 'ent-sf-sharing', childId: 'ent-sf-territory', kind: 'gives', createdAt: '2026-12-01T09:17:00.000Z' },
  { id: 'lnk-sfh-users', parentId: 'ent-sf-manage-users', childId: 'ent-sf-reset-pw', kind: 'gives', createdAt: '2026-12-01T09:18:00.000Z' },
  // Two pairs on one entitlement, and a pair on top of two prerequisites.
  { id: 'lnk-sfh-forecast-2', parentId: 'ent-sf-forecast', childId: 'ent-sf-einstein', kind: 'together', createdAt: '2026-12-02T09:00:00.000Z' },
  { id: 'lnk-sfh-api-shield', parentId: 'ent-sf-api', childId: 'ent-sf-shield', kind: 'together', createdAt: '2026-12-02T09:01:00.000Z' },
  { id: 'lnk-zc-1', parentId: 'ent-zc-admin', childId: 'ent-zc-manage-users', kind: 'gives', createdAt: '2026-11-03T09:00:00.000Z' },
  { id: 'lnk-zc-2', parentId: 'ent-zc-admin', childId: 'ent-zc-mass-delete', kind: 'gives', createdAt: '2026-11-03T09:01:00.000Z' },
  { id: 'lnk-zc-3', parentId: 'ent-zc-admin', childId: 'ent-zc-export', kind: 'gives', createdAt: '2026-11-03T09:02:00.000Z' },
  { id: 'lnk-zc-4', parentId: 'ent-zc-admin', childId: 'ent-zc-import', kind: 'gives', createdAt: '2026-11-03T09:03:00.000Z' },
  { id: 'lnk-zc-5', parentId: 'ent-zc-admin', childId: 'ent-zc-forecasts', kind: 'gives', createdAt: '2026-11-03T09:04:00.000Z' },
  { id: 'lnk-zc-6', parentId: 'ent-zc-sales-manager', childId: 'ent-zc-export', kind: 'gives', createdAt: '2026-11-03T09:05:00.000Z' },
  { id: 'lnk-zc-7', parentId: 'ent-zc-sales-manager', childId: 'ent-zc-import', kind: 'gives', createdAt: '2026-11-03T09:06:00.000Z' },
  { id: 'lnk-zc-8', parentId: 'ent-zc-sales-manager', childId: 'ent-zc-forecasts', kind: 'gives', createdAt: '2026-11-03T09:07:00.000Z' },
  { id: 'lnk-zc-9', parentId: 'ent-zc-role-ceo', childId: 'ent-zc-role-vp-sales', kind: 'gives', createdAt: '2026-11-04T09:00:00.000Z' },
  { id: 'lnk-zc-10', parentId: 'ent-zc-role-vp-sales', childId: 'ent-zc-role-rsm', kind: 'gives', createdAt: '2026-11-04T09:01:00.000Z' },
  { id: 'lnk-zc-11', parentId: 'ent-zc-role-rsm', childId: 'ent-zc-role-rep', kind: 'gives', createdAt: '2026-11-04T09:02:00.000Z' },
  { id: 'lnk-zc-12', parentId: 'ent-zc-role-ceo', childId: 'ent-zc-role-support', kind: 'gives', createdAt: '2026-11-04T09:03:00.000Z' },
  { id: 'lnk-zc-13', parentId: 'ent-zc-role-rsm', childId: 'ent-zc-sales-manager', kind: 'requires', createdAt: '2026-11-04T09:04:00.000Z' },
];

function read(): EntitlementLink[] {
  if (typeof window === 'undefined') return SEED;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as EntitlementLink[]) : SEED;
  } catch {
    return SEED;
  }
}

function write(links: EntitlementLink[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(links));
  } catch {
    /* storage blocked: the change lasts until the page is left */
  }
}

export const listLinks = (): EntitlementLink[] => read();

const entById = () => new Map(listEntitlementRows().map((e) => [e.id, e]));

export interface LinkedEntitlement {
  link: EntitlementLink;
  entitlement: EntitlementRow;
}

/** The direct parents (links into it) and children (links out of it) of one entitlement. */
export function linksOf(id: string): { parents: LinkedEntitlement[]; children: LinkedEntitlement[] } {
  const ents = entById();
  const links = read();
  const pick = (l: EntitlementLink, other: string) => {
    const entitlement = ents.get(other);
    return entitlement ? [{ link: l, entitlement }] : [];
  };
  return {
    parents: links.filter((l) => l.childId === id).flatMap((l) => pick(l, l.parentId)),
    children: links.filter((l) => l.parentId === id).flatMap((l) => pick(l, l.childId)),
  };
}

/** The prerequisites and paired entitlements of one entitlement, read from its side. */
export function dependenciesOf(id: string): Dependency[] {
  const ents = entById();
  return read().flatMap((l) => {
    if (l.kind === 'gives' || (l.parentId !== id && l.childId !== id)) return [];
    const entitlement = ents.get(l.parentId === id ? l.childId : l.parentId);
    if (!entitlement) return [];
    const kind: DependencyKind = l.kind === 'together' ? 'paired' : l.parentId === id ? 'requires' : 'requiredBy';
    return [{ link: l, entitlement, kind }];
  });
}

/**
 * Parent -> child adjacency, both ways, built once per link list. Walks read it instead of scanning
 * every link at every step: with a thousand children under one parent, the scan made the
 * hierarchy and its circular check quadratic.
 */
const adjacencyCache = new WeakMap<EntitlementLink[], { down: Map<string, string[]>; up: Map<string, string[]> }>();
function adjacency(links: EntitlementLink[]) {
  let a = adjacencyCache.get(links);
  if (!a) {
    const down = new Map<string, string[]>();
    const up = new Map<string, string[]>();
    for (const l of links) {
      if (l.kind !== 'gives') continue;
      (down.get(l.parentId) ?? down.set(l.parentId, []).get(l.parentId)!).push(l.childId);
      (up.get(l.childId) ?? up.set(l.childId, []).get(l.childId)!).push(l.parentId);
    }
    a = { down, up };
    adjacencyCache.set(links, a);
  }
  return a;
}

/** Every entitlement reachable from `from` along parent -> child links (`down`) or child -> parent (`up`), itself excluded. */
function reachSet(links: EntitlementLink[], from: string, dir: 'down' | 'up'): Set<string> {
  const next = adjacency(links)[dir];
  const seen = new Set<string>();
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const n of next.get(cur) ?? []) {
      if (seen.has(n)) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  seen.delete(from);
  return seen;
}

/** Whether `to` is reachable from `from` along parent -> child links. */
function reaches(links: EntitlementLink[], from: string, to: string): boolean {
  return from === to || reachSet(links, from, 'down').has(to);
}

/** Why a link cannot be made, or null when it can. */
export function linkProblem(parentId: string, childId: string, kind: LinkKind): string | null {
  if (parentId === childId) return 'An entitlement cannot be linked to itself.';
  const ents = entById();
  const p = ents.get(parentId);
  const c = ents.get(childId);
  if (!p || !c) return 'Select an entitlement.';
  if (p.applicationId !== c.applicationId) return 'Links are only between entitlements of the same application.';
  const links = read();
  if (links.some((l) => l.parentId === parentId && l.childId === childId)) return `${p.name} and ${c.name} are already linked.`;
  // The reverse of an existing link is only a loop of grants; anything else would be two
  // contradicting links between one pair.
  const reverse = links.find((l) => l.parentId === childId && l.childId === parentId);
  if (reverse && !(reverse.kind === 'gives' && kind === 'gives')) return `${p.name} and ${c.name} are already linked.`;
  // In a circle, holding either always gives the other, so a prerequisite between them could never
  // be unmet: it would have no effect.
  if (kind === 'requires' && loopGroupOf(parentId, links).includes(childId))
    return `${p.name} and ${c.name} are in a circular link, so holding either always gives the other. A prerequisite between them has no effect.`;
  return null;
}

/**
 * A prerequisite between two members of one circle. It cannot be added that way, but a circle can
 * form after it (a sync brings new nesting), and then it has no effect until the circle is broken.
 */
export function isRedundantPrerequisite(l: EntitlementLink, links: EntitlementLink[] = read()): boolean {
  return l.kind === 'requires' && loopGroupOf(l.parentId, links).includes(l.childId);
}

/** What a link that can be made will also do: close a loop of grants. Null when it does not. */
export function linkWarning(parentId: string, childId: string, kind: LinkKind): string | null {
  if (kind !== 'gives' || !reaches(read(), childId, parentId)) return null;
  const ents = entById();
  const p = ents.get(parentId)?.name ?? parentId;
  const c = ents.get(childId)?.name ?? childId;
  return `${c} is already a parent of ${p}, so this makes circular nesting: each will grant the other. App accounts that hold either get a finding.`;
}

/**
 * The entitlements in circular nesting with this one, itself included, or just itself when there is
 * none. Every member reaches every other along parent -> child links.
 */
/** Every entitlement that passes `id` on, at any depth (its ancestors through Parent Of links). */
export function ancestorsOf(id: string, links: EntitlementLink[] = read()): string[] {
  return [...reachSet(links, id, 'up')];
}

export function loopGroupOf(id: string, links: EntitlementLink[] = read()): string[] {
  // In the circle = reachable going down AND going up.
  const down = reachSet(links, id, 'down');
  const up = reachSet(links, id, 'up');
  return [id, ...[...down].filter((m) => up.has(m))];
}

export function addLink(parentId: string, childId: string, kind: LinkKind): EntitlementLink {
  const link: EntitlementLink = {
    id: `lnk-${Date.now().toString(36)}`,
    parentId,
    childId,
    kind,
    createdAt: new Date().toISOString(),
  };
  write([...read(), link]);
  return link;
}

export function removeLink(id: string) {
  write(read().filter((l) => l.id !== id));
}

/** The entitlements reached up through parents or down through children, at any depth. */
function hierarchySides(id: string): { parents: Set<string>; children: Set<string> } {
  const links = read().filter((l) => l.kind === 'gives');
  const walkSide = (down: boolean) => {
    const seen = new Set<string>([id]);
    const queue = [id];
    while (queue.length) {
      const cur = queue.shift() as string;
      for (const l of links) {
        const other = down ? (l.parentId === cur ? l.childId : null) : l.childId === cur ? l.parentId : null;
        if (other && !seen.has(other)) {
          seen.add(other);
          queue.push(other);
        }
      }
    }
    seen.delete(id);
    return seen;
  };
  return { parents: walkSide(false), children: walkSide(true) };
}

export interface LinkCounts {
  parents: number;
  children: number;
  prerequisites: number;
  requiredFor: number;
  paired: number;
  /** Entitlements in a circular link with this one: each is a parent of the other. Not counted as parents or children. */
  circular: number;
  /** Distinct entitlements across all six: a circular member counts once, not as parent and child. */
  total: number;
}

/** The counts on the Linked Entitlements rail and Overview card, the same rows the sections list. */
export function linkCounts(id: string): LinkCounts {
  const { parents, children } = hierarchySides(id);
  const peers = loopGroupOf(id).filter((m) => m !== id);
  for (const m of peers) {
    parents.delete(m);
    children.delete(m);
  }
  const deps = dependenciesOf(id);
  const all = new Set([...parents, ...children, ...peers, ...deps.map((d) => d.entitlement.id)]);
  return {
    parents: parents.size,
    children: children.size,
    prerequisites: deps.filter((d) => d.kind === 'requires').length,
    requiredFor: deps.filter((d) => d.kind === 'requiredBy').length,
    paired: deps.filter((d) => d.kind === 'paired').length,
    circular: peers.length,
    total: all.size,
  };
}

/** Every entitlement nested with this one, as a parent or child, at any depth: the hierarchy's size. */
export function hierarchySize(id: string): number {
  // Down through children and up through parents, never sideways: a child's other parent is not
  // in this entitlement's hierarchy. The same entitlements the Hierarchy list shows.
  const links = read().filter((l) => l.kind === 'gives');
  const seen = new Set<string>([id]);
  for (const down of [true, false]) {
    const queue = [id];
    const visited = new Set<string>([id]);
    while (queue.length) {
      const cur = queue.shift() as string;
      for (const l of links) {
        const other = down ? (l.parentId === cur ? l.childId : null) : l.childId === cur ? l.parentId : null;
        if (other && !visited.has(other)) {
          visited.add(other);
          seen.add(other);
          queue.push(other);
        }
      }
    }
  }
  return seen.size - 1;
}

// ---- Inherited access ------------------------------------------------------------

export interface InheritedEntry {
  entitlement: EntitlementRow;
  /** The entitlements between the parent and this one, in order. Empty when it is a direct child. */
  via: EntitlementRow[];
  /** The account also holds it as a direct assignment, so removing the parent does not take it away. */
  alsoDirect: boolean;
  /** Other assigned entitlements that also pass it on, so removing this parent alone does not take it away. */
  alsoThrough: EntitlementRow[];
  /** It is in a circular link with the parent: each passes the other on. */
  circular: boolean;
}

/**
 * Everything holders of `parentId` inherit, at any depth, each with its shortest path. For an app
 * account, `assignedIds` are its direct assignments: they mark what it also holds directly or
 * also inherits through another of them.
 */
export function inheritedFrom(parentId: string, assignedIds: string[] = [], links: EntitlementLink[] = read()): InheritedEntry[] {
  const ents = entById();
  const down = adjacency(links).down;
  const assigned = new Set(assignedIds);
  const others = assignedIds.filter((a) => a !== parentId).map((a) => ({ id: a, reach: reachSet(links, a, 'down') }));
  const backUp = reachSet(links, parentId, 'up');
  const out: InheritedEntry[] = [];
  const seen = new Set<string>([parentId]);
  const queue: string[][] = [[parentId]];
  while (queue.length) {
    const path = queue.shift() as string[];
    for (const childId of down.get(path[path.length - 1]) ?? []) {
      if (seen.has(childId)) continue;
      seen.add(childId);
      const child = ents.get(childId);
      if (!child) continue;
      out.push({
        entitlement: child,
        via: path.slice(1).map((id) => ents.get(id)).filter(Boolean) as EntitlementRow[],
        alsoDirect: assigned.has(childId),
        alsoThrough: others.filter((o) => o.reach.has(childId)).map((o) => ents.get(o.id)).filter(Boolean) as EntitlementRow[],
        circular: backUp.has(childId),
      });
      queue.push([...path, childId]);
    }
  }
  return out;
}

/**
 * What an app account loses when one of its assignments is removed: what it inherits only through
 * that one. Anything it also holds directly, or also inherits through another assignment, stays.
 */
export function lostOnRemove(assignedIds: string[], removedId: string): EntitlementRow[] {
  return inheritedFrom(removedId, assignedIds)
    .filter((e) => !e.alsoDirect && e.alsoThrough.length === 0 && !e.circular)
    .map((e) => e.entitlement);
}

// ---- Effective access ------------------------------------------------------------

export interface EffectiveEntry {
  entitlement: EntitlementRow;
  how: 'direct' | 'link';
  /** For access through links: the chain from the directly held entitlement, ending with this one. */
  path: EntitlementRow[];
}

/**
 * Everything an account holds: its directly assigned entitlements, then every entitlement it
 * inherits through them, at any depth, each with the shortest chain that grants it.
 * A directly held entitlement is listed as direct even when a link would also grant it.
 */
export function effectiveAccess(accountId: string): EffectiveEntry[] {
  const detail = getAppAccountDetail(accountId);
  if (!detail) return [];
  const ents = entById();
  const links = read().filter((l) => l.kind === 'gives');
  const direct = detail.entitlements;
  const out: EffectiveEntry[] = direct.map((e) => ({ entitlement: e, how: 'direct', path: [e] }));
  const seen = new Set(direct.map((e) => e.id));
  const queue: EntitlementRow[][] = direct.map((e) => [e]);
  while (queue.length) {
    const path = queue.shift() as EntitlementRow[];
    const tail = path[path.length - 1];
    for (const l of links) {
      if (l.parentId !== tail.id || seen.has(l.childId)) continue;
      const child = ents.get(l.childId);
      if (!child) continue;
      seen.add(child.id);
      const next = [...path, child];
      out.push({ entitlement: child, how: 'link', path: next });
      queue.push(next);
    }
  }
  return out;
}

// ---- Checks ------------------------------------------------------------------------

/**
 * What the links say about an account's entitlements: a held entitlement without its prerequisite,
 * one of a paired couple held alone, or circular nesting. Read by the account's
 * Effective Access tab, so the problem shows where the access is.
 */
export function linkFindings(accountId: string): string[] {
  const detail = getAppAccountDetail(accountId);
  if (!detail) return [];
  const held = new Set(effectiveAccess(accountId).map((e) => e.entitlement.id));
  const ents = entById();
  const name = (id: string) => ents.get(id)?.name ?? id;
  const out: string[] = [];
  const links = read();
  // A loop grants every member to whoever holds one, so it is named once per loop.
  const named = new Set<string>();
  for (const id of held) {
    if (named.has(id)) continue;
    const group = loopGroupOf(id, links);
    group.forEach((m) => named.add(m));
    if (group.length > 1)
      out.push(`${group.map(name).join(' and ')} are in circular nesting, so holding any of them gives all of them.`);
  }
  for (const l of links) {
    if (l.kind === 'requires' && held.has(l.parentId) && !held.has(l.childId))
      out.push(`${name(l.parentId)} requires ${name(l.childId)}, which this app account does not hold.`);
    if (l.kind === 'together' && held.has(l.parentId) !== held.has(l.childId)) {
      const [has, missing] = held.has(l.parentId) ? [l.parentId, l.childId] : [l.childId, l.parentId];
      out.push(`${name(has)} is paired with ${name(missing)}, which this app account does not hold.`);
    }
  }
  return out;
}

// ---- Removal warnings ------------------------------------------------------------

export type RemovalWarningKind = 'prerequisite' | 'paired' | 'circular' | 'inherited';

export interface RemovalWarning {
  kind: RemovalWarningKind;
  /** The entitlement being removed. */
  removedId: string;
  /** The linked entitlement the warning is about. */
  otherId: string;
  otherName: string;
  text: string;
}

/**
 * How removing `removedIds` from an account runs into its links, checked against what the account
 * still holds afterwards (its other assignments and everything they pass on):
 * - prerequisite: an entitlement it keeps requires a removed one, and is then flagged;
 * - paired: a removed one is paired with one it keeps, which is then held alone;
 * - circular / inherited: another assignment still passes the removed one on, so the account
 *   keeps the access anyway.
 */
export function removalWarnings(removedIds: string[], assignedIds: string[], links: EntitlementLink[] = read()): RemovalWarning[] {
  const ents = entById();
  const name = (id: string) => ents.get(id)?.name ?? id;
  const removed = new Set(removedIds);
  const remaining = assignedIds.filter((a) => !removed.has(a));
  const heldAfter = new Set(remaining);
  for (const r of remaining) reachSet(links, r, 'down').forEach((d) => heldAfter.add(d));
  const out: RemovalWarning[] = [];
  for (const r of removedIds) {
    const R = name(r);
    const loop = loopGroupOf(r, links);
    for (const m of loop.filter((x) => x !== r && heldAfter.has(x)))
      out.push({ kind: 'circular', removedId: r, otherId: m, otherName: name(m), text: `${R} is in circular nesting with ${name(m)}, so the account keeps ${R} through it.` });
    for (const a of reachSet(links, r, 'up'))
      if (remaining.includes(a) && !loop.includes(a))
        out.push({ kind: 'inherited', removedId: r, otherId: a, otherName: name(a), text: `${name(a)} passes ${R} on, so the account keeps ${R}.` });
    if (heldAfter.has(r)) continue;
    for (const l of links) {
      if (l.kind === 'requires' && l.childId === r && heldAfter.has(l.parentId))
        out.push({ kind: 'prerequisite', removedId: r, otherId: l.parentId, otherName: name(l.parentId), text: `${name(l.parentId)} requires ${R}. Without it, ${name(l.parentId)} is flagged as missing a prerequisite.` });
      if (l.kind === 'together' && (l.parentId === r || l.childId === r)) {
        const o = l.parentId === r ? l.childId : l.parentId;
        if (heldAfter.has(o)) out.push({ kind: 'paired', removedId: r, otherId: o, otherName: name(o), text: `${R} is paired with ${name(o)}, which stays. ${name(o)} is then flagged as held without its pair.` });
      }
    }
  }
  return out;
}

export type CompulsoryKind = 'prerequisite' | 'paired' | 'circular';

export interface CompulsoryRemoval {
  id: string;
  name: string;
  kind: CompulsoryKind;
  /** The entitlement (being removed) that pulls this one along. */
  becauseName: string;
}

/**
 * Prerequisite, paired and circular links bind entitlements together: removing one means the
 * others the account is assigned go too. Followed transitively (Sandbox Access takes Author Apex,
 * which takes Deploy Change Sets). Only assignments are returned, since only they can be removed.
 */
export function compulsoryRemovals(removedIds: string[], assignedIds: string[], links: EntitlementLink[] = read()): CompulsoryRemoval[] {
  const ents = entById();
  const name = (id: string) => ents.get(id)?.name ?? id;
  const assigned = new Set(assignedIds);
  const taken = new Set(removedIds);
  const out: CompulsoryRemoval[] = [];
  const queue = [...removedIds];
  const add = (id: string, kind: CompulsoryKind, because: string) => {
    if (!assigned.has(id) || taken.has(id)) return;
    taken.add(id);
    out.push({ id, name: name(id), kind, becauseName: name(because) });
    queue.push(id);
  };
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const m of loopGroupOf(cur, links)) if (m !== cur) add(m, 'circular', cur);
    for (const l of links) {
      if (l.kind === 'requires' && l.childId === cur) add(l.parentId, 'prerequisite', cur);
      if (l.kind === 'together' && l.parentId === cur) add(l.childId, 'paired', cur);
      if (l.kind === 'together' && l.childId === cur) add(l.parentId, 'paired', cur);
    }
  }
  return out;
}

// ---- Assignment impact ------------------------------------------------------------

export interface AssignmentImpact {
  /** What the account will inherit through the picks that it does not hold today, and from which pick. */
  inherited: { entitlement: EntitlementRow; from: EntitlementRow; via: EntitlementRow[]; circular: boolean }[];
  /** Prerequisites (at any depth) the account would lack, and what requires each. */
  prerequisites: { entitlement: EntitlementRow; requiredBy: EntitlementRow }[];
  /** Pairs the account would hold one side of. */
  paired: { entitlement: EntitlementRow; pairedWith: EntitlementRow }[];
  /** Picks in circular nesting, each with the others in its circle. */
  circular: { entitlement: EntitlementRow; with: EntitlementRow[] }[];
}

/**
 * What assigning `pickedIds` to an account that holds `assignedIds` brings with it, so the assign
 * flow can say so before it happens: what comes with the picks through their links, and the
 * prerequisites and pairs the account would be missing. A prerequisite of a prerequisite counts
 * too, since adding the first would only raise the next check.
 */
export function assignmentImpact(pickedIds: string[], assignedIds: string[]): AssignmentImpact {
  const ents = entById();
  const links = read();
  const gives = links.filter((l) => l.kind === 'gives');
  const heldNow = new Set(assignedIds);
  for (const a of assignedIds) for (const e of inheritedFrom(a, [], gives)) heldNow.add(e.entitlement.id);

  const inherited: AssignmentImpact['inherited'] = [];
  const willHold = new Set([...heldNow, ...pickedIds]);
  for (const p of pickedIds) {
    const from = ents.get(p);
    if (!from) continue;
    for (const e of inheritedFrom(p, [], gives)) {
      if (willHold.has(e.entitlement.id)) continue;
      willHold.add(e.entitlement.id);
      inherited.push({ entitlement: e.entitlement, from, via: e.via, circular: e.circular });
    }
  }

  const prerequisites: AssignmentImpact['prerequisites'] = [];
  const paired: AssignmentImpact['paired'] = [];
  const queue = [...willHold].filter((id) => !heldNow.has(id));
  const seen = new Set(queue);
  while (queue.length) {
    const id = queue.shift() as string;
    for (const l of links) {
      if (l.kind === 'requires' && l.parentId === id && !willHold.has(l.childId)) {
        const e = ents.get(l.childId);
        const by = ents.get(id);
        if (!e || !by) continue;
        willHold.add(e.id);
        prerequisites.push({ entitlement: e, requiredBy: by });
        if (!seen.has(e.id)) {
          seen.add(e.id);
          queue.push(e.id);
        }
      }
      if (l.kind === 'together' && (l.parentId === id || l.childId === id)) {
        const other = l.parentId === id ? l.childId : l.parentId;
        if (willHold.has(other)) continue;
        const e = ents.get(other);
        const by = ents.get(id);
        if (!e || !by) continue;
        willHold.add(e.id);
        paired.push({ entitlement: e, pairedWith: by });
      }
    }
  }

  const circular: AssignmentImpact['circular'] = [];
  for (const p of pickedIds) {
    const group = loopGroupOf(p, links).filter((m) => m !== p);
    const e = ents.get(p);
    if (e && group.length) circular.push({ entitlement: e, with: group.map((m) => ents.get(m)).filter(Boolean) as EntitlementRow[] });
  }
  return { inherited, prerequisites, paired, circular };
}

/** True when an assignment brings nothing with it worth a word before it happens. */
export const impactIsEmpty = (i: AssignmentImpact) => !i.inherited.length && !i.prerequisites.length && !i.paired.length && !i.circular.length;

// ---- Prerequisite backfill ---------------------------------------------------------

export interface PrerequisiteGap {
  account: AppAccountRow;
  /** How the account holds the entitlement: assigned, or inherited through a parent. Absent when the gap comes from removing a link. */
  holds?: 'direct' | 'inherited';
  /** What it must be assigned: the new prerequisites it lacks, and any prerequisite those require. */
  missing: EntitlementRow[];
}

/**
 * Accounts that already hold `entitlementId` (assigned, or inherited) and lack one of the
 * prerequisites about to be added to it. A prerequisite is compulsory, so adding one assigns it to
 * every such account; this is the list the confirm dialog shows first.
 */
export function prerequisiteGaps(entitlementId: string, prerequisiteIds: string[]): PrerequisiteGap[] {
  const out: PrerequisiteGap[] = [];
  for (const account of listAppAccounts()) {
    const access = effectiveAccess(account.id);
    const entry = access.find((e) => e.entitlement.id === entitlementId);
    if (!entry) continue;
    const held = new Set(access.map((e) => e.entitlement.id));
    const lacking = prerequisiteIds.filter((id) => !held.has(id));
    if (!lacking.length) continue;
    const direct = access.filter((e) => e.how === 'direct').map((e) => e.entitlement.id);
    const nested = assignmentImpact(lacking, direct).prerequisites.map((x) => x.entitlement);
    const ents = entById();
    const missing = [...lacking.map((id) => ents.get(id)).filter(Boolean), ...nested] as EntitlementRow[];
    out.push({ account, holds: entry.how === 'direct' ? 'direct' : 'inherited', missing: [...new Map(missing.map((m) => [m.id, m])).values()] });
  }
  return out;
}

/** Every entitlement an account with these direct assignments holds, through the given links. */
function heldThrough(direct: string[], links: EntitlementLink[]): Set<string> {
  const held = new Set(direct);
  for (const d of direct) for (const r of reachSet(links, d, 'down')) held.add(r);
  return held;
}

/**
 * Removing a parent link can take away a prerequisite an account held only through it, most often
 * when a circle is broken. A prerequisite is compulsory, so those accounts must be assigned it
 * directly; this lists them, and what each must be assigned, before the link goes.
 */
export function prerequisiteGapsOnRemove(linkId: string): PrerequisiteGap[] {
  const before = read();
  const removed = before.find((l) => l.id === linkId);
  if (!removed || removed.kind !== 'gives') return [];
  const after = before.filter((l) => l.id !== linkId);
  const requires = after.filter((l) => l.kind === 'requires');
  if (!requires.length) return [];
  const ents = entById();
  const out: PrerequisiteGap[] = [];
  for (const account of listAppAccounts()) {
    const direct = getAppAccountDetail(account.id)?.entitlements.map((e) => e.id) ?? [];
    const was = heldThrough(direct, before);
    const now = heldThrough(direct, after);
    const missing = requires
      .filter((r) => now.has(r.parentId) && !now.has(r.childId) && was.has(r.childId))
      .map((r) => ents.get(r.childId))
      .filter(Boolean) as EntitlementRow[];
    if (missing.length) out.push({ account, missing: [...new Map(missing.map((m) => [m.id, m])).values()] });
  }
  return out;
}
