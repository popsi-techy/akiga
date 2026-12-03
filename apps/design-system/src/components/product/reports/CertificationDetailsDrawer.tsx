"use client";

import * as React from "react";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import {
  DataTable,
  Drawer,
  InfoRow,
  InfoRowGroup,
  SegmentedControl,
  StatusChip,
  type Column,
  IdentityCell,
} from "@ds/components";
import { applicationRowById } from "@/data/directory";
import { infoIcon } from "@/components/product/directory";
import { ApplicationCell } from "@/components/product/directory/appResources";
import { listApps } from "@/data/catalog";
import {
  INTERVAL_LABEL,
  OUTCOME_LABEL,
  TYPE_LABEL,
  type Certification,
} from "@/data/certifications";
import { campaignDueOn, campaignReviewers, type CampaignReviewer } from "@/data/campaign-review";
import { reviewerStatus } from "@/components/product/certifications/CampaignAnalysis";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { ReportStateChip } from "./ReportStateChip";
import type { ReportState } from "@/data/reports";

/**
 * What a report reader needs to know about the access certification behind the rows: what it
 * covered, when it ran, how long reviewers had, and when it was set up. Reports only; the
 * certification's own Configuration Details drawer (reviewers, outcome rules) stays with the
 * certification.
 */
export function CertificationDetailsDrawer({
  certification: c,
  state,
  onClose,
}: {
  certification: Certification;
  state: ReportState;
  onClose: () => void;
}) {
  const apps = listApps().filter((a) => c.applicationIds.includes(a.id));
  // Each application with its type: the same source as the application's own Overview.
  const appRows = apps.map((a) => ({
    id: a.id,
    name: a.name,
    appType: applicationRowById(a.id)?.appType || "Custom App",
  }));
  type AppRow = (typeof appRows)[number];
  const appColumns: Column<AppRow>[] = [
    {
      id: "name",
      header: "Application",
      width: "55%",
      sortable: true,
      value: (r) => r.name,
      render: (r) => <ApplicationCell id={r.id} name={r.name} />,
    },
    {
      id: "type",
      header: "Application Type",
      width: "45%",
      sortable: true,
      value: (r) => r.appType,
      render: (r) => (
        <span className="block truncate text-text-secondary">{r.appType}</span>
      ),
    },
  ];
  const start = c.timeline.launchOn ?? c.createdOn;
  const [tab, setTab] = React.useState<"basic" | "apps" | "reviewers">("basic");
  // Who reviewed, with how far each got: the same reviewers as the certification's analysis.
  const reviewers = React.useMemo(() => campaignReviewers(c), [c]);
  const reviewerColumns: Column<CampaignReviewer>[] = [
    {
      id: "name",
      header: "Reviewer",
      width: "50%",
      sortable: true,
      value: (r) => r.name,
      render: (r) => <IdentityCell name={r.name} email={r.email} />,
    },
    {
      id: "progress",
      header: "Items Reviewed",
      width: "25%",
      sortable: true,
      value: (r) => (r.items.length ? r.decided / r.items.length : 0),
      render: (r) => (
        <span className="tabular-nums text-text-primary">
          {r.decided}/{r.items.length}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      width: "25%",
      sortable: true,
      value: (r) => reviewerStatus(r).label,
      render: (r) => {
        const st = reviewerStatus(r);
        return <StatusChip intent={st.intent} label={st.label} />;
      },
    },
  ];

  return (
    <Drawer
      open
      onClose={onClose}
      width={560}
      icon={<InfoOutlined />}
      title="Certification Details"
      subtitle={c.name}
    >
      <div className="space-y-6">
        <SegmentedControl
          variant="compact"
          ariaLabel="Certification details section"
          value={tab}
          onChange={setTab}
          options={[
            { value: "basic", label: "Basic Details" },
            { value: "apps", label: `Applications Covered (${apps.length})` },
            { value: "reviewers", label: `Reviewers (${reviewers.length})` },
          ]}
        />

        {tab === "apps" && (
          <DataTable
            layout="fixed"
            columns={appColumns}
            rows={appRows}
            emptyTitle="No Applications"
            emptyMessage="No applications are in scope."
          />
        )}

        {tab === "reviewers" && (
          <DataTable
            layout="fixed"
            columns={reviewerColumns}
            rows={reviewers}
            emptyTitle="No Reviewers"
            emptyMessage="Reviewers are assigned when the access certification launches."
          />
        )}

        {tab === "basic" && (
          // Overview (what it is), Review Configuration (what a decision does), Timeline (when it runs).
          <div className="space-y-4">
            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">
                Overview
              </h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
                  <InfoRow
                    icon={infoIcon.status}
                    label="Status"
                    value={<ReportStateChip state={state} />}
                  />
                  <InfoRow
                    icon={infoIcon.type}
                    label="Type"
                    value={
                      <StatusChip
                        intent="neutral"
                        dot={false}
                        label={TYPE_LABEL[c.type]}
                      />
                    }
                  />
                  <InfoRow
                    icon={infoIcon.id}
                    label="Name"
                    valueWrap
                    value={c.name}
                  />
                  {c.description && (
                    <InfoRow
                      icon={infoIcon.subject}
                      label="Description"
                      valueWrap
                      value={c.description}
                    />
                  )}
                  <InfoRow
                    icon={infoIcon.created}
                    label="Created"
                    value={formatDateTime(c.createdOn)}
                  />
                  <InfoRow
                    icon={infoIcon.updated}
                    label="Last Updated"
                    value={formatDateTime(c.updatedOn)}
                  />
                </InfoRowGroup>
              </div>
            </section>

            {/* The two halves of the certification's setup, as its wizard splits them: what a
                decision does (Review Configuration), and when it runs (Timeline). */}
            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">
                Review Configuration
              </h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
                  {c.type === "orphan-account" ? (
                    <InfoRow
                      icon={infoIcon.outcome}
                      label="Decisions"
                      value="Delete, Link to User Identity or Ignore"
                    />
                  ) : (
                    <>
                      <InfoRow
                        icon={infoIcon.outcome}
                        label="If Rejected"
                        value={OUTCOME_LABEL[c.outcome.rejection]}
                      />
                      <InfoRow
                        icon={infoIcon.duration}
                        label="If No Response"
                        value={OUTCOME_LABEL[c.outcome.noReview]}
                      />
                      <InfoRow
                        icon={infoIcon.baseline}
                        label="Conditional Certification"
                        value={
                          c.outcome.conditionalCertification
                            ? "Allowed"
                            : "Not Allowed"
                        }
                      />
                      <InfoRow
                        icon={infoIcon.steps}
                        label="Bulk Action"
                        value={c.outcome.bulkAction ? "Allowed" : "Not Allowed"}
                      />
                    </>
                  )}
                </InfoRowGroup>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">
                Timeline
              </h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
                  <InfoRow
                    icon={infoIcon.trigger}
                    label="Launch Type"
                    value={
                      c.timeline.launchType === "manual"
                        ? "Manual"
                        : "Scheduled"
                    }
                  />
                  <InfoRow
                    icon={infoIcon.started}
                    label="Schedule Start"
                    value={formatDateTime(start)}
                  />
                  <InfoRow
                    icon={infoIcon.completed}
                    label="Schedule End"
                    value={formatDateTime(campaignDueOn(c))}
                  />
                  <InfoRow
                    icon={infoIcon.cadence}
                    label="Recurrence"
                    value={INTERVAL_LABEL[c.timeline.interval]}
                  />
                  {c.timeline.recurrenceEndOn && (
                    <InfoRow
                      icon={infoIcon.completed}
                      label="Recurrence Ends"
                      value={formatDate(c.timeline.recurrenceEndOn)}
                    />
                  )}
                  <InfoRow
                    icon={infoIcon.duration}
                    label="Review Window"
                    value={
                      c.timeline.reviewDurationDays
                        ? `${c.timeline.reviewDurationDays} days`
                        : "—"
                    }
                  />
                  <InfoRow
                    icon={infoIcon.cadence}
                    label="Review Extension"
                    value={
                      c.timeline.allowReviewersToExtend
                        ? "Allowed"
                        : "Not Allowed"
                    }
                  />
                </InfoRowGroup>
              </div>
            </section>
          </div>
        )}
      </div>
    </Drawer>
  );
}
