"use client";

import * as React from "react";
import { StatusChip, useToast } from "@ds/components";
import type { Certification } from "@/data/certifications";
import { listUserIdentities } from "@/data/directory";
import { decideItems, reviewState } from "@/data/entitlement-owner-review";
import { listReviews } from "@/data/sod";
import type { DirectReport } from "@/data/user-manager-review";
import {
  ACCESS_DECISIONS,
  CONDITIONAL_DECISIONS,
  DECISION_LABEL,
  type DecisionDraft,
} from "./ReviewParts";
import {
  UserAccessDrawer,
  groupsOf,
  isOpen,
  worryOf,
} from "./UserAccessDrawer";

/**
 * One direct report's access, reviewed in one drawer opened straight from the manager's list
 * (PDR-0015): the list follows how it was granted (roles, then each application's account with what
 * sits on it), and it opens on the riskiest open item. Bulk Action takes one decision for several items. What a
 * decision does follows PDR-0010.
 */
export function UserAccessReview({
  campaign,
  report,
  managerId,
  state,
  campaignEnd,
  onState,
  onClose,
}: {
  campaign: Certification;
  report: DirectReport;
  managerId: string;
  state: ReturnType<typeof reviewState>;
  campaignEnd: string;
  onState: (next: ReturnType<typeof reviewState>) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const { identity, access } = report;
  const { decisions } = state;
  const locked = Boolean(state.submittedAt);
  const open = isOpen(access, decisions);
  const conflict = listReviews().some(
    (r) => r.userName === identity.name && r.status !== "completed",
  );
  const people = listUserIdentities()
    .filter(
      (u) =>
        u.kind === "internal" && u.id !== managerId && u.id !== identity.id,
    )
    .map((u) => ({ id: u.id, name: u.name, email: u.email }));

  // Opens on the riskiest item still open, else the first. Fixed for the drawer's life.
  const [startId] = React.useState(() => {
    const flat = groupsOf(access).flatMap((g) => g.items);
    const waiting = flat.filter(open).sort((a, b) => worryOf(b) - worryOf(a));
    return (waiting[0] ?? flat[0])?.id ?? "";
  });

  const decide = (ids: string[], d: DecisionDraft) => {
    if (!d.decision) return;
    const s = decideItems(
      campaign.id,
      ids,
      d.decision,
      d.justification.trim(),
      people.find((p) => p.id === d.reassignTo),
      d.validUntil,
    );
    onState({ ...s });
    if (ids.length > 1)
      toast.success(
        `${ids.length} items ${DECISION_LABEL[d.decision].toLowerCase()}.`,
      );
  };

  if (!startId) return null;

  return (
    <UserAccessDrawer
      access={access}
      name={identity.name}
      startId={startId}
      decisions={decisions}
      locked={locked}
      options={
        campaign.outcome.conditionalCertification
          ? CONDITIONAL_DECISIONS
          : ACCESS_DECISIONS
      }
      people={people}
      campaignEnd={campaignEnd}
      onDecide={decide}
      onClose={onClose}
      flag={
        conflict ? (
          <StatusChip intent="danger" label="Open SoD Policy Violation" />
        ) : undefined
      }
    />
  );
}
