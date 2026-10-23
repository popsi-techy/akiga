'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import { Button, Radio, Select, StatusChip, TimePicker, Tooltip, useToast } from '@ds/components';
import {
  SYNC_FREQUENCIES,
  WEEKDAYS,
  describeSchedule,
  getSyncSchedule,
  nextRun,
  saveSyncSchedule,
  timeUntil,
  type SyncFrequency,
  type SyncSchedule,
} from '@/data/sync-schedule';
import { formatDateTime } from '@/lib/datetime';

/** The application's schedule, read after mount (localStorage), and a way to change it. */
const SCHEDULE_EVENT = 'iga:sync-schedule';

export function useSyncSchedule(applicationId: string) {
  const [schedule, setSchedule] = React.useState<SyncSchedule | null | undefined>(undefined);
  React.useEffect(() => {
    setSchedule(getSyncSchedule(applicationId));
    // Another reader of the same schedule saved it — the summary card hears the button.
    const onSaved = (e: Event) => {
      if ((e as CustomEvent<string>).detail === applicationId) setSchedule(getSyncSchedule(applicationId));
    };
    window.addEventListener(SCHEDULE_EVENT, onSaved);
    return () => window.removeEventListener(SCHEDULE_EVENT, onSaved);
  }, [applicationId]);
  const save = React.useCallback(
    (next: SyncSchedule | null) => {
      saveSyncSchedule(applicationId, next);
      setSchedule(next);
      window.dispatchEvent(new CustomEvent(SCHEDULE_EVENT, { detail: applicationId }));
    },
    [applicationId],
  );
  return { schedule, save };
}

/** Re-renders once a minute, so a countdown stays honest. */
function useMinuteTick() {
  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);
}

/** The choices most applications want — one click each. */
const PRESETS: { id: string; schedule: Omit<SyncSchedule, 'enabled'>; hint?: string }[] = [
  { id: 'every-6h', schedule: { frequency: 'every-6h', time: '00:00', day: 1 } },
  { id: 'daily', schedule: { frequency: 'daily', time: '02:00', day: 1 }, hint: 'Recommended' },
  { id: 'weekly', schedule: { frequency: 'weekly', time: '02:00', day: 1 } },
];

const same = (a: Omit<SyncSchedule, 'enabled'>, b: Omit<SyncSchedule, 'enabled'>) =>
  a.frequency === b.frequency &&
  (a.frequency !== 'daily' && a.frequency !== 'weekly' ? true : a.time === b.time) &&
  (a.frequency !== 'weekly' || a.day === b.day);

/**
 * The schedule, beside Sync now: what happens next and the control that changes it, in one
 * place. With no schedule it is a plain "Set schedule" button; with one it names it
 * ("Daily at 2:00 AM") and shows the countdown. The popover offers presets — most people
 * pick one and save — with Custom for the rest, and Pause / Remove once a schedule exists.
 */
