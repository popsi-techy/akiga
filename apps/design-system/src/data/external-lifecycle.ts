/**
 * External-identity lifecycle — the sponsor/admin decisions that overlay the seed.
 *
 * An external identity's seed row is its starting point. Every decision made about
 * it here — a sponsor approving or rejecting onboarding, extending the contract,
 * suspending and resuming access, ending the contract, or (re)assigning a sponsor —
 * is stored as an overlay so a refresh does not undo it. `directory.ts` merges the
 * overlay onto the seed row, so the lists, the detail page and every count agree.
 *
 * Hybrid persistence, same contract as the other stores: seeded/empty on the
 * server, read from localStorage on the client, wrapped so a bad value cannot throw.
 */
import { decideOnboardingRequest, getOnboardingRequest, setOnboardingSponsor } from './external-onboarding';
import type { IdentityStatus } from './seed';

export type LifecycleAction =
  | 'approved'
  | 'rejected'
  | 'extended'
  | 'suspended'
  | 'resumed'
  | 'ended'
  | 'sponsor-assigned';

export interface LifecycleEvent {
  action: LifecycleAction;
  at: string; // ISO
  /** Human-readable detail, e.g. the new end date or sponsor name. */
  note?: string;
}

export interface ExternalOverlay {
  /** Overrides the seed status once a decision changes it. */
  status?: IdentityStatus;
  /** Contract start date, set when onboarding is approved. */
  startsOn?: string;
  /** Contract end date (ISO yyyy-mm-dd). */
  endsOn?: string;
  /** Reassigned or newly assigned sponsor. */
  sponsorId?: string;
  /** When the overlay last changed — ISO instant. */
  at: string;
  /** Newest-first log of what happened, for the detail-page timeline. */
  events: LifecycleEvent[];
}

const STORE_KEY = 'iga.externalLifecycle.v1';

interface Store {
  overlays: Record<string, ExternalOverlay>;
}

const hasWindow = () => typeof window !== 'undefined';
const empty = (): Store => ({ overlays: {} });

function readStore(): Store {
  if (!hasWindow()) return empty();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Store;
    return parsed?.overlays && typeof parsed.overlays === 'object' ? parsed : empty();
  } catch {
    return empty();
  }
}

function writeStore(store: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

/**
 * Decisions already on record when the prototype opens, so a few external identities show a
 * real Lifecycle History. Events only: each history ends in the status the seed row already
 * carries, so no overlay status is needed and the lists stay as seeded. Newest first.
 */
const SEED_HISTORY: Record<string, LifecycleEvent[]> = {
  'x-arjun': [
    { action: 'extended', at: '2026-08-12T09:18:00.000Z', note: 'Until Sep 30, 2026. ServiceNow integration go-live moved by six weeks.' },
    { action: 'approved', at: '2026-03-30T10:05:00.000Z', note: 'Statement of work NW-2291 signed. Access limited to the ServiceNow integration instance.' },
    { action: 'sponsor-assigned', at: '2026-03-27T15:40:00.000Z', note: 'Marcus Lee, IT Administrator.' },
  ],
  'x-mei': [
    { action: 'extended', at: '2026-08-04T14:02:00.000Z', note: 'Until Oct 15, 2026. Second Snowflake migration wave added.' },
    { action: 'approved', at: '2026-04-15T08:30:00.000Z', note: 'Brightpath data migration engagement, phase one.' },
  ],
  'x-fatima': [
    { action: 'suspended', at: '2026-08-01T08:10:00.000Z', note: 'Paused during the change freeze. Resume once the freeze lifts.' },
    { action: 'approved', at: '2026-06-01T09:00:00.000Z', note: 'Change management support for the ServiceNow rollout.' },
  ],
  'x-lena': [
    { action: 'ended', at: '2026-07-01T16:22:00.000Z', note: 'Partner support agreement not renewed.' },
    { action: 'resumed', at: '2026-03-09T11:00:00.000Z', note: 'Security review closed with no findings.' },
    { action: 'suspended', at: '2026-03-02T17:45:00.000Z', note: 'Unusual Salesforce export volume under review.' },
    { action: 'approved', at: '2026-01-01T09:00:00.000Z', note: 'PartnerHub tier-one support for Salesforce cases.' },
  ],
  'x-rafael': [
    { action: 'sponsor-assigned', at: '2026-09-15T09:20:00.000Z', note: 'Marcus Lee, IT Administrator. Awaiting onboarding approval.' },
  ],
};

const seedOverlay = (identityId: string): ExternalOverlay | undefined => {
  const events = SEED_HISTORY[identityId];
  return events ? { at: events[0].at, events } : undefined;
};

export function getExternalOverlay(identityId: string): ExternalOverlay | null {
  return readStore().overlays[identityId] ?? seedOverlay(identityId) ?? null;
}

/** Apply a patch and append an event, keeping the event log newest-first. */
function mutate(
  identityId: string,
  patch: Partial<Omit<ExternalOverlay, 'at' | 'events'>>,
  event: Omit<LifecycleEvent, 'at'>,
): void {
  const store = readStore();
  const at = new Date().toISOString();
  // The seeded history carries on under the first real decision rather than vanishing.
  const prev = store.overlays[identityId] ?? seedOverlay(identityId) ?? { at, events: [] };
  store.overlays[identityId] = {
    ...prev,
    ...patch,
    at,
    events: [{ ...event, at }, ...prev.events].slice(0, 40),
  };
  writeStore(store);
}

/**
 * Sponsor's onboarding decision — approve provisions access, reject disables it. For a person who came
 * from an onboarding request, the decision is saved on the request too.
 */
export function recordSponsorDecision(
  identityId: string,
  decision: 'approved' | 'rejected',
  opts?: { startsOn?: string; endsOn?: string; justification?: string },
): void {
  if (
    getOnboardingRequest(identityId) &&
    !decideOnboardingRequest(identityId, decision, { startsOn: opts?.startsOn, endsOn: opts?.endsOn, note: opts?.justification })
  )
    return;
  mutate(
    identityId,
    {
      status: decision === 'approved' ? 'active' : 'inactive',
      ...(decision === 'approved'
        ? { startsOn: opts?.startsOn, endsOn: opts?.endsOn }
        : {}),
    },
    { action: decision, note: opts?.justification },
  );
}

export function extendContract(identityId: string, endsOn: string, note?: string): void {
  mutate(identityId, { endsOn }, { action: 'extended', note: note ?? endsOn });
}

export function suspendAccess(identityId: string): void {
  mutate(identityId, { status: 'suspended' }, { action: 'suspended' });
}

export function resumeAccess(identityId: string): void {
  mutate(identityId, { status: 'active' }, { action: 'resumed' });
}

export function endContract(identityId: string): void {
  mutate(identityId, { status: 'terminated' }, { action: 'ended' });
}

/** Assigning a sponsor to an unclaimed external moves it into the approval queue. */
export function assignSponsor(identityId: string, sponsorId: string, wasUnsponsored: boolean, note?: string): void {
  setOnboardingSponsor(identityId, sponsorId);
  mutate(
    identityId,
    wasUnsponsored ? { sponsorId, status: 'pending-approval' } : { sponsorId },
    { action: 'sponsor-assigned', note },
  );
}
