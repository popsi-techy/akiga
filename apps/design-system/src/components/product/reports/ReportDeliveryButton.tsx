'use client';

import * as React from 'react';
import Link from 'next/link';
import Popover from '@mui/material/Popover';
import ScheduleSendOutlined from '@mui/icons-material/ScheduleSendOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import { Button } from '@ds/components';
import {
  type ReportDeliverySchedule,
  type ReportDeliveryTarget,
  deliverySchedulesForReport,
} from '@/data/reports';
import { formatDateTime } from '@/lib/datetime';
import { ReportStateChip } from './ReportStateChip';

/**
 * Delivery scheduling for a report, as a single toolbar control rather than a panel.
 *
 * Scheduling email delivery is a set-once, glance-rarely job, but the register table
 * is what the reader came for — so the schedule does not get a persistent block above
 * it. Unscheduled, this is the "Schedule delivery" call to action. Once scheduled, it
 * collapses to a status button (the cadence, or a count) that opens a popover with the
 * next/last run and state, and a way to add another or open the Schedules page.
 */
export function ReportDeliveryButton({
  target,
  targetId,
  onSchedule,
}: {
  target: ReportDeliveryTarget;
  targetId: string;
  onSchedule: () => void;
}) {
  const schedules = React.useMemo(() => deliverySchedulesForReport(target, targetId), [target, targetId]);
  const [anchor, setAnchor] = React.useState<HTMLButtonElement | null>(null);

  // Nothing scheduled yet — the control is the call to action itself.
  if (schedules.length === 0) {
    return (
      <Button variant="secondary" size="sm" startIcon={<ScheduleSendOutlined sx={{ fontSize: 18 }} />} onClick={onSchedule}>
        Schedule delivery
      </Button>
    );
  }

  const one = schedules.length === 1;
  const label = one ? `${schedules[0].cadence} delivery` : `${schedules.length} deliveries`;

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        startIcon={<ScheduleSendOutlined sx={{ fontSize: 18 }} />}
        endIcon={<KeyboardArrowDownOutlined sx={{ fontSize: 18 }} />}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        {label}
      </Button>

      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              marginTop: '6px',
              width: 380,
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: 'var(--ds-radius-md)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-md)',
            },
          },
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle bg-subtle px-4 py-2.5">
          <h2 className="text-body-sm-strong text-text-primary">
            {one ? 'Scheduled delivery' : `${schedules.length} scheduled deliveries`}
          </h2>
          <Link
            href="/iga/reports?tab=schedules"
            className="text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            All schedules
          </Link>
        </div>

        <div className="ds-scroll max-h-[320px] divide-y divide-border-subtle overflow-y-auto">
          {schedules.map((s) => (
            <ScheduleDetail key={s.id} schedule={s} />
          ))}
        </div>

        <div className="border-t border-border-subtle px-4 py-2.5">
          <Button
            variant="secondary"
            size="sm"
            startIcon={<ScheduleSendOutlined sx={{ fontSize: 18 }} />}
            onClick={() => {
              setAnchor(null);
              onSchedule();
            }}
          >
            Schedule delivery
          </Button>
        </div>
      </Popover>
    </>
  );
}

/** One schedule inside the popover — its cadence, then next/last run and state. */
function ScheduleDetail({ schedule }: { schedule: ReportDeliverySchedule }) {
  const paused = !schedule.enabled;
  const showLastRunAt = schedule.lastRunAt && schedule.lastRunState !== 'neverRun';
  return (
    <div className="px-4 py-3">
      <p className="truncate text-body-sm-strong text-text-primary">{schedule.name}</p>
      <p className="mt-0.5 text-caption text-text-secondary">
        {schedule.cadence} · {schedule.covers}
      </p>
      <dl className="mt-3 space-y-2">
        <Row label="Next run">
          <span className="tabular-nums text-body-sm text-text-primary">{formatDateTime(schedule.nextRunAt)}</span>
          <span className="ml-2 text-caption text-text-secondary">{paused ? `Paused · ${schedule.timezone}` : schedule.timezone}</span>
        </Row>
        <Row label="Last run">
          <span className="inline-flex items-center gap-2">
            <ReportStateChip state={schedule.lastRunState} />
            {showLastRunAt && (
              <span className="tabular-nums text-caption text-text-secondary">{formatDateTime(schedule.lastRunAt as string)}</span>
            )}
          </span>
        </Row>
        <Row label="State">
          <ReportStateChip state={schedule.enabled ? 'enabled' : 'paused'} />
        </Row>
      </dl>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3">
      <dt className="text-caption text-text-tertiary">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export default ReportDeliveryButton;
