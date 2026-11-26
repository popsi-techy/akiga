'use client';

import * as React from 'react';
import { StatusChip } from '@ds/components';
import type { CheckedStatus, ImportJobStatus } from '@/data/import-jobs';

type Intent = 'info' | 'warning' | 'success' | 'neutral' | 'danger';

export const IMPORT_JOB_STATUS: Record<ImportJobStatus, { label: string; intent: Intent }> = {
  checking: { label: 'Checking', intent: 'info' },
  review: { label: 'Ready for Review', intent: 'warning' },
  importing: { label: 'Importing', intent: 'info' },
  completed: { label: 'Completed', intent: 'success' },
  discarded: { label: 'Discarded', intent: 'neutral' },
};

export const CHECKED_STATUS: Record<CheckedStatus, { label: string; intent: Intent }> = {
  ready: { label: 'Ready', intent: 'success' },
  warning: { label: 'Ready with Warning', intent: 'warning' },
  skipped: { label: 'Will Be Skipped', intent: 'danger' },
};

export function ImportJobStatusChip({ status }: { status: ImportJobStatus }) {
  const s = IMPORT_JOB_STATUS[status];
  return <StatusChip intent={s.intent} label={s.label} />;
}
