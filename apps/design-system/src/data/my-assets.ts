/**
 * My Assets — the access the signed-in end user holds, read from the shared seed.
 *
 * Applications and entitlements come from the user's app accounts; technical and
 * business roles from the roles they are a member of. One prototype user stands in
 * for "me" so the end-user console has something to show.
 */
import { fromToday } from './demo-dates';
import { appAccounts, businessRoles, catalogApps, technicalRoles } from './seed';

/** The end user this console is signed in as (prototype). */
export const CURRENT_USER_ID = 'o-bob';

export interface MyApplication {
  id: string;
  name: string;
  description: string;
  entitlementCount: number;
  /** When the access lapses, ISO — or null for standing access with no expiry. */
  accessTill: string | null;
}
export interface MyEntitlement {
  id: string;
  name: string;
  application: string;
  applicationId: string;
  risk: number;
  accessTill: string | null;
}
export interface MyRole {
  id: string;
  name: string;
  description: string;
  risk: number;
  accessTill: string | null;
}

/**
 * A deterministic expiry per asset id, so the same asset always reads the same
 * "Access till" without a store. Roughly a quarter are standing (no expiry).
 */
const ACCESS_BASE = Date.parse(fromToday(-77, '00:00'));
function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}
function accessTillFor(id: string): string | null {
  const h = hashId(id);
  if (h % 4 === 0) return null; // standing access
  const days = 30 + (h % 330);
  return new Date(ACCESS_BASE + days * 86_400_000).toISOString();
}

export function myApplications(userId: string = CURRENT_USER_ID): MyApplication[] {
  const counts = new Map<string, number>();
  for (const acc of appAccounts) {
    if (acc.identityId !== userId) continue;
    counts.set(acc.applicationId, (counts.get(acc.applicationId) ?? 0) + acc.entitlementIds.length);
  }
  return [...counts.entries()].map(([id, entitlementCount]) => {
    const app = catalogApps.find((a) => a.id === id);
    return { id, name: app?.name ?? id, description: app?.description ?? '', entitlementCount, accessTill: accessTillFor(id) };
  });
}

export function myEntitlements(userId: string = CURRENT_USER_ID): MyEntitlement[] {
  const rows: MyEntitlement[] = [];
  const seen = new Set<string>();
  for (const acc of appAccounts) {
    if (acc.identityId !== userId) continue;
    const app = catalogApps.find((a) => a.id === acc.applicationId);
    for (const eid of acc.entitlementIds) {
      if (seen.has(eid)) continue;
      seen.add(eid);
      const ent = app?.entitlements.find((e) => e.id === eid);
      rows.push({
        id: eid,
        name: ent?.name ?? eid,
        application: app?.name ?? acc.applicationId,
        applicationId: acc.applicationId,
        risk: ent?.risk ?? 0,
        accessTill: accessTillFor(eid),
      });
    }
  }
  return rows;
}

export function myTechnicalRoles(userId: string = CURRENT_USER_ID): MyRole[] {
  return technicalRoles
    .filter((r) => r.memberIds.includes(userId))
    .map((r) => ({ id: r.id, name: r.name, description: r.description, risk: r.risk, accessTill: accessTillFor(r.id) }));
}

export function myBusinessRoles(userId: string = CURRENT_USER_ID): MyRole[] {
  return businessRoles
    .filter((r) => r.memberIds.includes(userId))
    .map((r) => ({ id: r.id, name: r.name, description: r.description, risk: r.risk, accessTill: accessTillFor(r.id) }));
}

/** Access that ends within this many days, or ended within them, is worth extending now. */
export const EXTEND_WINDOW_DAYS = 30;

/** Access to extend: what is about to end first, then what just ended, the latest first. */
export function extendableAccess() {
  const daysLeft = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);
  const held = [
    ...myApplications().map((a) => ({ id: a.id, name: a.name, kind: 'application' as const, source: 'Application', risk: undefined, accessTill: a.accessTill })),
    ...myTechnicalRoles().map((r) => ({ id: r.id, name: r.name, kind: 'role' as const, source: 'Technical Role', risk: r.risk, accessTill: r.accessTill })),
    ...myBusinessRoles().map((r) => ({ id: r.id, name: r.name, kind: 'role' as const, source: 'Business Role', risk: r.risk, accessTill: r.accessTill })),
  ];
  const order = (i: (typeof held)[number]) => {
    const d = daysLeft(i.accessTill!);
    return d > 0 ? d : EXTEND_WINDOW_DAYS - d;
  };
  return held
    .filter((i) => i.accessTill && Math.abs(daysLeft(i.accessTill)) <= EXTEND_WINDOW_DAYS)
    .sort((a, b) => order(a) - order(b));
}
