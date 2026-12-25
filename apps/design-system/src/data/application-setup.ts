/**
 * Application setup — what an onboarded application still needs before IGA can
 * reach it. Same shape as emergency-access setup: a small set of required checks,
 * optional steps that improve governance, one blocking list for the header button.
 */
/**
 * What the setup checklist needs to know about an application.
 *
 * Two fields, because that is all any step reads: the id everything else is looked up by,
 * and whether IGA pushes access into this system. Every other answer — authorizations,
 * inventory, owners, baseline, approval policy — comes from its own store, keyed by id.
 *
 * It used to be typed as the whole `OnboardedApplication`, which is what kept the
 * checklist off catalogued applications: they have the same five steps and no such record,
 * so the guide simply did not exist for them. `OnboardedApplication` still satisfies this
 * structurally, so nothing that passed one needs to change.
 */
export interface AppSetupSubject {
  id: string;
  /** IGA pushes access to this system. Catalogued apps read it from the seed profile. */
  enableProvisioning: boolean;
}
import { listAuthorizations } from './provisioning-auth';
import {
  EVENT_KINDS,
  SCIM_EVENT_KINDS,
  eventStatus,
  listConnectionEvents,
} from './connection-events';
import { getOwners } from './entity-owners';
import { reconciliationSummary } from './reconciliation';
import { listBaselines } from './baselines';
import { getAppApprovalPolicy } from './app-approval-policy';
import { applicationIsScimProvisioned } from './scim-inbound';
import { correlationRuleFor } from './identity-correlation';
import { listAppAccounts, listEntitlementRows } from './directory';
import { importedEntitlements } from './sync-preview';

function provisioningReady(app: AppSetupSubject) {
  const authorized = listAuthorizations(app.id).some((a) => a.authorized);
  const eventsReady = listConnectionEvents(app.id).some((e) => eventStatus(e) === 'ready');
  return authorized && eventsReady;
}

function reconciliationReady(app: AppSetupSubject) {
  // Done only once a sync has actually run and succeeded. An empty inventory used to
  // count as done too — but an application that has never been synced is empty, so the
  // step showed complete before anything was ever pulled.
  if (app.enableProvisioning && !provisioningReady(app)) return false;
  return reconciliationSummary(app.id).lastSync?.outcome === 'success';
}

export type AppSetupStepId =
  | 'basic'
  | 'provisioning'
  | 'reconciliation'
  | 'resources'
  | 'owners'
  | 'baseline'
  | 'approval';

export const APP_SETUP_STEPS: { id: AppSetupStepId; label: string }[] = [
  { id: 'basic', label: 'Basic Details' },
  { id: 'provisioning', label: 'Configure' },
  { id: 'approval', label: 'Policies' },
  { id: 'reconciliation', label: 'Reconciliation' },
  { id: 'resources', label: 'Application Resources' },
  { id: 'owners', label: 'Owners' },
  { id: 'baseline', label: 'Baseline Access' },
];

const APP_REQUIRED_CHECKS: {
  id: AppSetupStepId;
  label: string;
  applies: (app: AppSetupSubject) => boolean;
  satisfied: (app: AppSetupSubject) => boolean;
}[] = [
  {
    id: 'basic',
    label: 'basic details',
    // The onboard / create drawer already collected the name. The step is on
    // the checklist so finished work is visible, not so it can block.
    applies: () => true,
    satisfied: () => true,
  },
  {
    id: 'provisioning',
    label: 'configure',
    // Configure is the connector. Off means IGA will not push access, so there
    // is no authorization or event work to finish in Configure.
    applies: (app) => app.enableProvisioning,
    satisfied: (app) => provisioningReady(app),
  },
];

function requiredChecks(app: AppSetupSubject) {
  return APP_REQUIRED_CHECKS.filter((c) => c.applies(app));
}

/** How many required setup checks apply to this application. */
export function requiredAppSetupCount(app: AppSetupSubject): number {
  return requiredChecks(app).length;
}

export function isRequiredAppSetupStep(id: AppSetupStepId, app: AppSetupSubject): boolean {
  return requiredChecks(app).some((c) => c.id === id);
}

export function appBlockingSteps(app: AppSetupSubject): string[] {
  return requiredChecks(app).filter((c) => !c.satisfied(app)).map((c) => c.label);
}

/**
 * Configure and Reconciliation exist only when this application is connected.
 * Off means there is no connector: nothing to configure, and nothing to sync
 * from — its inventory is kept by hand under Application Resources (owner's
 * call, 2026-10-26).
 */
