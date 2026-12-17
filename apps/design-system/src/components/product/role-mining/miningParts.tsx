'use client';

import * as React from 'react';
import Link from 'next/link';
import { AppIcon, Avatar, IdentityCell, Meter, StatusChip, type StatusIntent } from '@ds/components';
import { listApplications } from '@/data/directory';
import type { MinedPerson, MiningRun, RoleSuggestion, SuggestionStatus } from '@/data/role-mining';

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const SUGGESTION_STATUS: Record<SuggestionStatus, { label: string; intent: StatusIntent }> = {
  pending: { label: 'Pending', intent: 'warning' },
  created: { label: 'Role Created', intent: 'success' },
  rejected: { label: 'Rejected', intent: 'neutral' },
};

export function SuggestionStatusChip({ status }: { status: SuggestionStatus }) {
  return <StatusChip intent={SUGGESTION_STATUS[status].intent} label={SUGGESTION_STATUS[status].label} />;
}

/** The applications a run looked at. None named means every application. */
export function scopeNames(run: Pick<MiningRun, 'applicationIds'>): string[] {
  if (!run.applicationIds.length) return [];
  const names = new Map(listApplications().map((a) => [a.id, a.name]));
  return run.applicationIds.map((id) => names.get(id) ?? id);
}
export const scopeLabel = (run: Pick<MiningRun, 'applicationIds'>) => scopeNames(run).join(', ') || 'All Applications';

export function ScopeCell({ run }: { run: MiningRun }) {
  const names = scopeNames(run);
  return (
    <span className="flex min-w-0 items-center gap-3">
      {names.length === 1 ? <AppIcon app={names[0]} size={32} variant="outlined" /> : <Avatar name={scopeLabel(run)} initials={scopeLabel(run).charAt(0)} size="sm" kind="entity" />}
      <span className="truncate text-body-sm-medium text-text-primary" title={scopeLabel(run)}>
        {scopeLabel(run)}
      </span>
    </span>
  );
}

/** A person from a run. They link to their identity when the directory has one. */
export function PersonCell({ person }: { person: MinedPerson }) {
  const cell = <IdentityCell name={person.name} email={person.email} />;
  if (!person.inDirectory) return cell;
  return (
    <Link href={`/iga/directory/user-identities/${person.id}`} className="ds-row-link block min-w-0">
      {cell}
    </Link>
  );
}

/** "94%" over a bar. */
export function PercentCell({ value, label }: { value: number; label: string }) {
  return (
    <span className="block space-y-1">
      <span className="block tabular-nums text-text-primary">{value}%</span>
      <Meter value={value} color="var(--ds-color-chart-series1)" ariaLabel={`${label}: ${value}%`} />
    </span>
  );
}

/** What the reader should look at before creating the role. Nothing when there is no reason to pause. */
export function SuggestionFlags({ suggestion }: { suggestion: RoleSuggestion }) {
  if (!suggestion.conflicts.length && !suggestion.similar.length) return <span className="text-text-tertiary">—</span>;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {suggestion.conflicts.length ? <StatusChip intent="danger" dot={false} label="SoD Conflict" /> : null}
      {suggestion.similar.length ? <StatusChip intent="info" dot={false} label="Similar Role" /> : null}
    </span>
  );
}
