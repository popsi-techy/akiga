import { resourceSyncable } from '@/data/sync-preview';
import {
  APP_SETUP_STEPS,
  configureSubsteps,
  reconciliationSubsteps,
  isAppSetupStepDone,
  isRequiredAppSetupStep,
  type AppSetupStepId,
  type AppSetupSubject,
  type ConfigureSubstep,
} from '@/data/application-setup';

export interface ApplicationSetupStep {
  id: AppSetupStepId;
  label: string;
  hint: string;
  cta: string;
  tab: string;
  required: boolean;
  done: boolean;
  /** Done because the application exists — excluded from the dock's Next prompt. */
  seedDone?: boolean;
  substeps?: ConfigureSubstep[];
}

const COPY: Record<AppSetupStepId, { hint: string; cta: string; tab: string }> = {
  basic: {
    hint: 'The name and description shown wherever this application is listed.',
    cta: 'Edit Details',
    tab: 'basic',
  },
  provisioning: {
    hint: 'How the product reaches this application — authorize it and pick the events to listen for.',
    cta: 'Configure',
    tab: 'provisioning',
  },
  reconciliation: {
    hint: 'Pull accounts and entitlements so the product has access to govern.',
    cta: 'Run Reconciliation',
    tab: 'reconciliation',
  },
  resources: {
    hint: 'The accounts and entitlements this application holds, synced or added manually.',
    cta: 'Review Resources',
    tab: 'resources',
  },
  owners: {
    hint: 'Who answers for this application when access is requested or attested.',
    cta: 'Add Owners',
    tab: 'owners',
  },
  baseline: {
    hint: 'The entitlements every user of this application should hold by default.',
    cta: 'Set Baseline',
    tab: 'baseline',
  },
  approval: {
    hint: 'Choose the policy that decides who approves access. Provisioning settings are here too.',
    cta: 'Choose Policy',
    tab: 'policies',
  },
};

/**
 * The setup steps for one application, with where each is done and whether it is.
 *
 * Ordering, labels and required-ness all come from `data/application-setup` — this only
 * adds where a step is edited, which is a fact about the screens rather than the domain.
 */
export function applicationSetupSteps(app: AppSetupSubject): ApplicationSetupStep[] {
  // Provisioning off: no connector, so no Configure and no Reconciliation to do.
  return APP_SETUP_STEPS.filter(
    (step) => (step.id !== 'provisioning' && step.id !== 'reconciliation') || app.enableProvisioning,
  ).map(
    (step) => {
      // Baseline cannot start until entitlements can be imported: point at the missing
      // Entitlements fetch API call, not at a baseline that has nothing to choose from.
      // Only with a connector — without one, entitlements are added by hand.
      const copy =
        step.id === 'baseline' && app.enableProvisioning && !resourceSyncable(app.id, 'entitlements').ok
          ? {
              hint: 'Needs an Entitlements fetch API call, so the product can import the entitlements to choose from.',
              cta: 'Add API Call',
              tab: 'provisioning',
            }
          : COPY[step.id];
      return {
        id: step.id,
        label: step.label,
        required: isRequiredAppSetupStep(step.id, app),
        done: isAppSetupStepDone(step.id, app),
        seedDone: step.id === 'basic',
        substeps:
          step.id === 'provisioning'
            ? configureSubsteps(app)
            : step.id === 'reconciliation'
              ? reconciliationSubsteps(app)
              : undefined,
        ...copy,
      };
    },
  );
}

/** Whether any setup step for this application is still open. */
export function appSetupIncomplete(app: AppSetupSubject): boolean {
  return applicationSetupSteps(app).some((s) => !s.done);
}

/** First unfinished setup tab, or the last one once everything is in place. */
export function firstUnfinishedAppTab(app: AppSetupSubject): string {
  const steps = applicationSetupSteps(app);
  return steps.find((s) => !s.done)?.tab ?? steps[steps.length - 1].tab;
}