export function applicationShowsConfigure(app: AppSetupSubject): boolean {
  return app.enableProvisioning;
}

function catalogEventsOf(app: AppSetupSubject) {
  const scim = applicationIsScimProvisioned(app.id);
  const kinds = new Set((scim ? SCIM_EVENT_KINDS : EVENT_KINDS).map((k) => k.value));
  return { scim, events: listConnectionEvents(app.id).filter((e) => kinds.has(e.kind)) };
}

export interface ConfigureSubstep {
  id: string;
  label: string;
  done: boolean;
  hint?: string;
  cta?: string;
}

/**
 * Configure's own jobs — the same items the Configure rail lists. The parent
 * step can be *done* for activation before every job here is.
 */
export function configureSubsteps(app: AppSetupSubject): ConfigureSubstep[] | undefined {
  if (!app.enableProvisioning) return undefined;

  const authorized = listAuthorizations(app.id).some((a) => a.authorized);
  const { scim, events } = catalogEventsOf(app);
  const connection = events.length > 0;
  const manage = events.some((e) => e.enabled);
  const fetches = events.filter(
    (e) => e.kind === 'accounts-fetch' || e.kind === 'entitlements-fetch' || e.kind === 'group-membership',
  );
  const mapping = fetches.some((e) => e.attributes.length > 0);

  const items: ConfigureSubstep[] = [
    {
      id: 'authorization',
      label: 'Authorization',
      done: authorized,
      hint: 'The product cannot reach this application until it knows how to sign in.',
      cta: 'Add Authorization',
    },
    // One step for the one surface: Manage connections holds the events, their attribute
    // mapping (on each API call, or beside each SCIM event) and their run/pause switches.
    // It is done once a mapped event is turned on.
    {
      id: 'connection',
      label: 'Manage Connections',
      done: connection && mapping && manage,
      hint: scim
        ? 'Map each event to miniOrange attributes and switch on the ones this application should run.'
        : 'Add API calls, map their response fields, and switch on the ones this application should run.',
      cta: 'Manage Connections',
    },
  ];
  return items;
}

/**
 * Correlation on applications — parked by the product owner (2026-10-23), to be brought back
 * later. Off hides the Sync tab's Correlation section and its setup sub-step; the panel, the
 * rule store and this wiring all stay, so turning it back on is this one constant.
 */
export const APP_CORRELATION_ENABLED = false;

/**
 * Reconciliation and Correlation's own jobs — the same two the tab's rail lists.
 * Pulling the inventory and linking it to identities are separate, so a sync can
 * be finished while correlation still has no rule.
 */
export function reconciliationSubsteps(app: AppSetupSubject): ConfigureSubstep[] | undefined {
  // With correlation parked, Sync is one job — a single sub-step would only repeat its parent.
  if (!APP_CORRELATION_ENABLED) return undefined;
  const linked = correlationRuleFor(app.id) != null;
  return [
    {
      id: 'reconciliation',
      label: 'Reconciliation',
      done: reconciliationReady(app),
      hint: 'Pull accounts and entitlements so the product has access to govern.',
      cta: 'Review Resources',
    },
    {
      id: 'correlation',
      label: 'Correlation',
      done: linked,
      hint: 'Link the imported accounts to the identities the product already holds.',
      cta: 'Set up Correlation',
    },
  ];
}

/**
 * Application Resources is done once the application holds both accounts and entitlements,
 * whether a sync pulled them in or an admin added them by hand or by CSV. Until one is
 * created by hand, the entitlements a sync imported are the catalogue.
 */
function resourcesReady(app: AppSetupSubject) {
  const accounts = listAppAccounts().some((a) => a.applicationId === app.id);
  const entitlements =
    listEntitlementRows().some((e) => e.applicationId === app.id) || importedEntitlements(app.id).length > 0;
  return accounts && entitlements;
}

export function isAppSetupStepDone(id: AppSetupStepId, app: AppSetupSubject): boolean {
  switch (id) {
    case 'basic':
      return true;
    case 'provisioning':
      return provisioningReady(app);
    case 'reconciliation':
      // Finished by a successful sync — never by an empty inventory.
      return reconciliationReady(app);
    case 'resources':
      return resourcesReady(app);
    case 'owners':
      return getOwners('application', app.id, []).length > 0;
    case 'baseline':
      return listBaselines(app.id).length > 0;
    case 'approval':
      return getAppApprovalPolicy(app.id) != null;
  }
}
