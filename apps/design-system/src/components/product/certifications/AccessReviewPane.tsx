"use client";

import * as React from "react";
import { InfoBanner } from "@ds/components";
import { RiskDot } from "@/components/product/directory/RiskScoreChip";
import type { OwnerDecision } from "@/data/entitlement-owner-review";
import {
  itemOfPath,
  rejectEffect,
  settledBy,
  survivingPaths,
  unitOf,
  unitsOfRole,
  type AccessItem,
  type Decisions,
  type UserAccess,
} from "@/data/user-access-items";
import { formatDate } from "@/lib/datetime";
import { riskTier } from "@/lib/risk";
import {
  RejectNotice,
  TYPE_ICON,
  pathLabel,
  typeLabel,
} from "./accessReviewParts";
import {
  DecisionChip,
  DecisionForm,
  GrantNotice,
  RejectEffect,
  draftComplete,
  type DecisionDraft,
} from "./ReviewParts";

/** Only a rejection must say why (BR-CERT); the other decisions may. */
export const canSubmit = (d: DecisionDraft) =>
  draftComplete(
    d.decision === "reject"
      ? d
      : { ...d, justification: d.justification.trim() || "-" },
  );

export const SUBMIT_LABEL: Partial<Record<OwnerDecision, string>> = {
  approve: "Approve",
  reject: "Reject",
  conditional: "Approve Until Date",
  reassign: "Reassign",
};

const isHighRisk = (risk: number) =>
  ["high", "critical"].includes(riskTier(risk));

/**
 * What is behind one item of a person's access, and the decision on it: the right side of the review
 * drawer (`UserAccessDrawer`). With several items it holds only the decision, which then applies to
 * all of them (PDR-0015).
 */
export function AccessReviewPane({
  access,
  items,
  decisions,
  draft,
  locked,
  options,
  people,
  campaignEnd,
  onDraft,
  onOpenRole,
}: {
  access: UserAccess;
  items: AccessItem[];
  decisions: Decisions;
  draft: DecisionDraft;
  locked: boolean;
  options: OwnerDecision[];
  people: { id: string; name: string; email?: string }[];
  campaignEnd: string;
  onDraft: (d: DecisionDraft) => void;
  onOpenRole: (roleId: string) => void;
}) {
  const item = items.length === 1 ? items[0] : undefined;
  const unit = item?.type === "entitlement" ? unitOf(access, item) : undefined;
  const granted = item?.roleId ? unitsOfRole(access, item.roleId) : [];
  const settled = item && settledBy(access, item, decisions);
  // Roles rejected in this review no longer count as another way to the access.
  const livePaths = unit
    ? unit.paths.filter(
        (x) =>
          x.kind === "direct" ||
          x.ended ||
          decisions[itemOfPath(access, unit, x)?.id ?? ""]?.decision !==
            "reject",
      )
    : [];
  const saved = item && decisions[item.id];

  return (
    <div className="space-y-5">
      {granted.length > 0 && (
        <section>
          <h3 className="mb-2 text-body-sm-strong text-text-primary">{`Grants (${granted.length})`}</h3>
          {/* A role can grant hundreds: the list scrolls on its own, so the decision stays in reach. */}
          <ul className="ds-scroll max-h-[240px] overflow-y-auto rounded-md bg-subtle py-1">
            {granted.map((u) => {
              const own = u.paths.find((x) => x.sourceId === item?.roleId);
              const others = survivingPaths(access, u, decisions).filter(
                (x) => x.sourceId !== item?.roleId,
              );
              return (
                <li
                  key={u.entitlementId}
                  className="flex items-center justify-between gap-3 px-3 py-1.5 text-body-sm"
                >
                  <span className="flex min-w-0 items-center gap-2 text-text-primary">
                    <span className="truncate">{u.name}</span>
                    {isHighRisk(u.risk) && <RiskDot score={u.risk} />}
                    <span className="truncate text-caption text-text-secondary">
                      {u.applicationName}
                    </span>
                  </span>
                  <span className="shrink-0 text-caption text-text-secondary">
                    {own?.ended
                      ? `Ended ${formatDate(own.validUntil!)}`
                      : others.length
                        ? `Also through ${others.length === 1 ? pathLabel(others[0]) : `${others.length} others`}`
                        : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {unit && <GrantNotice paths={unit.paths} />}

      {settled ? (
        <InfoBanner
          description={`You rejected the account ${settled.name}, so this is removed with it.`}
        />
      ) : item && !item.decidable ? (
        <InfoBanner description="Only roles grant this, so it follows the decisions on those roles." />
      ) : locked ? (
        <section className="space-y-2">
          <h3 className="text-body-sm-strong text-text-primary">Decision</h3>
          <DecisionChip decision={saved?.decision} />
          {saved?.comment && (
            <p className="text-body-sm text-text-secondary">{saved.comment}</p>
          )}
        </section>
      ) : (
        <DecisionForm
          draft={draft}
          onChange={onDraft}
          people={people}
          options={options}
          framed
          justificationRequired={draft.decision === "reject"}
          subject={
            item?.type === "account"
              ? "account"
              : item?.type === "entitlement"
                ? "access"
                : "grant"
          }
          campaignEnd={campaignEnd}
          notice={
            draft.decision !== "reject" ? null : unit ? (
              <RejectEffect paths={livePaths} />
            ) : (
              <RejectNotice
                items={items}
                effect={rejectEffect(
                  access,
                  items.map((i) => i.id),
                  decisions,
                )}
                onOpenRole={item && !item.roleId ? onOpenRole : undefined}
              />
            )
          }
        />
      )}
    </div>
  );
}
