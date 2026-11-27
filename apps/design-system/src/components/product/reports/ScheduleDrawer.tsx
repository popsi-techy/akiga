'use client';

import * as React from 'react';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import ScheduleSendOutlined from '@mui/icons-material/ScheduleSendOutlined';
import { Button, Drawer, Input, Select, Switch, useToast } from '@ds/components';
import {
  CADENCE_OPTIONS,
  COMPLIANCE_FRAMEWORKS,
  COVERS_OPTIONS,
  OPERATIONAL_REPORTS,
  TIMEZONE_OPTIONS,
  type ReportSchedule,
} from '@/data/reports';
import type { ReportV2 } from '@/data/governance-analytics-v2';

export type ScheduleDrawerMode = 'subscription' | 'report';
export type ScheduleReportKind = 'operational' | 'custom';

/** Pre-fill report scheduling when opened from an operational or custom report screen. */
export type ScheduleReportPreset = {
  kind: ScheduleReportKind;
  targetId: string;
  defaultName?: string;
};

/**
 * New or edited subscription.
 *
 * The window is chosen as a **rule** ("previous calendar quarter"), never as two dates.
 * A subscription that fires every quarter with a fixed date range would send the same
 * quarter forever; storing the rule is what makes the same subscription produce the right
 * window every time it fires, and saying so on the field is cheaper than the support
 * ticket that follows from getting it wrong.
 */
