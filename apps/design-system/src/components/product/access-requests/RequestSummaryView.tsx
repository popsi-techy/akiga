"use client";

import * as React from "react";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import {
  Avatar,
  DataTable,
  FileAttachmentField,
  InfoBanner,
  Input,
  StatusChip,
  Tabs,
  Tooltip,
  type Column,
  type StatusIntent,
  TextAction,
} from "@ds/components";
import { DetailShell } from "@/components/product/directory";
import {
  type AccessRequest,
  type AccessRequestItem,
  type AccessRequestType,
} from "@/data/access-request-types";
import {
  endUserStatusOf,
  itemTimeline,
  requestItems,
} from "@/data/access-requests";
import { formatDateTime } from "@/lib/datetime";
import { EndUserRequestStatusChip } from "./endUserLabels";
import { ApplicationCell } from "@/components/product/directory/appResources";
import { EntitlementNameWithInfo } from "@/components/product/sod/AccessDetails";
import { DurationLabel } from "./requestItemParts";
import { RequestItemTimelineDrawer } from "./RequestItemTimelineDrawer";
import { HeaderFacts } from "@/components/product/requests/HeaderFacts";
import { JustificationInset } from "@/components/product/requests/JustificationInset";

export const TYPE_NOUN: Record<AccessRequestType, string> = {
  entitlement: "Entitlement",
  application: "Application",
  role: "Role",
};

/** Search placeholder example per request type (ADR-0024). */
const TYPE_EXAMPLE: Record<AccessRequestType, string> = {
  entitlement: "Sales User",
  application: "Salesforce",
  role: "Finance Analyst",
};

type ItemRow = AccessRequestItem & { id: string };

/**
 * A finished access request, read-only.
 *
 * Once a request is completed, partially completed or expired there is nothing left to
 * decide, so reopening the three-step wizard just to look at it is noise. This is the
 * record instead: who it was for and when, the outcome of each item it asked for, and each
 * item's timeline.
 */
