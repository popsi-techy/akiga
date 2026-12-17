import type * as React from 'react';
import type { ApplicationRow } from '@/data/directory';
import type { AppPolicy, PolicyDetails, PolicyStatus, PolicyStore } from '@/data/policy-store';

export const POLICY_STATUS: Record<PolicyStatus, { intent: 'success' | 'warning' | 'neutral'; label: string }> = {
  active: { intent: 'success', label: 'Active' },
  inactive: { intent: 'neutral', label: 'Inactive' },
  draft: { intent: 'warning', label: 'Draft' },
};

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
    count: (policy: T) => number;
    /** What the settings still need before the policy can be activated: "Assign an operation". */
    missing?: (policy: T) => string | undefined;
    Tab: React.ComponentType<{ policy: T; onChange: (policy: T) => void }>;
  };
}
