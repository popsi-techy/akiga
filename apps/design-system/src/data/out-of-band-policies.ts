/**
 * Out-of-Band Detection Policies: one set of review rules for changes made outside IGA, followed by
 * any number of applications (PDR-0005).
 *
 * - While a policy is active, its rules replace the application's own (`getOobSettings`). The
 *   application's own rules are kept, and apply again when it leaves the policy or the policy stops.
 * - A policy decides about changes found from then on. A change already pending stays pending:
 *   one edit here must never accept changes across many applications at once.
 *
 * What it shares with the other application policies lives in `policy-store.ts`.
 */
import { createPolicyStore, type AppPolicy } from './policy-store';
import type { OobChangeType, OobNotifyRule, OobReviewRules } from './out-of-band';

export interface OobPolicy extends AppPolicy {
  rules: OobReviewRules;
}

/** Rules saved when each change type had its own reviewers: everyone named on any of them. */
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

/** Where a new policy starts: every change is reviewed, so activating it never accepts one unseen. */
const reviewEverything = (teamIds: string[] = []): OobReviewRules => ({
  detect: {
    'attribute-changed': true,
    'account-created': true,
    'account-disabled': true,
    'entitlement-granted': true,
    'entitlement-revoked': true,
    'entitlement-created': true,
  },
  watch: 'all',
  watchedAttributes: [],
  reviewers: { applicationOwner: true, entitlementOwner: true, userManager: false, teamIds, userIds: [] },
});

const only = (types: OobChangeType[], rules: OobReviewRules): OobReviewRules => ({
  ...rules,
  detect: Object.fromEntries(Object.keys(rules.detect).map((t) => [t, types.includes(t as OobChangeType)])) as Record<OobChangeType, boolean>,
});

const seed: OobPolicy[] = [
  {
    id: 'op-finance',
    name: 'Finance Applications',
    description: 'Every change made outside IGA is reviewed by the finance team.',
    status: 'active',
    rules: reviewEverything(['gt-finance']),
    applicationIds: ['app-netsuite', 'app-workday'],
    createdAt: '2026-09-08T09:20:00.000Z',
    updatedAt: '2026-12-09T11:40:00.000Z',
  },
  {
    id: 'op-infrastructure',
    name: 'Infrastructure',
    description: 'New accounts and new access are reviewed; everything else is accepted.',
    status: 'active',
    rules: only(['account-created', 'entitlement-granted', 'entitlement-created'], reviewEverything(['gt-secops'])),
    applicationIds: ['app-aws', 'app-okta'],
    createdAt: '2026-10-02T07:15:00.000Z',
    updatedAt: '2026-11-24T16:05:00.000Z',
  },
  {
    id: 'op-customer',
    name: 'Customer Applications',
    description: 'Access granted outside IGA in the CRM applications.',
    status: 'draft',
    rules: only(['entitlement-granted'], reviewEverything()),
    applicationIds: ['app-salesforce', 'app-zoho-crm'],
    createdAt: '2026-12-11T10:00:00.000Z',
    updatedAt: '2026-12-11T10:30:00.000Z',
  },
];

export const oobPolicies = createPolicyStore<OobPolicy>({
  storeKey: 'iga.outOfBandPolicies.v1',
  idPrefix: 'op',
  seed,
  blank: () => ({ rules: reviewEverything() }),
  upgrade: (p) => ({ ...p, rules: { ...p.rules, reviewers: singleReviewers(p.rules.reviewers) } }),
});