export function RequestSummaryView({ request }: { request: AccessRequest }) {
  const status = endUserStatusOf(request);
  const noun = TYPE_NOUN[request.type];
  const items = requestItems(request);
  const rows: ItemRow[] = React.useMemo(
    () =>
      items.map((it, i) => ({ ...it, id: it.entitlementId || `item-${i}` })),
    [items],
  );

  const [query, setQuery] = React.useState("");
  const [timelineFor, setTimelineFor] = React.useState<ItemRow | null>(null);

  const q = query.trim().toLowerCase();
  const visibleRows = rows.filter(
    (r) =>
      !q ||
      `${r.entitlementName} ${r.applicationName}`.toLowerCase().includes(q),
  );

  // An expiry only counts once it has passed: a pending request's is still ahead.
  const lastModified =
    request.decision?.decidedAt ??
    (status === "expired" ? request.expiresAt : undefined) ??
    request.submittedAt;

  // The request-level outcome, used for items that don't carry their own decision. A
  // partially-completed request reached decisions, so its undecided items read as granted.
  const requestOutcome: { label: string; intent: StatusIntent } =
    status === "completed" || status === "partial"
      ? { label: "Approved", intent: "success" }
      : status === "rejected"
        ? { label: "Rejected", intent: "danger" }
        : status === "expired"
          ? { label: "Expired", intent: "neutral" }
          : { label: "Pending", intent: "warning" };

  // A finished request can mix outcomes, so each item's status comes from its own
  // `outcome` when it has one, falling back to the request-level result.
  const outcomeOf = (i: ItemRow): { label: string; intent: StatusIntent } =>
    i.outcome === "provisioned"
      ? { label: "Provisioned", intent: "success" }
      : i.outcome === "approved"
        ? { label: "Approved", intent: "success" }
        : i.outcome === "rejected"
          ? { label: "Rejected", intent: "danger" }
          : i.outcome === "failed"
            ? { label: "Failed", intent: "danger" }
            : requestOutcome;

  // Why an item failed, shown on hover next to its status. Approvals are in its timeline.
  const failureReason = (i: ItemRow): string | undefined =>
    outcomeOf(i).label === "Failed" ? i.decisionNote : undefined;

  const columns: Column<ItemRow>[] = [
    {
      id: "name",
      header: `${noun} Name`,
      width: 280,
      wrap: true,
      value: (i) => i.entitlementName,
      render: (i) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={i.entitlementName} size="s" kind="entity" />
          {request.type === "entitlement" ? (
            <EntitlementNameWithInfo
              id={i.entitlementId}
              name={i.entitlementName}
              appId={i.applicationId}
              appName={i.applicationName ?? ""}
              description={i.description}
              risk={i.risk}
            />
          ) : (
            <span className="min-w-0 truncate text-body-sm-strong text-text-primary">
              {i.entitlementName}
            </span>
          )}
        </div>
      ),
    },
    // Only an entitlement belongs to a separate application. A role has none, and an
    // application request's name column already is that application.
    ...(request.type === "entitlement"
      ? [
          {
            id: "application",
            header: "Application",
            width: 200,
            value: (i: ItemRow) => i.applicationName,
            render: (i: ItemRow) => (
              <ApplicationCell name={i.applicationName} />
            ),
          } as Column<ItemRow>,
        ]
      : []),
    {
      id: "status",
      header: "Status",
      width: 220,
      wrap: true,
      // One status per item, with the approval it passed or the reason it failed under it.
      // The approvers' notes are in the item's timeline.
      render: (i) => {
        const o = outcomeOf(i);
        const reason = failureReason(i);
        // The icon opens the item's timeline, so it is link blue, not a grey InfoTip (ADR-0048).
        return (
          <div className="flex min-w-0 items-center gap-1.5">
            <StatusChip intent={o.intent} label={o.label} />
            {/* Every status opens the item's timeline; a failure says why on hover first. */}
            <Tooltip
              title={
                reason
                  ? `${reason} Select to view the timeline.`
                  : "View Timeline"
              }
            >
              <button
                type="button"
                onClick={() => setTimelineFor(i)}
                aria-label={`${reason ? `Why ${i.entitlementName} Failed` : `${o.label}: ${i.entitlementName}`}, View Timeline`}
                className="inline-grid shrink-0 place-items-center rounded-full p-0 text-text-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                <InfoOutlined sx={{ fontSize: 14 }} />
              </button>
            </Tooltip>
          </div>
        );
      },
    },
    {
      id: "tenure",
      header: "Access Until",
      width: 170,
      wrap: true,
      render: (i) => <DurationLabel item={i} />,
    },
    {
      id: "actions",
      header: "Actions",
      width: 150,
      align: "right",
      // What happened to this item: requested, each approval, then granted or failed.
      render: (i) => (
        <TextAction
          icon={<HistoryOutlined />}
          onClick={() => setTimelineFor(i)}
          ariaLabel={`View Timeline For ${i.entitlementName}`}
        >
          View Timeline
        </TextAction>
      ),
    },
  ];

  const rejectedRows = rows.filter((r) => outcomeOf(r).label === "Rejected");
  // Items that failed to provision within an otherwise-finished request — surfaced as a
  // count in the header so a partial failure reads at a glance.
  const failedRows = rows.filter((r) => outcomeOf(r).label === "Failed");
  const nounLower = noun.toLowerCase();
  const totalNoun = rows.length === 1 ? nounLower : `${nounLower}s`;

  return (
    <DetailShell
      avatar={<Avatar name={request.reference} kind="entity" size="md" />}
      title={request.reference}
      // Who, for whom and when, as on the admin request page.
      description={
        <HeaderFacts
          facts={[
            { label: "Requested by", value: request.requestedByName },
            {
              label: "Requested for",
              value:
                request.requestedForId === request.requestedById
                  ? "Self"
                  : request.requestedForName,
            },
            { label: "Created", value: formatDateTime(request.submittedAt) },
            { label: "Last modified", value: formatDateTime(lastModified) },
          ]}
        />
      }
      chips={
        <>
          <EndUserRequestStatusChip
            status={status}
            failedCount={failedRows.length}
            total={rows.length}
          />
          <StatusChip intent="neutral" dot={false} label={noun} />
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        {/* A partial failure — the request finished but some items didn't provision. This
            is an error to resolve, so it leads in danger tone with the reason and a
            one-tap resubmit, above the softer rejected note. */}
        {failedRows.length > 0 && (
          <InfoBanner
            tone="danger"
            className="shrink-0"
            title={`${failedRows.length} of ${rows.length} ${totalNoun} failed to provision`}
            description={
              failedRows.length === 1 && failedRows[0].decisionNote
                ? failedRows[0].decisionNote
                : "Open an item's timeline to see why it failed."
            }
          />
        )}

        {/* A completed request can still have had items turned down. Flag it once at the
            top with a shortcut to resubmit all of them, rather than making the reader find
            each rejected row and act on it one at a time. */}
        {rejectedRows.length > 0 && (
          <InfoBanner
            tone="warning"
            className="shrink-0"
            title={`${rejectedRows.length} of ${rows.length} ${totalNoun} rejected`}
            description="Open an item's timeline to see who rejected it and why."
          />
        )}

        {/* As on the reviewer's page: the requester's reason, then the files that back it up. */}
        {/* No card around it: the inset is already the frame, and a box in a box only adds
            height. */}
        <div className="flex shrink-0 flex-col gap-3">
          <JustificationInset
            text={request.businessJustification}
            reason={request.justificationReason}
          />
          {(request.attachments?.length ?? 0) > 0 && (
            <FileAttachmentField
              label="Attachments"
              files={request.attachments ?? []}
              readOnly
              itemVariant="outlined"
            />
          )}
        </div>

        <section
          aria-label={`Requested ${noun.toLowerCase()}s`}
          className="flex min-h-0 flex-1 flex-col"
        >
          <Tabs
            aria-label="Requested Items"
            value="items"
            onChange={() => undefined}
            items={[
              {
                value: "items",
                label: `Requested ${noun}s`,
                count: rows.length,
              },
            ]}
          />
          <div className="mb-3 mt-3 w-full shrink-0 sm:w-[280px]">
            <Input
              size="sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${noun.toLowerCase()}s e.g. ${TYPE_EXAMPLE[request.type]}`}
              aria-label={`Search ${noun.toLowerCase()}s`}
              startAdornment={
                <SearchOutlined
                  sx={{ fontSize: 18 }}
                  className="text-icon-subtle"
                />
              }
            />
          </div>
          <div className="min-h-0 flex-1">
            <DataTable<ItemRow>
              layout="fixed"
              columns={columns}
              rows={visibleRows}
              emptyTitle={q ? "No Items Match" : "No Items"}
              emptyMessage={
                q
                  ? "Try a different search term."
                  : "This request did not include any items."
              }
            />
          </div>
        </section>
      </div>

      <RequestItemTimelineDrawer
        item={timelineFor}
        events={timelineFor ? itemTimeline(request, timelineFor) : []}
        requestId={request.id}
        type={request.type}
        onClose={() => setTimelineFor(null)}
      />
    </DetailShell>
  );
}

export default RequestSummaryView;
