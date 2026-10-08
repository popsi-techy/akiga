/**
 * Correlation *runs* — the result of applying an application's correlation rule to the
 * accounts a connector imported: how many auto-linked, how many need a human, and the
 * per-account candidates behind those numbers.
 *
 * The *rule* itself lives in `@/data/identity-correlation` (shared with System Settings).
 * This module is only the run outcome, which that model does not carry. Seeded and
 * read-only; the Correlation panel holds accept/reject/run as session state.
 */
import {
  applicationHasCorrelation,
  type CorrelationStrategyKind,
} from './identity-correlation';

export type MatchStatus = 'needs-review' | 'no-match' | 'linked';

export interface CorrelationCandidate {
  id: string;
  /** The imported account (login / email). */
  account: string;
  accountStatus: 'active' | 'suspended';
  status: MatchStatus;
  /** Suggested (needs-review) or confirmed (linked) identity. Absent for no-match. */
  identityName?: string;
  identityEmail?: string;
  /** Match score 0–100 — absent for no-match and for manual links. */
  confidence?: number;
  matchedBy?: CorrelationStrategyKind;
  /** How a linked row was linked. */
  linkType?: 'auto' | 'manual';
  /**
   * What was decided about an account nothing matched. An orphan is an account whose person
   * has left — it goes to review for removal; a service account belongs to no person and is
   * kept out of correlation from now on. Undecided is the default.
   */
  resolution?: 'orphan' | 'service';
}

export interface CorrelationRun {
  lastRunAt: string;
  total: number;
  autoLinked: number;
  manuallyLinked: number;
  needsReview: number;
  noMatch: number;
  /** Which attribute produced each auto-link, for the "Matched by" breakdown. */
  matchedBy: { kind: CorrelationStrategyKind; count: number }[];
}

const SEED_RUN: CorrelationRun = {
  lastRunAt: '2026-09-29T12:41:00.000Z',
  total: 1248,
  autoLinked: 1164,
  manuallyLinked: 23,
  needsReview: 38,
  noMatch: 23,
  matchedBy: [
    { kind: 'email', count: 1102 },
    { kind: 'employee-id', count: 58 },
    { kind: 'email-local-part', count: 4 },
  ],
};

const SEED_CANDIDATES: CorrelationCandidate[] = [
  // Needs review — a candidate exists but scored below the threshold.
  { id: 'cc-1', account: 'a.kumar@example.com', accountStatus: 'active', status: 'needs-review', identityName: 'Anil Kumar', identityEmail: 'anil.kumar@acme.com', confidence: 78, matchedBy: 'email-local-part' },
  { id: 'cc-2', account: 'contractor.lee@example.com', accountStatus: 'active', status: 'needs-review', identityName: 'Lee Wong', identityEmail: 'lee.wong@acme.com', confidence: 64, matchedBy: 'display-name' },
  { id: 'cc-3', account: 'jsmith2@example.com', accountStatus: 'active', status: 'needs-review', identityName: 'John Smith', identityEmail: 'john.smith@acme.com', confidence: 71, matchedBy: 'email-local-part' },
  { id: 'cc-4', account: 'm.chen.old@example.com', accountStatus: 'suspended', status: 'needs-review', identityName: 'Mei Chen', identityEmail: 'mei.chen@acme.com', confidence: 82, matchedBy: 'employee-id' },
  { id: 'cc-5', account: 'rob.d@example.com', accountStatus: 'active', status: 'needs-review', identityName: 'Robert Davies', identityEmail: 'robert.davies@acme.com', confidence: 69, matchedBy: 'display-name' },
  { id: 'cc-6', account: 'p.nguyen2@example.com', accountStatus: 'active', status: 'needs-review', identityName: 'Phuong Nguyen', identityEmail: 'phuong.nguyen@acme.com', confidence: 74, matchedBy: 'email-local-part' },

  // No match — nothing in the identity store resembled the account.
  { id: 'cc-7', account: 'svc-backup@example.com', accountStatus: 'active', status: 'no-match' },
  { id: 'cc-8', account: 'old.vendor@example.com', accountStatus: 'suspended', status: 'no-match' },
  { id: 'cc-9', account: 'temp.intern@example.com', accountStatus: 'active', status: 'no-match' },
  { id: 'cc-10', account: 'test.account@example.com', accountStatus: 'suspended', status: 'no-match' },

  // Linked — cleared the threshold (auto) or set by an admin (manual).
  { id: 'cc-11', account: 'priya.sharma@example.com', accountStatus: 'active', status: 'linked', identityName: 'Priya Sharma', identityEmail: 'priya.sharma@acme.com', confidence: 99, matchedBy: 'email', linkType: 'auto' },
  { id: 'cc-12', account: 'bob.smith@example.com', accountStatus: 'active', status: 'linked', identityName: 'Bob Smith', identityEmail: 'bob.smith@acme.com', confidence: 97, matchedBy: 'email', linkType: 'auto' },
  { id: 'cc-13', account: 'henry.ford@example.com', accountStatus: 'active', status: 'linked', identityName: 'Henry Ford', identityEmail: 'henry.ford@acme.com', confidence: 95, matchedBy: 'email', linkType: 'auto' },
  { id: 'cc-14', account: 'e.id.4471@example.com', accountStatus: 'active', status: 'linked', identityName: 'Hana Suzuki', identityEmail: 'hana.suzuki@acme.com', confidence: 91, matchedBy: 'employee-id', linkType: 'auto' },
  { id: 'cc-15', account: 'g.lee.manual@example.com', accountStatus: 'active', status: 'linked', identityName: 'Grace Lee', identityEmail: 'grace.lee@acme.com', matchedBy: 'email', linkType: 'manual' },
];

