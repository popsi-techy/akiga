/**
 * Lifecycle status of catalogue entities — entitlements, technical roles, business roles.
 *
 * Active is in use and can be granted; Inactive is kept for history and audit but can
 * no longer be granted. Policies carry a third state, Draft, on their own records.
 *
 * Everything is active unless listed here. The seed marks a few inactive so reports and
 * lists have both states to show.
 */
export type EntityStatus = 'active' | 'inactive';

const INACTIVE_ENTITLEMENTS = new Set(['ent-testent', 'ent-okta-ro', 'ent-gh-maintain']);
const INACTIVE_ROLES = new Set(['tr-itsm', 'br-service-desk']);

export const entitlementStatus = (id: string): EntityStatus =>
  INACTIVE_ENTITLEMENTS.has(id) ? 'inactive' : 'active';

export const roleStatus = (id: string): EntityStatus => (INACTIVE_ROLES.has(id) ? 'inactive' : 'active');

export const ENTITY_STATUS_LABEL: Record<EntityStatus, string> = { active: 'Active', inactive: 'Inactive' };
