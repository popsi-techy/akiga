'use client';

import * as React from 'react';
import SendOutlined from '@mui/icons-material/SendOutlined';
import MoreTimeOutlined from '@mui/icons-material/MoreTimeOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { Button, Drawer, TimelineItem, type TimelineTone } from '@ds/components';
import type { AccessRequestItem, AccessRequestItemEvent } from '@/data/access-request-types';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { RequestKindChip } from './requestItemParts';

const EVENT_META: Record<AccessRequestItemEvent['kind'], { icon: React.ReactNode; tone: TimelineTone; title: string }> = {
  requested: { icon: <SendOutlined sx={{ fontSize: 18 }} />, tone: 'info', title: 'Access Requested' },
  extension: { icon: <MoreTimeOutlined sx={{ fontSize: 18 }} />, tone: 'info', title: 'Extension Requested' },
  approved: { icon: <CheckCircleOutlined sx={{ fontSize: 18 }} />, tone: 'success', title: 'Approved' },
  rejected: { icon: <CancelOutlined sx={{ fontSize: 18 }} />, tone: 'danger', title: 'Rejected' },
  granted: { icon: <KeyOutlined sx={{ fontSize: 18 }} />, tone: 'success', title: 'Access Granted' },
  failed: { icon: <ErrorOutline sx={{ fontSize: 18 }} />, tone: 'danger', title: 'Request Failed' },
};

/**
 * One requested item's history in the Design System timeline, the same rail as the SoD
 * resolution's decision history: a status node per event and a card with the time, what
 * happened, who did it and any note.
 */
export function RequestItemTimelineDrawer({
  item,
  events,
  onClose,
}: {
  item: AccessRequestItem | null;
  events: AccessRequestItemEvent[];
  onClose: () => void;
}) {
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
          'Timeline'
        )
      }
      subtitle={item ? ['Timeline', item.applicationName].filter(Boolean).join(' · ') : undefined}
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
            {events.map((e, i) => {
              const meta = EVENT_META[e.kind];
              const stage = e.kind === 'approved' || e.kind === 'rejected' ? e.stage : undefined;
              return (
                <TimelineItem key={`${e.kind}-${e.at}-${i}`} icon={meta.icon} tone={meta.tone} first={i === 0} last={i === events.length - 1}>
                  <article className="rounded-xl bg-subtle p-4">
                    <time dateTime={e.at} className="block text-body-sm-strong tabular-nums text-text-primary">
                      {formatDateTime(e.at)}
                    </time>
                    <p className="mt-2 text-body-sm-strong text-text-primary">{meta.title}</p>
                    {(stage || e.by || eventDetail(e, item)) && (
                      <p className="mt-1 text-caption leading-5 text-text-secondary">
                        {[stage, e.by ? `By ${e.by}` : '', eventDetail(e, item)].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {e.note && (
                      <p className="mt-2.5 rounded-lg bg-surface px-3 py-2 text-body-sm text-text-primary">
                        {e.note}
                      </p>
                    )}
                  </article>
                </TimelineItem>
              );
            })}
          </ol>
      )}
    </Drawer>
  );
}

/** The second line under an event: its own detail, or for a grant, how long the access lasts. */
function eventDetail(e: AccessRequestItemEvent, item: AccessRequestItem): string {
  if (e.detail) return e.detail;
  if (e.kind === 'granted') {
    if (item.accessDurationKind === 'permanent' || !item.accessDurationUntil) return 'Permanent access';
    return `${item.extendsFrom ? 'Extended until' : 'Until'} ${formatDate(item.accessDurationUntil)}`;
  }
  if (e.kind === 'extension' && item.extendsFrom && item.accessDurationUntil) {
    return `${formatDate(item.extendsFrom)} → ${formatDate(item.accessDurationUntil)}`;
  }
  return '';
}