export function SyncScheduleButton({ applicationId }: { applicationId: string }) {
  const toast = useToast();
  useMinuteTick();
  const { schedule, save } = useSyncSchedule(applicationId);
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const [choice, setChoice] = React.useState<string>('daily');
  const [custom, setCustom] = React.useState<Omit<SyncSchedule, 'enabled'>>({ frequency: 'daily', time: '02:00', day: 1 });

  const open = (el: HTMLElement) => {
    const current = schedule ?? null;
    const preset = current ? PRESETS.find((p) => same(p.schedule, current)) : PRESETS[1];
    setChoice(preset ? preset.id : 'custom');
    setCustom(current ? { frequency: current.frequency, time: current.time, day: current.day } : { frequency: 'daily', time: '02:00', day: 1 });
    setAnchor(el);
  };

  const picked: Omit<SyncSchedule, 'enabled'> =
    choice === 'custom' ? custom : PRESETS.find((p) => p.id === choice)!.schedule;
  const timed = custom.frequency === 'daily' || custom.frequency === 'weekly';

  const close = () => setAnchor(null);
  const commit = () => {
    save({ ...picked, enabled: true });
    close();
    toast.success(`Syncs scheduled: ${describeSchedule(picked).toLowerCase()} UTC.`);
  };

  if (schedule === undefined) return null;

  const label = !schedule ? 'Set schedule' : schedule.enabled ? `${describeSchedule(schedule)} UTC` : 'Schedule paused';
  const next = schedule?.enabled ? nextRun(schedule) : null;

  return (
    <>
      {/* The next run is a hover away on the button, not a second reading beside it. */}
      <Tooltip title={next ? `Next sync ${formatDateTime(next.toISOString())} · in ${timeUntil(next)}` : ''}>
      <Button
        variant="secondary"
        size="sm"
        startIcon={<EventRepeatOutlined sx={{ fontSize: 16 }} />}
        endIcon={schedule ? <ExpandMoreOutlined sx={{ fontSize: 16 }} /> : undefined}
        onClick={(e) => open(e.currentTarget)}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
      >
        {label}
      </Button>
      </Tooltip>

      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              marginTop: '6px',
              width: 320,
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: 'var(--ds-radius-md)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-md)',
              // MUI focuses the paper on open; the ring is for keyboard focus inside, not the panel.
              outline: 'none',
            },
          },
        }}
      >
        <div role="dialog" aria-label="Sync Schedule" className="p-4 outline-none">
          <p className="text-body-sm-strong text-text-primary">Sync Automatically</p>
          <div role="radiogroup" aria-label="Schedule" className="mt-3 space-y-2.5">
            {PRESETS.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2">
                <Radio
                  checked={choice === p.id}
                  onChange={() => setChoice(p.id)}
                  label={`${describeSchedule(p.schedule)}${p.schedule.frequency === 'daily' || p.schedule.frequency === 'weekly' ? ' UTC' : ''}`}
                />
                {/* A tag, not a status: no dot (ADR-0022). */}
                {p.hint && <StatusChip intent="info" dot={false} label={p.hint} />}
              </div>
            ))}
            <Radio checked={choice === 'custom'} onChange={() => setChoice('custom')} label="Custom" />
          </div>

          {/* Custom opens in place, so the common case never sees a form. */}
          {choice === 'custom' && (
            <div className="mt-3 space-y-3 rounded-lg bg-subtle p-3">
              <Select
                ariaLabel="Frequency"
                options={SYNC_FREQUENCIES.map((f) => ({ value: f.value, label: f.label }))}
                value={custom.frequency}
                onChange={(v) => setCustom((c) => ({ ...c, frequency: v as SyncFrequency }))}
              />
              {custom.frequency === 'weekly' && (
                <Select
                  ariaLabel="Day"
                  options={WEEKDAYS.map((d, i) => ({ value: String(i), label: d }))}
                  value={String(custom.day)}
                  onChange={(v) => setCustom((c) => ({ ...c, day: Number(v) }))}
                />
              )}
              {timed && (
                <TimePicker
                  ariaLabel="Time (UTC)"
                  value={custom.time}
                  minuteStep={15}
                  onChange={(v) => setCustom((c) => ({ ...c, time: v }))}
                />
              )}
            </div>
          )}


          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
            <span className="flex items-center gap-1">
              {schedule && (
                <>
                  <Button
                    variant="tertiary"
                    size="xs"
                    onClick={() => {
                      save({ ...schedule, enabled: !schedule.enabled });
                      close();
                      toast.info(schedule.enabled ? 'Scheduled syncs paused.' : 'Scheduled syncs resumed.');
                    }}
                  >
                    {schedule.enabled ? 'Pause' : 'Resume'}
                  </Button>
                  <Button
                    variant="tertiary"
                    size="xs"
                    onClick={() => {
                      save(null);
                      close();
                      toast.info('Schedule removed. Syncs now run only when started.');
                    }}
                  >
                    Remove
                  </Button>
                </>
              )}
            </span>
            <Button size="xs" onClick={commit}>
              Save
            </Button>
          </div>
        </div>
      </Popover>
    </>
  );
}
