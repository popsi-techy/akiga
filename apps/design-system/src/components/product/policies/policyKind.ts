import type * as React from 'react';
import type { ApplicationRow } from '@/data/directory';
import type { AppPolicy, PolicyDetails, PolicyStatus, PolicyStore } from '@/data/policy-store';

export const POLICY_STATUS: Record<PolicyStatus, { intent: 'success' | 'warning' | 'neutral'; label: string }> = {
  active: { intent: 'success', label: 'Active' },
  inactive: { intent: 'neutral', label: 'Inactive' },
  draft: { intent: 'warning', label: 'Draft' },
};

export interface PolicyUseOption {
  id: string;
  /** Title Case: "Fulfillment". */
  label: string;
  /** What the Applies To chip says: "Fulfillment". */
  short: string;
  /** The picker's column naming the policy followed now: "Current Fulfillment". */
  currentHeader: string;
  /** One sentence: "Who completes manual provisioning tasks." */
  description: string;
  /** Applications that cannot follow a policy for this, and why. */
  unavailable?: {
    when: (applicationId: string) => boolean;
    reason: string;
    /** What they do not have, after a count: "2 have no out-of-band changes." */
    lacks: string;
  };
}

/** What sets one kind of application policy apart, for the list and detail screens they share. */
export interface PolicyKind<T extends AppPolicy> {
  store: PolicyStore<T>;
  href: string;
  /** Title Case: "Fulfillment Policy", "Fulfillment Policies". */
  name: string;
  namePlural: string;
  /** The line under the list's title. */
  lead: string;
  Icon: React.ElementType;
  /** An example policy, for the placeholders. */
  example: PolicyDetails;
  /** Applications this kind can apply to. */
  applications: () => ApplicationRow[];
  coveredIds: (policy: T) => string[];
  /**
   * For a kind an application can follow for more than one thing (a Provisioning Policy: out-of-band
   * changes, fulfillment): the uses, shown as Applies To and edited per application or in bulk.
   */
  uses?: {
    options: PolicyUseOption[];
    /** The option ids this application follows the policy for. */
    of: (policy: T, applicationId: string) => string[];
    /** The name of the policy this application follows now for one use. */
    current: (applicationId: string, use: string) => string;
    /** Sets the uses named in `change`, for each application; the others stay as they are. */
    set: (policyId: string, applicationIds: string[], change: Record<string, boolean>) => void;
  };
  /** Whether an application can still be added. Defaults to: not covered yet. */
  canAdd?: (policy: T, applicationId: string) => boolean;
  /** What applications do without an active policy: "follow the Default Policy". */
  fallback: { plural: string; singular: string };
  /** What an application outside every policy has now, as the picker's Current Policy value. */
  fallbackLabel: (applicationId: string) => string;
  /** Further tabs of the kind's own, between its settings and its applications. */
  tabs?: {
    value: string;
    label: string;
    count: (policy: T) => number;
    Tab: React.ComponentType<{ policy: T; onChange: (policy: T) => void }>;
  }[];
  /** The tab holding the kind's own settings. */
  settings: {
    label: string;
    /** Left out where the tab holds several settings, not a list to count. */
    count?: (policy: T) => number;
    /** What the settings still need before the policy can be activated: "Assign an operation". */
    missing?: (policy: T) => string | undefined;
    Tab: React.ComponentType<{ policy: T; onChange: (policy: T) => void }>;
  };
}
