"use client";

import * as React from "react";
import SendOutlined from "@mui/icons-material/SendOutlined";
import MoreTimeOutlined from "@mui/icons-material/MoreTimeOutlined";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import CancelOutlined from "@mui/icons-material/CancelOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import HourglassEmptyOutlined from "@mui/icons-material/HourglassEmptyOutlined";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import {
  Button,
  Drawer,
  TimelineItem,
  type TimelineTone,
} from "@ds/components";
import type {
  AccessRequestItem,
  AccessRequestItemEvent,
  AccessRequestType,
} from "@/data/access-request-types";
import { itemProvisioning } from "@/data/request-provisioning";
import { formatDate, formatDateTime } from "@/lib/datetime";
import { RequestKindChip } from "./requestItemParts";

const EVENT_META: Record<
  AccessRequestItemEvent["kind"],
  { icon: React.ReactNode; tone: TimelineTone; title: string }
> = {
  requested: {
    icon: <SendOutlined sx={{ fontSize: 18 }} />,
    tone: "info",
    title: "Access Requested",
  },
  extension: {
    icon: <MoreTimeOutlined sx={{ fontSize: 18 }} />,
    tone: "info",
    title: "Extension Requested",
  },
  approved: {
    icon: <CheckCircleOutlined sx={{ fontSize: 18 }} />,
    tone: "success",
    title: "Approved",
  },
  rejected: {
    icon: <CancelOutlined sx={{ fontSize: 18 }} />,
    tone: "danger",
    title: "Rejected",
  },
  granted: {
    icon: <KeyOutlined sx={{ fontSize: 18 }} />,
    tone: "success",
    title: "Access Provisioned",
  },
  failed: {
    icon: <ErrorOutline sx={{ fontSize: 18 }} />,
    tone: "danger",
    title: "Provisioning Failed",
  },
};

/** One card on the rail. A step still waiting has no time yet. */
type Row = {
  key: string;
  icon: React.ReactNode;
  tone: TimelineTone;
  title: string;
  at?: string;
  lines: string[];
  note?: string;
};

/**
 * The events as cards, with provisioning told as it happens: approval does not put the access in the
 * application, the provisioning task does. A grant becomes that task, done by the connector or by a
 * fulfiller, at the time it finished; an approved item still waiting shows the open task.
 */
function rowsOf(
  events: AccessRequestItemEvent[],
  item: AccessRequestItem,
  requestId: string,
  type: AccessRequestType,
): Row[] {
  const approvedAt =
    events.find((e) => e.kind === "approved")?.at ??
    events[0]?.at ??
    new Date().toISOString();
  const task = itemProvisioning(requestId, type, item, approvedAt);
  const how =
    task.mode === "Automated"
      ? `Automatically, through the connector · Task ${task.reference}`
      : `By ${task.assignee ?? "the fulfiller"} · Task ${task.reference}`;
  const rows: Row[] = events.map((e, i) => {
    const meta = EVENT_META[e.kind];
    const stage =
      e.kind === "approved" || e.kind === "rejected" ? e.stage : undefined;
    if (e.kind === "granted") {
      return {
        key: `granted-${i}`,
        icon: meta.icon,
        tone: meta.tone,
        title: meta.title,
        at: task.doneAt,
        lines: [how, durationOf(item)],
      };
    }
    if (e.kind === "failed") {
      return {
        key: `failed-${i}`,
        icon: meta.icon,
        tone: meta.tone,
        title: meta.title,
        at: e.at,
        lines: [`Task ${task.reference}`],
        note: e.detail,
      };
    }
    const detail = eventDetail(e, item);
    return {
      key: `${e.kind}-${i}`,
      icon: meta.icon,
      tone: meta.tone,
      title: meta.title,
      at: e.at,
      lines: [
        [stage, e.by ? `By ${e.by}` : "", detail].filter(Boolean).join(" · "),
      ].filter(Boolean),
      note: e.note,
    };
  });
  // A connector finishes within minutes of the approval, so only a manual task is still open later.
  const last = events[events.length - 1];
  if (last?.kind === "approved") {
    rows.push(
      task.mode === "Automated"
        ? {
            key: "granted",
            icon: EVENT_META.granted.icon,
            tone: EVENT_META.granted.tone,
            title: EVENT_META.granted.title,
            at: task.doneAt,
            lines: [how, durationOf(item)],
          }
        : {
            key: "provisioning",
            icon: <HourglassEmptyOutlined sx={{ fontSize: 18 }} />,
            tone: "warning",
            title: "Waiting for Fulfillment",
            lines: [
              `Task ${task.reference} assigned to ${task.assignee ?? "the fulfiller"}`,
            ],
          },
    );
  }
  return rows;
}

/** How long the access lasts, under the provisioned step. */
function durationOf(item: AccessRequestItem): string {
  if (item.accessDurationKind === "permanent" || !item.accessDurationUntil)
    return "Permanent access";
  return `${item.extendsFrom ? "Extended until" : "Until"} ${formatDate(item.accessDurationUntil)}`;
}

/**
 * One requested item's history in the Design System timeline, the same rail as the SoD
 * resolution's decision history: a status node per event and a card with the time, what
 * happened, who did it and any note.
 */
export function RequestItemTimelineDrawer({
  item,
  events,
  requestId,
  type,
  onClose,
}: {
  item: AccessRequestItem | null;
  events: AccessRequestItemEvent[];
  /** The request the item is on, and what it asks for: they name the provisioning task. */
  requestId: string;
  type: AccessRequestType;
  onClose: () => void;
}) {
  const rows = item ? rowsOf(events, item, requestId, type) : [];
  return (
    <Drawer
      open={item !== null}
      onClose={onClose}
      // The item is the drawer's subject, so it leads the header rather than a card below it.
      title={
        item ? (
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate">{item.entitlementName}</span>
            <RequestKindChip item={item} />
          </span>
        ) : (
          "Timeline"
        )
      }
      subtitle={
        item
          ? ["Timeline", item.applicationName].filter(Boolean).join(" · ")
          : undefined
      }
      icon={<HistoryOutlined />}
      width={480}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {item && (
        <ol className="m-0 list-none p-0">
          {rows.map((r, i) => (
            <TimelineItem
              key={r.key}
              icon={r.icon}
              tone={r.tone}
              first={i === 0}
              last={i === rows.length - 1}
            >
              <article className="rounded-xl bg-subtle p-4">
                {r.at ? (
                  <time
                    dateTime={r.at}
                    className="mb-2 block text-body-sm-strong tabular-nums text-text-primary"
                  >
                    {formatDateTime(r.at)}
                  </time>
                ) : null}
                <p className="text-body-sm-strong text-text-primary">
                  {r.title}
                </p>
                {r.lines.map((l) => (
                  <p
                    key={l}
                    className="mt-1 text-caption leading-5 text-text-secondary"
                  >
                    {l}
                  </p>
                ))}
                {r.note && (
                  <p className="mt-2.5 rounded-lg bg-surface px-3 py-2 text-body-sm text-text-primary">
                    {r.note}
                  </p>
                )}
              </article>
            </TimelineItem>
          ))}
        </ol>
      )}
    </Drawer>
  );
}

/** The second line under an event: its own detail, or for an extension, the dates it moves between. */
function eventDetail(
  e: AccessRequestItemEvent,
  item: AccessRequestItem,
): string {
  if (e.detail) return e.detail;
  if (e.kind === "extension" && item.extendsFrom && item.accessDurationUntil) {
    return `${formatDate(item.extendsFrom)} → ${formatDate(item.accessDurationUntil)}`;
  }
  return "";
}