/**
 * The last-run result for an application, or null when it has never correlated. A run
 * exists exactly when the application has a correlation rule configured — the run is what
 * that rule produced.
 */
export function getCorrelationRun(applicationId: string): { run: CorrelationRun; candidates: CorrelationCandidate[] } | null {
  return applicationHasCorrelation(applicationId)
    ? { run: SEED_RUN, candidates: SEED_CANDIDATES.map((c) => ({ ...c })) }
    : null;
}

/** The result a fresh run produces — used by the panel's "Run correlation" action. */
export function freshRun(): { run: CorrelationRun; candidates: CorrelationCandidate[] } {
  return { run: { ...SEED_RUN, lastRunAt: new Date().toISOString() }, candidates: SEED_CANDIDATES.map((c) => ({ ...c })) };
}

/* ------------------------------------------------------------------ preview */

/** What a rule would do to this application's accounts — counted, not applied. */
export interface CorrelationPreview {
  total: number;
  autoLinked: number;
  needsReview: number;
  noMatch: number;
  matchedBy: { kind: CorrelationStrategyKind; count: number }[];
}

/** Share of accounts each matcher can find, on its own, in a typical workforce. */
const MATCHER_REACH: Record<CorrelationStrategyKind, number> = {
  email: 0.86,
  'employee-id': 0.07,
  'email-local-part': 0.025,
  'display-name': 0.02,
};

/**
 * Runs a draft rule against the application's accounts without linking anything. Each
 * enabled matcher adds the share of accounts it reaches; the threshold decides how much of
 * the weakest evidence (local part, display name) clears automatically and how much waits
 * for a person. Deterministic, so the same draft previews the same.
 */
export function previewCorrelation(
  total: number,
  rule: {
    confidenceThreshold: number;
    autoLink: boolean;
    strategies: { kind: CorrelationStrategyKind; enabled: boolean; priority: number }[];
  },
): CorrelationPreview {
  const enabled = rule.strategies.filter((s) => s.enabled).sort((a, b) => a.priority - b.priority);
  let remaining = total;
  let auto = 0;
  let review = 0;
  const matchedBy: CorrelationPreview['matchedBy'] = [];
  for (const s of enabled) {
    const found = Math.min(remaining, Math.round(total * MATCHER_REACH[s.kind]));
    remaining -= found;
    // Exact identifiers score ~99; fuzzy ones land between 60 and 85.
    const strong = s.kind === 'email' || s.kind === 'employee-id';
    const clears = strong ? (rule.confidenceThreshold <= 95 ? 1 : 0.6) : Math.max(0, (85 - rule.confidenceThreshold) / 25);
    const linked = rule.autoLink ? Math.round(found * Math.min(1, clears)) : 0;
    auto += linked;
    review += found - linked;
    if (found > 0) matchedBy.push({ kind: s.kind, count: found });
  }
  return { total, autoLinked: auto, needsReview: review, noMatch: remaining, matchedBy };
}