export function ScheduleDrawer({
  open,
  schedule,
  mode = 'subscription',
  customReports = null,
  reportPreset,
  onClose,
}: {
  open: boolean;
  /** Present when editing; absent creates. */
  schedule?: ReportSchedule | null;
  /** Package subscription vs operational/custom report delivery. */
  mode?: ScheduleDrawerMode;
  /** Custom analytics reports — used when scheduling a custom report. */
  customReports?: ReportV2[] | null;
  reportPreset?: ScheduleReportPreset;
  onClose: () => void;
}) {
  const toast = useToast();
  const editing = Boolean(schedule);
  const reportMode = mode === 'report';
  const frameworks = COMPLIANCE_FRAMEWORKS.filter((f) => f.href);
  const registers = OPERATIONAL_REPORTS.filter((r) => r.href);
  const custom = customReports ?? [];

  const [name, setName] = React.useState('');
  const [reportKind, setReportKind] = React.useState<ScheduleReportKind>('operational');
  const [frameworkId, setFrameworkId] = React.useState('');
  const [cadence, setCadence] = React.useState<string>('Quarterly');
  const [covers, setCovers] = React.useState(COVERS_OPTIONS[0]);
  const [timezone, setTimezone] = React.useState(TIMEZONE_OPTIONS[0]);
  const [recipients, setRecipients] = React.useState('');
  const [enabled, setEnabled] = React.useState(true);
  const [touched, setTouched] = React.useState(false);

  // Re-seed each time the drawer opens, so editing one subscription never shows the last
  // one's values and creating never shows the one edited before it.
  React.useEffect(() => {
    if (!open) return;
    if (mode === 'report' && reportPreset && !schedule) {
      setReportKind(reportPreset.kind);
      setFrameworkId(reportPreset.targetId);
      setName(reportPreset.defaultName ?? '');
      setCadence('Quarterly');
      setCovers(COVERS_OPTIONS[0]);
      setTimezone(TIMEZONE_OPTIONS[0]);
      setRecipients('');
      setEnabled(true);
      setTouched(false);
      return;
    }
    const nextTargets =
      mode === 'report'
        ? OPERATIONAL_REPORTS.filter((r) => r.href)
        : COMPLIANCE_FRAMEWORKS.filter((f) => f.href);
    setReportKind('operational');
    setName(schedule?.name ?? '');
    setFrameworkId(schedule?.frameworkId ?? nextTargets[0]?.id ?? '');
    setCadence(schedule?.cadence ?? 'Quarterly');
    setCovers(schedule?.covers ?? COVERS_OPTIONS[0]);
    setTimezone(schedule?.timezone ?? TIMEZONE_OPTIONS[0]);
    setRecipients((schedule?.recipients ?? []).join(', '));
    setEnabled(schedule?.enabled ?? true);
    setTouched(false);
  }, [open, schedule, mode, reportPreset]);

  const required = (v: string) => (touched && !v.trim() ? 'Required.' : undefined);

  const save = () => {
    setTouched(true);
    if (!name.trim() || !frameworkId || !recipients.trim()) {
      toast.error('Some required fields are still empty.');
      return;
    }
    toast.success(
      reportMode
        ? editing
          ? 'Report schedule updated.'
          : 'Report schedule created. It fires on the next window.'
        : editing
          ? 'Subscription updated.'
          : 'Subscription created. It fires on the next window.',
    );
    onClose();
  };

  const title = reportMode
    ? editing
      ? 'Edit Report Schedule'
      : 'Schedule Report'
    : editing
      ? 'Edit Subscription'
      : 'New Subscription';

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={
        reportMode
          ? 'Operational or custom report, delivered on a cadence.'
          : 'Scheduled package generation, mailed as a link.'
      }
      icon={
        reportMode ? (
          <ScheduleSendOutlined sx={{ fontSize: 22 }} />
        ) : (
          <EventRepeatOutlined sx={{ fontSize: 22 }} />
        )
      }
      width={480}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{editing ? 'Save' : reportMode ? 'Schedule' : 'Create'}</Button>
        </>
      }
    >
      <div className="space-y-5">
        <Input
          label="Name"
          required
          placeholder={reportMode ? 'Enter a name e.g. Weekly access assignment export' : 'Enter a name e.g. Quarterly SAMA evidence'}
          hint={
            reportMode
              ? 'Appears in the mail subject and the schedule list.'
              : 'Appears on the download link and in the mail that carries it.'
          }
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={required(name)}
        />

        {reportMode && (
          <Select
            label="Report Source"
            required
            options={[
              { value: 'operational', label: 'Operational' },
              { value: 'custom', label: 'Custom Report' },
            ]}
            value={reportKind}
            onChange={(v) => {
              const kind = v as ScheduleReportKind;
              setReportKind(kind);
              const first =
                kind === 'operational' ? registers[0]?.id : custom[0]?.id;
              setFrameworkId(first ?? '');
            }}
          />
        )}

        <Select
          label={
            reportMode
              ? reportKind === 'custom'
                ? 'Custom Report'
                : 'Operational Report'
              : 'Package Template'
          }
          required
          options={
            reportMode
              ? reportKind === 'custom'
                ? custom.map((r) => ({ value: r.id, label: r.name }))
                : registers.map((r) => ({ value: r.id, label: r.name }))
              : frameworks.map((f) => ({ value: f.id, label: `${f.name} (${f.version})` }))
          }
          value={frameworkId}
          onChange={setFrameworkId}
          placeholder={
            reportMode
              ? reportKind === 'custom'
                ? custom.length
                  ? 'Select Custom Report'
                  : 'No Custom Reports Yet'
                : 'Select Operational Report'
              : 'Select Framework'
          }
          error={touched && !frameworkId ? 'Required.' : undefined}
        />

        <Select
          label="Cadence"
          required
          options={CADENCE_OPTIONS.map((c) => ({ value: c, label: c }))}
          value={cadence}
          onChange={setCadence}
        />

        <Select
          label="Period Covered"
          required
          options={COVERS_OPTIONS.map((c) => ({ value: c, label: c }))}
          value={covers}
          onChange={setCovers}
        />

        <Select
          label="Timezone"
          required
          options={TIMEZONE_OPTIONS.map((t) => ({ value: t, label: t }))}
          value={timezone}
          onChange={setTimezone}
        />

        <Input
          label="Recipients"
          required
          placeholder="Enter emails separated by commas e.g. compliance@acme.com, ciso@acme.com"
          value={recipients}
          onChange={(e) => setRecipients(e.target.value)}
          error={required(recipients)}
        />

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-subtle px-4 py-3">
          <div className="min-w-0">
            <p className="text-body-sm-strong text-text-primary">Enabled</p>
            <p className="mt-0.5 text-caption text-text-secondary">
              A disabled subscription keeps its settings and stops firing.
            </p>
          </div>
          <Switch
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            inputProps={{ 'aria-label': 'Enabled' }}
          />
        </div>
      </div>
    </Drawer>
  );
}
