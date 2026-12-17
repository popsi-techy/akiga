'use client';

import * as React from 'react';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import ManageSearchOutlined from '@mui/icons-material/ManageSearchOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import { Button, DataTable, Input, QuickFilter, TextAction, useToast, type Column } from '@ds/components';
import {
  detectInactive,
  dismissCandidates,
  reclaimLicenses,
  restoreCandidate,
  type CandidateStatus,
  type LicensedApplication,
  type ReclaimCandidate,
} from '@/data/license-governance';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { DismissCandidateModal, ReclaimLicenseModal } from './CandidateModals';
import { HolderCell, lastSignIn, plural, reasonNote, unusedReason } from './licenseParts';

const EMPTY: Record<CandidateStatus, { title: string; message: string }> = {
  pending: { title: 'No Pending Candidates', message: 'Licenses that match an active policy appear here after the next detection.' },
  reclaimed: { title: 'No Reclaimed Licenses', message: 'Licenses removed from users appear here.' },
  dismissed: { title: 'No Dismissed Candidates', message: 'Candidates whose users keep the license appear here.' },
};

/** The licenses nobody uses: reclaim each one or leave it with its user, one at a time or in bulk. */
export function ReclaimCandidatesTab({
  app,
  status,
  onStatus,
  onChanged,
  onShowPolicies,
}: {
  app: LicensedApplication;
  status: CandidateStatus;
  onStatus: (s: CandidateStatus) => void;
  onChanged: () => void;
  onShowPolicies: () => void;
}) {
  const toast = useToast();
  const [query, setQuery] = React.useState('');
  const [selected, setSelected] = React.useState<string[]>([]);
  const [deciding, setDeciding] = React.useState<{ kind: 'reclaim' | 'dismiss'; ids: string[] } | null>(null);
  const [detecting, setDetecting] = React.useState(false);
  const timer = React.useRef<number>();
  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const canDetect = app.policies.some((p) => p.active);
  const count = (s: CandidateStatus) => app.candidates.filter((c) => c.status === s).length;
  const q = query.trim().toLowerCase();
  const rows = app.candidates
    .filter((c) => c.status === status)
    .filter((c) => !q || `${c.holder} ${c.email} ${c.licenseName}`.toLowerCase().includes(q));
  const targets = deciding ? app.candidates.filter((c) => deciding.ids.includes(c.id)) : [];

  const detect = () => {
    setDetecting(true);
    timer.current = window.setTimeout(() => {
      const found = detectInactive(app.id);
      setDetecting(false);
      setSelected([]);
      onStatus('pending');
      onChanged();
      if (found) toast.success(`${plural(found, 'new unused license')} found.`);
      else toast.info('No new unused licenses found.');
    }, 1200);
  };

  const decided = (message: string) => {
    setDeciding(null);
    setSelected([]);
    onChanged();
    toast.success(message);
  };
  const reclaim = (justification: string) => {
    reclaimLicenses(app.id, targets.map((t) => t.id), justification);
    decided(targets.length === 1 ? `${targets[0].licenseName} reclaimed from ${targets[0].holder}.` : `${targets.length} licenses reclaimed.`);
  };
  const dismiss = (days: number | null, justification: string) => {
    dismissCandidates(app.id, targets.map((t) => t.id), days, justification);
    decided(targets.length === 1 ? `${targets[0].holder} keeps ${targets[0].licenseName}.` : `${targets.length} candidates dismissed.`);
  };
  const restore = (c: ReclaimCandidate) => {
    restoreCandidate(app.id, c.id);
    onChanged();
    toast.success(`${c.licenseName} for ${c.holder} is pending again.`);
  };

  const user: Column<ReclaimCandidate> = { id: 'user', header: 'User', sortable: true, value: (c) => c.holder, render: (c) => <HolderCell holder={c} /> };
  const license: Column<ReclaimCandidate> = { id: 'license', header: 'License', sortable: true, width: 180, value: (c) => c.licenseName };

  const pendingColumns: Column<ReclaimCandidate>[] = [
    user,
    license,
    {
      id: 'reason',
      header: 'Reason',
      sortable: true,
      width: 230,
      value: (c) => c.inactiveDays,
      render: (c) => (
        <span className="block min-w-0">
          <span className="block truncate text-text-primary">{unusedReason(c)}</span>
          <span className="block truncate text-caption text-text-secondary" title={`${c.policyName}: ${plural(c.policyDays, 'day')} without a sign-in`}>
            {reasonNote(c)}
          </span>
        </span>
      ),
    },
    {
      id: 'signin',
      header: 'Last Sign-In',
      sortable: true,
      width: 130,
      value: (c) => c.lastSignInAt ?? '',
      render: (c) => <span className="text-text-secondary">{lastSignIn(c)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 212,
      render: (c) => (
        <span className="inline-flex items-center gap-4">
          <TextAction
            icon={<ReplayOutlined />}
            ariaLabel={`Reclaim ${c.licenseName} from ${c.holder}`}
            onClick={() => setDeciding({ kind: 'reclaim', ids: [c.id] })}
          >
            Reclaim
          </TextAction>
          <TextAction
            icon={<CloseOutlined />}
            ariaLabel={`Dismiss ${c.licenseName} for ${c.holder}`}
            onClick={() => setDeciding({ kind: 'dismiss', ids: [c.id] })}
          >
            Dismiss
          </TextAction>
        </span>
      ),
    },
  ];

  const decidedColumns: Column<ReclaimCandidate>[] = [
    user,
    license,
    {
      id: 'decided',
      header: status === 'reclaimed' ? 'Reclaimed By' : 'Dismissed By',
      sortable: true,
      width: 190,
      value: (c) => c.decision?.at ?? '',
      render: (c) => (
        <span className="block min-w-0">
          <span className="block truncate text-text-primary">{c.decision?.by}</span>
          <span className="block truncate text-caption text-text-secondary">{formatDateTime(c.decision?.at)}</span>
        </span>
      ),
    },
    { id: 'justification', header: 'Justification', wrap: true, value: (c) => c.decision?.justification ?? '' },
  ];
  const dismissedOnly: Column<ReclaimCandidate>[] = [
    {
      id: 'until',
      header: 'Dismissed Until',
      sortable: true,
      width: 160,
      value: (c) => c.decision?.until ?? '9999',
      render: (c) => <span className="text-text-secondary">{c.decision?.until ? formatDate(c.decision.until) : 'No End Date'}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 120,
      render: (c) => (
        <TextAction icon={<UndoOutlined />} ariaLabel={`Restore ${c.licenseName} for ${c.holder}`} onClick={() => restore(c)}>
          Restore
        </TextAction>
      ),
    },
  ];
  const columns = status === 'pending' ? pendingColumns : status === 'reclaimed' ? decidedColumns : [...decidedColumns, ...dismissedOnly];

  const noPolicy = !canDetect && status === 'pending' && !q;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="min-w-[200px] max-w-sm flex-1">
          <Input
            aria-label="Search reclaim candidates"
            placeholder="Search by user or license e.g. Bob Smith"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <QuickFilter<CandidateStatus>
          ariaLabel="Candidate status"
          clearable={false}
          options={[
            { value: 'pending', label: 'Pending', count: count('pending') },
            { value: 'reclaimed', label: 'Reclaimed', count: count('reclaimed') },
            { value: 'dismissed', label: 'Dismissed', count: count('dismissed') },
          ]}
          value={status}
          onChange={(s) => {
            if (!s) return;
            setSelected([]);
            onStatus(s);
          }}
        />
        <div className="ml-auto flex items-center gap-3">
          {app.lastDetectedAt ? (
            <span className="text-caption text-text-secondary">Last checked {formatDateTime(app.lastDetectedAt)}</span>
          ) : null}
          <Button
            variant="secondary"
            startIcon={<ManageSearchOutlined />}
            disabled={detecting || !canDetect}
            title={canDetect ? undefined : 'Create or activate a policy first'}
            onClick={detect}
          >
            {detecting ? 'Detecting' : 'Detect Unused'}
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <DataTable<ReclaimCandidate>
          key={status}
          columns={columns}
          rows={rows}
          fillHeight
          selectable={status === 'pending'}
          selectedIds={selected}
          onSelectionChange={setSelected}
          selectionToolbar={
            <>
              <Button variant="tertiary" size="sm" startIcon={<ReplayOutlined />} onClick={() => setDeciding({ kind: 'reclaim', ids: selected })}>
                Reclaim ({selected.length})
              </Button>
              <Button variant="tertiary" size="sm" startIcon={<CloseOutlined />} onClick={() => setDeciding({ kind: 'dismiss', ids: selected })}>
                Dismiss ({selected.length})
              </Button>
            </>
          }
          emptyTitle={noPolicy ? 'No Active Policy' : q ? 'No Matching Candidates' : EMPTY[status].title}
          emptyMessage={
            noPolicy
              ? 'A policy says how many days without a sign-in make a license unused.'
              : q
                ? 'Nothing matches this search. Clear it to see every candidate.'
                : EMPTY[status].message
          }
          emptyAction={
            noPolicy ? (
              <Button variant="secondary" onClick={onShowPolicies}>
                Go to Policies
              </Button>
            ) : undefined
          }
        />
      </div>

      {deciding?.kind === 'reclaim' ? (
        <ReclaimLicenseModal candidates={targets} onClose={() => setDeciding(null)} onConfirm={reclaim} />
      ) : null}
      {deciding?.kind === 'dismiss' ? (
        <DismissCandidateModal candidates={targets} onClose={() => setDeciding(null)} onConfirm={dismiss} />
      ) : null}
    </div>
  );
}
