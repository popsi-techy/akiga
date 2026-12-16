import type { AccessRequestType } from '@/data/access-request-types';
import type { EntityKind } from '@/components/product/directory';

/** Nouns and empty-state copy for the three request types — one place so the
 *  wizard chrome, items step, and preview cannot drift. */
export function requestTypeCopy(type: AccessRequestType) {
  if (type === 'application') {
    return {
      singular: 'application',
      plural: 'applications',
      pluralTitle: 'Applications',
      selectLabel: 'Select Applications',
      addLabel: 'Add Applications',
      emptyTitle: 'No Applications Selected',
      emptyMessage: 'Choose applications you need access to.',
      continueEmpty: 'Add at least one application to continue.',
      submitEmpty: 'Add at least one application to submit this request.',
      submitBlocked: 'Add applications and a justification before submitting.',
      searchPlaceholder: 'Search by name e.g. Salesforce',
      nameHeader: 'Application',
      drawerTitle: 'Add Applications',
      drawerSubtitle: 'Choose applications to include in this request.',
      entity: 'application',
      avatarKind: 'application' as EntityKind,
    };
  }
  if (type === 'role') {
    return {
      singular: 'technical role',
      plural: 'technical roles',
      pluralTitle: 'Technical Roles',
      selectLabel: 'Select Technical Roles',
      addLabel: 'Add Technical Roles',
      emptyTitle: 'No Technical Roles Selected',
      emptyMessage: 'Choose technical roles you need access to.',
      continueEmpty: 'Add at least one technical role to continue.',
      submitEmpty: 'Add at least one technical role to submit this request.',
      submitBlocked: 'Add technical roles and a justification before submitting.',
      searchPlaceholder: 'Search by name e.g. Change Approver',
      nameHeader: 'Technical Role',
      drawerTitle: 'Add Technical Roles',
      drawerSubtitle: 'Choose technical roles to include in this request.',
      entity: 'technical role',
      avatarKind: 'technical-role' as EntityKind,
    };
  }
  return {
    singular: 'entitlement',
    plural: 'entitlements',
    pluralTitle: 'Entitlements',
    selectLabel: 'Select Entitlements',
    addLabel: 'Add Entitlements',
    emptyTitle: 'No Entitlements Selected',
    emptyMessage: 'Add entitlements from an application to include them in the request.',
    continueEmpty: 'Add at least one entitlement to continue.',
    submitEmpty: 'Add at least one entitlement to submit this request.',
    submitBlocked: 'Add entitlements and a justification before submitting.',
    searchPlaceholder: 'Search by name e.g. Journal Post',
    nameHeader: 'Entitlement',
    drawerTitle: 'Add Entitlements',
    drawerSubtitle: 'Choose entitlements.',
    entity: 'entitlement',
    avatarKind: 'entitlement' as EntityKind,
  };
}
