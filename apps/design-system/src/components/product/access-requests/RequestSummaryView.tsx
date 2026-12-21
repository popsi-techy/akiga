"use client";

import * as React from "react";
import MoreTimeOutlined from "@mui/icons-material/MoreTimeOutlined";
import ManageAccounts from "@mui/icons-material/ManageAccounts";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import UpdateOutlined from "@mui/icons-material/UpdateOutlined";
import ReplayOutlined from "@mui/icons-material/ReplayOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import {
  Avatar,
  Button,
  DataTable,
  FileAttachmentField,
  InfoTip,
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
  ExtendAccessDrawer,
  type ExtendItem,
} from "@/components/product/enduser/ExtendAccessDrawer";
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
type DrawerMode = "extend" | "resubmit";

/**
 * A finished access request, read-only.
 *
 * Once a request is completed, partially completed or expired there is nothing left to
 * decide, so reopening the three-step wizard just to look at it is noise. This is the
 * record instead: who it was for and when, and the outcome of each item it asked for. A
 * granted item can be extended; one that was rejected or failed to provision can be
 * resubmitted.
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
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [extendItems, setExtendItems] = React.useState<ExtendItem[] | null>(
    null,
  );
  const [drawerMode, setDrawerMode] = React.useState<DrawerMode>("extend");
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

  // A row is resubmitted rather than extended when it was never granted — this item was
  // rejected or failed to provision. Everything else was granted and can be extended.
  const isResubmittable = (i: ItemRow) =>
    ["Rejected", "Failed"].includes(outcomeOf(i).label);
  // A pending item has not been decided yet: nothing to resubmit, nothing granted to extend.
  const isExtendable = (i: ItemRow) =>
    !isResubmittable(i) && !["Pending", "Expired"].includes(outcomeOf(i).label);

  const asExtendItems = (rs: ItemRow[]): ExtendItem[] =>
    rs.map((r) => ({
      id: r.id,
      name: r.entitlementName,
      kind: request.type,
      source: request.type === "entitlement" ? r.applicationName || noun : noun,
      application:
        request.type === "entitlement"
          ? r.applicationName || undefined
          : undefined,
      risk: r.risk,
      accessTill:
        r.accessDurationKind === "permanent"
          ? null
          : (r.accessDurationUntil ?? null),
    }));

  const openExtend = (ids: string[]) => {
    const picked = rows.filter((r) => ids.includes(r.id));
    if (!picked.length) return;
    setDrawerMode("extend");
    setExtendItems(asExtendItems(picked));
  };
  const openResubmit = (ids?: string[]) => {
    const picked = ids ? rows.filter((r) => ids.includes(r.id)) : rows;
    if (!picked.length) return;
    setDrawerMode("resubmit");
    setExtendItems(asExtendItems(picked));
  };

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
        // A failed item says why behind an info icon, so every row stays one line.
        return (
          <div className="flex min-w-0 items-center gap-1.5">
            <StatusChip intent={o.intent} label={o.label} />
            {reason && (
              <InfoTip
                content={reason}
                label={`Why ${i.entitlementName} Failed`}
              />
            )}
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
      width: 200,
      align: "right",
      wrap: true,
      // One action per row, so a direct text link reads clearer than a kebab. A row that
      // was never granted (rejected, or failed to provision) is resubmitted; one that was
      // granted is extended.
      render: (i) => {
        const resubmit = isResubmittable(i);
        const extend = isExtendable(i);
        return (
          <div className="flex items-center justify-end gap-3">
            {resubmit || extend ? (
              <TextAction
                icon={resubmit ? <ReplayOutlined /> : <MoreTimeOutlined />}
                onClick={() =>
                  resubmit ? openResubmit([i.id]) : openExtend([i.id])
                }
                ariaLabel={`${resubmit ? "Resubmit Request For" : "Extend Access For"} ${i.entitlementName}`}
              >
                {resubmit ? "Resubmit Request" : "Extend Access"}
              </TextAction>
            ) : null}
            {/* What happened to this item: requested, each approval, then granted or failed. */}
            <Tooltip title="View Timeline">
              <button
                type="button"
                onClick={() => setTimelineFor(i)}
                aria-label={`View Timeline For ${i.entitlementName}`}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md p-0 text-icon-subtle transition-colors hover:bg-surface-hover hover:text-text-primary"
              >
                <HistoryOutlined sx={{ fontSize: 18 }} />
              </button>
            </Tooltip>
          </div>
        );
      },
    },
  ];

  const resubmitCopy = {
    title: "Resubmit Request",
    subtitle: "Set the tenure, add a justification, and resubmit for approval.",
    submitLabel: "Resubmit Request",
    submitToast: (n: number) =>
      `Request resubmitted for ${n} ${n === 1 ? "item" : "items"}. Your approver will review it.`,
  };

  // The note above the resubmit table depends on why these items are back here.
  // A rejection is a decision — show the justification the reviewer wrote. A provisioning
  // failure is a workflow error, and resubmitting alone will not fix it.
  const resubmitRows =
    drawerMode === "resubmit" && extendItems
      ? rows.filter((r) => extendItems.some((item) => item.id === r.id))
      : [];
  const resubmitFailed = resubmitRows.filter(
    (r) => outcomeOf(r).label === "Failed",
  );
  const resubmitRejected = resubmitRows.filter(
    (r) => outcomeOf(r).label === "Rejected",
  );
  const rejectionNotes = [
    ...new Set(
      resubmitRejected
        .map((r) => {
          const note = r.decisionNote?.trim();
          if (note) return note;
          return request.decision?.action === "rejected"
            ? request.decision.justification.trim()
            : "";
        })
        .filter(Boolean),
    ),
  ];
  const resubmitNotices: {
    tone: "warning";
    title: string;
    description: string;
  }[] = [];
  if (resubmitRejected.length > 0 && rejectionNotes.length > 0) {
    resubmitNotices.push({
      tone: "warning",
      title: "Rejected",
      description: rejectionNotes.join(" "),
    });
  }
  if (resubmitFailed.length > 0) {
    resubmitNotices.push({
      tone: "warning",
      title: "Provisioning failed due to a workflow error",
      description:
        "It is advised to contact your administrator to resolve the workflow before resubmitting.",
    });
  }

  // A selection can straddle both kinds, and each is a different bulk action: a row that
  // was never granted is resubmitted, never extended. Each button acts only on the
  // matching subset, so extend is suppressed for failed/rejected rows.
  const selectedRows = rows.filter((r) => selectedIds.includes(r.id));
  const extendableSelectedIds = selectedRows
    .filter((r) => isExtendable(r))
    .map((r) => r.id);
  const resubmitSelectedIds = selectedRows
    .filter((r) => isResubmittable(r))
    .map((r) => r.id);

  // Every rejected item on the request — the banner's one-tap "resubmit them all".
  const rejectedRows = rows.filter((r) => outcomeOf(r).label === "Rejected");
  // Items that failed to provision within an otherwise-finished request — surfaced as a
  // count in the header so a partial failure reads at a glance.
  const failedRows = rows.filter((r) => outcomeOf(r).label === "Failed");
  const nounLower = noun.toLowerCase();
  const totalNoun = rows.length === 1 ? nounLower : `${nounLower}s`;
  const rejectedNoun = rejectedRows.length === 1 ? nounLower : `${nounLower}s`;
  const failedNoun = failedRows.length === 1 ? nounLower : `${nounLower}s`;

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
                : `Resubmit the failed ${failedNoun} to try again.`
            }
            action={
              <Button
                size="sm"
                variant="secondary"
                startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />}
                onClick={() => openResubmit(failedRows.map((r) => r.id))}
              >
                {`Resubmit failed ${failedNoun}`}
              </Button>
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
            description={`Resubmit the rejected ${rejectedNoun} to send ${rejectedRows.length === 1 ? "it" : "them"} for another review.`}
            action={
              <Button
                size="sm"
                variant="secondary"
                startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />}
                onClick={() => openResubmit(rejectedRows.map((r) => r.id))}
              >
                {`Resubmit rejected ${rejectedNoun}`}
              </Button>
            }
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
              // Nothing to act on while every item waits for a decision.
              selectable={rows.some(
                (r) => isResubmittable(r) || isExtendable(r),
              )}
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
              highlightSelectedRows={false}
              selectionToolbar={
                <>
                  {extendableSelectedIds.length > 0 && (
                    <Button
                      size="sm"
                      variant="tertiary"
                      startIcon={<UpdateOutlined sx={{ fontSize: 18 }} />}
                      onClick={() => openExtend(extendableSelectedIds)}
                    >
                      Extend access ({extendableSelectedIds.length})
                    </Button>
                  )}
                  {resubmitSelectedIds.length > 0 && (
                    <Button
                      size="sm"
                      variant="tertiary"
                      startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />}
                      onClick={() => openResubmit(resubmitSelectedIds)}
                    >
                      Resubmit request ({resubmitSelectedIds.length})
                    </Button>
                  )}
                </>
              }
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

      <ExtendAccessDrawer
        open={extendItems !== null}
        items={extendItems ?? []}
        onClose={() => setExtendItems(null)}
        onSubmitted={() => setSelectedIds([])}
        {...(drawerMode === "resubmit"
          ? { ...resubmitCopy, notices: resubmitNotices }
          : {})}
      />
      <RequestItemTimelineDrawer
        item={timelineFor}
        events={timelineFor ? itemTimeline(request, timelineFor) : []}
        onClose={() => setTimelineFor(null)}
      />
    </DetailShell>
  );
}

export default RequestSummaryView;
