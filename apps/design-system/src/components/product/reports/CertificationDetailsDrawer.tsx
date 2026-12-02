"use client";

import * as React from "react";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import {
  Drawer,
  InfoRow,
  InfoRowGroup,
  SegmentedControl,
  StatusChip,
} from "@ds/components";
import { infoIcon } from "@/components/product/directory";
import { ApplicationCell } from "@/components/product/directory/appResources";
import { listApps } from "@/data/catalog";
import {
  INTERVAL_LABEL,
  TYPE_LABEL,
  type Certification,
} from "@/data/certifications";
import { campaignDueOn } from "@/data/campaign-review";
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
  const start = c.timeline.launchOn ?? c.createdOn;
  const [tab, setTab] = React.useState<"basic" | "apps">("basic");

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
          ]}
        />

        {tab === "apps" &&
          (apps.length ? (
            <ul className="space-y-2">
              {apps.map((a) => (
                <li
                  key={a.id}
                  className="rounded-md border border-border-subtle px-3 py-2.5 text-body-sm"
                >
                  <ApplicationCell id={a.id} name={a.name} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-sm text-text-secondary">
              No applications are in scope.
            </p>
          ))}

        {tab === "basic" && (
          <>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <ReportStateChip state={state} />
                <StatusChip
                  intent="neutral"
                  dot={false}
                  label={TYPE_LABEL[c.type]}
                />
              </div>
              {c.description && (
                <p className="mt-3 text-body-sm text-text-secondary">
                  {c.description}
                </p>
              )}
            </div>

            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">
                Schedule
              </h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
                  <InfoRow
                    icon={infoIcon.started}
                    label="Schedule Start"
                    value={formatDateTime(start)}
                  />
                  <InfoRow
                    icon={infoIcon.completed}
                    label="Schedule End"
                    value={formatDate(campaignDueOn(c))}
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
                    icon={infoIcon.trigger}
                    label="Launch Type"
                    value={
                      c.timeline.launchType === "manual"
                        ? "Manual"
                        : "Scheduled"
                    }
                  />
                </InfoRowGroup>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">
                Review
              </h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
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
                    icon={infoIcon.status}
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

            {/* Two date-times, so the dot separator rather than a middot, which already sits inside each. */}
            <p className="flex flex-wrap items-center gap-y-1 text-caption text-text-secondary">
              <span className="whitespace-nowrap">
                Created {formatDateTime(c.createdOn)}
              </span>
              <span
                aria-hidden
                className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle"
              />
              <span className="whitespace-nowrap">
                Last Updated {formatDateTime(c.updatedOn)}
              </span>
            </p>
          </>
        )}
      </div>
    </Drawer>
  );
}
