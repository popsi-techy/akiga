'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ArrowBackOutlined from '@mui/icons-material/ArrowBack';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForward';
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import { Button, StepTracker, Tooltip, useToast } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import {
  certificationGaps,
  emptyCertification,
  getCertification,
  saveCertification,
  type Certification,
  type CertificationTypeId,
} from '@/data/certifications';
import { ownerAssignments } from '@/data/entitlement-owner-review';
import {
  DetailsStep,
  EntitlementOwnersStep,
  PreviewStep,
  ReviewConfigStep,
  StepNumbering,
  TimelineStep,
  UsersStep,
} from './WizardSteps';
import { ApplicationOwnersStep, ManagersStep, OrphanReviewerStep, RolesStep } from './TypeSteps';
import { unownedApplications } from '@/data/campaign-review';

const CUSTOM_STEPS = [
  { label: 'Certification Details', description: 'Name it and choose the applications it covers' },
  { label: 'Users', description: 'The user identities whose access will be reviewed' },
  { label: 'Reviewers and Outcomes', description: 'Reviewers and the outcome for unretained access' },
  { label: 'Timeline', description: 'Launch schedule and reviewer deadline' },
  { label: 'Preview', description: 'Check it, then launch or save for later' },
];

/** Entitlement Owner Review: the owners are the reviewers, so step 2 shows who they are. */
const OWNER_STEPS = [
  { label: 'Certification Details', description: 'Name it and choose the applications it covers' },
  { label: 'Entitlement Owners', description: 'The owners who review each entitlement' },
  { label: 'Review Outcomes', description: 'The outcome for revoked or unreviewed access' },
  { label: 'Timeline', description: 'Launch schedule and reviewer deadline' },
  { label: 'Preview', description: 'Check it, then launch or save for later' },
];

const TIMELINE = { label: 'Timeline', description: 'Launch schedule and reviewer deadline' };
const PREVIEW = { label: 'Preview', description: 'Check it, then launch or save for later' };
const OUTCOMES = { label: 'Review Configuration', description: 'The outcome for revoked or unreviewed access' };

const STEPS_BY_TYPE: Record<CertificationTypeId, { label: string; description: string }[]> = {
  custom: CUSTOM_STEPS,
  'entitlement-owner': OWNER_STEPS,
  'user-manager': [
    { label: 'Certification Details', description: 'Name it and choose the applications it covers' },
    { label: 'Managers', description: 'The managers who review their direct reports' },
    OUTCOMES,
    TIMELINE,
    PREVIEW,
  ],
  'application-owner': [
    { label: 'Certification Details', description: 'Name it and choose the applications it covers' },
    { label: 'Application Owners', description: 'The owners who review each application' },
    OUTCOMES,
    TIMELINE,
    PREVIEW,
  ],
  'role-owner': [
    { label: 'Certification Details', description: 'Name it and describe why it is run' },
    { label: 'Roles', description: 'The roles whose members are reviewed' },
    OUTCOMES,
    TIMELINE,
    PREVIEW,
  ],
  'orphan-account': [
    { label: 'Certification Details', description: 'Name it and choose the applications it covers' },
    { label: 'Reviewer Configuration', description: 'The reviewer who decides on each orphan account' },
    TIMELINE,
    PREVIEW,
  ],
};

const TITLE: Record<CertificationTypeId, string> = {
  custom: 'New Custom Access Certification',
  'entitlement-owner': 'New Entitlement Owner Review',
  'user-manager': 'New User Manager Review',
  'application-owner': 'New Application Owner Review',
  'role-owner': 'New Role Owner Review',
  'orphan-account': 'New Orphan Account Review',
};

/** Before the store has been read, and the Suspense fallback at the bottom. */
function WizardLoading() {
  return <div className="py-16 text-center text-body-sm text-text-secondary">Loading…</div>;
}

