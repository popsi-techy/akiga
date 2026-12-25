'use client';

/** The rows and empty state every dashboard list card uses. */
import * as React from 'react';
import Link from 'next/link';
import { EmptyState, StatusChip, Pressable } from '@ds/components';
import { formatDate } from '@/lib/datetime';

/** Rows a list card shows before Show All. */
export const CARD_ROWS = 4;

export interface DashboardRowProps {
  leading: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  /** The record behind the row; the whole row opens it. */
  href?: string;
  onClick?: () => void;
  /** Each row in its own bordered card, for a list that is not already inside one. Space the rows 8px apart. */
  card?: boolean;
}

export function DashboardRow({ leading, title, subtitle, trailing, href, onClick, card = false }: DashboardRowProps) {
  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-medium text-text-primary">{title}</span>
        {subtitle ? <span className="block truncate text-caption text-text-secondary">{subtitle}</span> : null}
      </span>
      {trailing ? <span className="flex shrink-0 items-center gap-2 text-body-sm text-text-secondary">{trailing}</span> : null}
    </>
  );
  const row = `flex w-full items-center gap-3 text-left ${
    card
      ? 'rounded-lg border border-border-subtle bg-surface p-3'
      : // 4px in from the card's hairlines, like every card list row.
        'border-b border-border-subtle px-1 py-3 last:border-0'
  }`;
  const active = `${row} transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle`;
  if (href) {
    return (
      <Link href={href} className={active}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <Pressable corner="none" onClick={onClick} className={row}>
        {body}
      </Pressable>
    );
  }
  return <div className={row}>{body}</div>;
}

export function DashboardEmpty({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="grid h-full place-items-center py-8">
      <EmptyState icon={icon} title={title} description={description} />
    </div>
  );
}

const DAY = 86_400_000;

export const isOverdue = (iso: string) => Date.parse(iso) < Date.now();

/** When something is due: a chip once it is late or within a week, otherwise the date. */
export function DueLabel({ date }: { date: string }) {
  const days = Math.ceil((Date.parse(date) - Date.now()) / DAY);
  if (isOverdue(date)) return <StatusChip intent="danger" dot={false} label="Overdue" />;
  if (days <= 7) return <StatusChip intent="warning" dot={false} label={days === 1 ? 'Due in 1 Day' : `Due in ${days} Days`} />;
  return <>{formatDate(date)}</>;
}
