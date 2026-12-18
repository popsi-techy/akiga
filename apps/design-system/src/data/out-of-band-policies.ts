/**
 * Out-of-band review now lives on the Provisioning Policy (PDR-0017), next to task assignment: see
 * `fulfillment-policies.ts`. What is left here reads reviewers saved in the older shapes.
 */
import type { OobChangeType, OobNotifyRule } from './out-of-band';

/** Everyone named on any change type, as one set: an application's own settings keep one set. */
export function singleReviewers(saved: OobNotifyRule | Record<OobChangeType, OobNotifyRule>): OobNotifyRule {
  if ('teamIds' in saved) return saved;
  const all = Object.values(saved);
  return {
    applicationOwner: all.some((r) => r.applicationOwner),
    entitlementOwner: all.some((r) => r.entitlementOwner),
    userManager: all.some((r) => r.userManager),
    teamIds: [...new Set(all.flatMap((r) => r.teamIds))],
    userIds: [...new Set(all.flatMap((r) => r.userIds))],
  };
}