/**
 * Create or continue an access certification: a custom review, or an Entitlement Owner Review.
 *
 * Five steps, taken in order, because each one narrows the last: you cannot pick
 * users before you know which applications are in scope, and you cannot say who
 * reviews before you know whose access it is. That is what makes a stepper right
 * here where it was wrong for a break-glass profile — these steps genuinely
 * depend on each other.
 *
 * The draft is written to the store on every step change, so leaving halfway
 * leaves a draft on the list rather than nothing.
 */
function CertificationWizardInner({ type }: { type: CertificationTypeId }) {
  const owner = type === 'entitlement-owner';
  const orphan = type === 'orphan-account';
  const STEPS = STEPS_BY_TYPE[type];
  // Step numbers as the five-step reviews know them; the orphan review skips the configuration.
  const stepAt = (i: number) => (orphan && i >= 2 ? i + 1 : i);
  const numbering = React.useMemo(() => ({ total: STEPS.length, number: (n: number) => (orphan && n >= 4 ? n - 1 : n) }), [orphan, STEPS.length]);
  const router = useRouter();
  const toast = useToast();
  const editingId = useSearchParams().get('id');

  const [step, setStep] = React.useState(0);
  const [draft, setDraft] = React.useState<Certification | null>(null);

  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/certifications' },
    { label: editingId ? 'Continue Setup' : TITLE[type] },
  ]);

  // localStorage-backed: read after mount. A new certification gets its id on
  // first save, so the wizard holds one working object either way.
  React.useEffect(() => {
    const existing = editingId ? getCertification(editingId) : null;
    setDraft(
      existing ?? {
        ...emptyCertification(),
        type,
        // The owners are this review's reviewers by definition, the managers in a manager review.
        ...(owner ? { reviewers: { ...emptyCertification().reviewers, entitlementOwners: true } } : {}),
        ...(type === 'user-manager' ? { reviewers: { ...emptyCertification().reviewers, manager: true } } : {}),
        id: '',
        createdOn: '',
        updatedOn: '',
      },
    );
  }, [editingId, type, owner]);

  if (!draft) return <WizardLoading />;

  const patch = (next: Partial<Certification>) => setDraft({ ...draft, ...next });
  const unowned = owner
    ? ownerAssignments(draft).unowned.length
    : type === 'application-owner'
      ? unownedApplications(draft).length
      : 0;
  const gaps = certificationGaps(draft, unowned);

  /** Writes the working copy and keeps its id, so later saves update one record. */
  const persist = (overrides: Partial<Certification> = {}): string => {
    const next = { ...draft, ...overrides };
    // A first save has no id yet; the service mints one and we adopt it, so every
    // later save updates the same record instead of littering the list.
    const id = saveCertification(next);
    setDraft({ ...next, id });
    return id;
  };

  const goTo = (i: number) => {
    persist();
    setStep(i);
  };

  const next = () => {
    // Only the name is enforced step by step; everything else is caught by the
    // Preview, so a reader can build in whatever order suits them and still be
    // told the whole truth once, in one place.
    if (step === 0 && draft.name.trim() === '') {
      toast.error('Give the certification a name first.');
      return;
    }
    goTo(Math.min(step + 1, STEPS.length - 1));
  };

  const saveDraft = () => {
    if (draft.name.trim() === '') {
      toast.error('Give the certification a name first.');
      return;
    }
    persist({ status: gaps.length === 0 ? 'readyToLaunch' : 'draft' });
    toast.success(
      gaps.length === 0
        ? 'Saved. It is ready to launch whenever you are.'
        : 'Saved as a draft. You can pick it up from the list.',
    );
    router.push('/iga/certifications');
  };

  const launch = () => {
    if (gaps.length > 0) return;
    const scheduled = draft.timeline.launchType === 'scheduled';
    persist({ status: scheduled ? 'scheduled' : 'launched' });
    toast.success(
      scheduled
        ? `“${draft.name}” is scheduled. Reviewers will be notified when it starts.`
        : `“${draft.name}” launched. Reviewers have been notified.`,
    );
    router.push('/iga/certifications');
  };

  return (
    <div className="ds-scroll h-full overflow-y-auto pr-0.5">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* The step being answered is the protagonist; the rail is context. */}
        <div className="min-w-0">
          <h1 className="mb-5 text-h2 text-text-primary">
            {editingId ? 'Continue Setting Up' : TITLE[type]}
          </h1>

          <StepNumbering.Provider value={numbering}>
            {stepAt(step) === 0 && (
              <DetailsStep draft={draft} patch={patch} apps={type === 'role-owner' ? 'none' : orphan ? 'optional' : 'required'} />
            )}
            {stepAt(step) === 1 &&
              (type === 'custom' ? (
                <UsersStep draft={draft} patch={patch} />
              ) : owner ? (
                <EntitlementOwnersStep draft={draft} patch={patch} />
              ) : type === 'user-manager' ? (
                <ManagersStep draft={draft} />
              ) : type === 'application-owner' ? (
                <ApplicationOwnersStep draft={draft} patch={patch} />
              ) : type === 'role-owner' ? (
                <RolesStep draft={draft} patch={patch} />
              ) : (
                <OrphanReviewerStep draft={draft} patch={patch} />
              ))}
            {stepAt(step) === 2 && <ReviewConfigStep draft={draft} patch={patch} ownersOnly={type !== 'custom'} />}
            {stepAt(step) === 3 && <TimelineStep draft={draft} patch={patch} />}
            {stepAt(step) === 4 && <PreviewStep draft={draft} gaps={gaps} onGoToStep={goTo} />}
          </StepNumbering.Provider>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border pt-5">
            <Button variant="secondary" onClick={() => router.push('/iga/certifications')}>
              Cancel
            </Button>
            <div className="ml-auto flex items-center gap-2">
              {/* Available from step 1: leaving halfway should leave something
                  behind, not nothing. */}
              <Button variant="secondary" startIcon={<SaveOutlined />} onClick={saveDraft}>
                Save and Close
              </Button>
              {step > 0 && (
                <Button variant="secondary" startIcon={<ArrowBackOutlined />} onClick={() => goTo(step - 1)}>
                  Back
                </Button>
              )}
              {step < STEPS.length - 1 ? (
                <Button endIcon={<ArrowForwardOutlined />} onClick={next}>
                  Save and Continue
                </Button>
              ) : (
                <Tooltip
                  title={gaps.length > 0 ? `Still needed: ${gaps.join(', ')}.` : 'Ask the Reviewers Now'}
                >
                  <span>
                    <Button startIcon={<RocketLaunchOutlined />} disabled={gaps.length > 0} onClick={launch}>
                      {draft.timeline.launchType === 'scheduled' ? 'Schedule' : 'Launch'}
                    </Button>
                  </span>
                </Tooltip>
              )}
            </div>
          </div>
        </div>

        {/* The rail runs the height of the form beside it rather than stopping
            partway down a panel it is meant to occupy. `items-stretch` is the
            grid default, so the aside already has the row's height — the card
            just has to take it. */}
        <aside className="lg:min-h-[520px]">
          <div className="h-full rounded-xl border border-border bg-subtle p-5">
            <StepTracker title="Progress"steps={STEPS} current={step} onStepClick={goTo} />
          </div>
        </aside>
      </div>
    </div>
  );
}

/**
 * `useSearchParams` — read above for the `?id=` that continues an existing draft
 * — has no value during a static prerender, so Next refuses to prerender the
 * route unless the component reading it sits under a Suspense boundary. Without
 * this the production build fails on this page while `next dev` is perfectly
 * happy, because dev renders every route on demand.
 *
 * The fallback is the same "Loading…" the wizard already shows while it reads the
 * store, so the prerendered HTML matches the first thing the client would paint
 * anyway — the boundary costs the reader nothing.
 */
export function CertificationWizard({ type }: { type: CertificationTypeId }) {
  return (
    <React.Suspense fallback={<WizardLoading />}>
      <CertificationWizardInner type={type} />
    </React.Suspense>
  );
}
