'use client';

/** The pieces the access review list, its detail pane and its summary share. */
import * as React from 'react';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { Button, InfoBanner } from '@ds/components';
import { infoIcon } from '@/components/product/directory/infoIcons';
import type { GrantPath } from '@/data/access-grants';
import { REVIEW_TYPES, type AccessItem, type RejectEffect, type ReviewTypeId } from '@/data/user-access-items';

export const TYPE_ICON: Record<ReviewTypeId, React.ReactNode> = {
  'business-role': infoIcon.businessRole,
  'technical-role': infoIcon.technicalRole,
  account: infoIcon.account,
  entitlement: infoIcon.entitlement,
  license: infoIcon.license,
};

export const typeLabel = (id: ReviewTypeId) => REVIEW_TYPES.find((t) => t.id === id)?.label ?? '';

export const pathLabel = (p: GrantPath) => (p.kind === 'direct' ? 'Direct Assignment' : p.sourceName);

/** "A", "A and B", "A, B and 3 more". */
export function listNames(names: string[], max = 3): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length <= max) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, max - 1).join(', ')} and ${names.length - max + 1} more`;
}

export const countOf = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "1 account, 2 entitlements and 1 license", in the order the types are listed. */
export function countByType(items: { type: ReviewTypeId }[]): string {
  return listNames(
    REVIEW_TYPES.flatMap((t) => {
      const n = items.filter((i) => i.type === t.id).length;
      return n ? [countOf(n, t.label.toLowerCase(), t.plural.toLowerCase())] : [];
    }),
    REVIEW_TYPES.length,
  );
}

/**
 * A row for something connected to what is being reviewed: what a role grants, what sits on an
 * account. It opens that item when it has a review of its own.
 */
export function ConnectedRow({
  icon,
  name,
  caption,
  trailing,
  onOpen,
}: {
  icon: React.ReactNode;
  name: React.ReactNode;
  caption?: React.ReactNode;
  trailing?: React.ReactNode;
  onOpen?: () => void;
}) {
  const body = (
    <>
      <span className="inline-flex shrink-0 text-icon" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2 text-body-sm text-text-primary">{name}</span>
        {caption ? <span className="block truncate text-caption text-text-secondary">{caption}</span> : null}
      </span>
      {trailing ? <span className="flex shrink-0 items-center gap-2 text-caption text-text-secondary">{trailing}</span> : null}
      {onOpen ? <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden /> : null}
    </>
  );
  const row = 'flex w-full items-center gap-3 px-3 py-2.5 text-left';
  return (
    <li className="border-b border-border-subtle last:border-b-0">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={`${row} transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle`}
        >
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}

/**
 * What rejecting will do, shown once Reject is chosen: what goes with it, and what stays because
 * another role or a direct assignment still grants it.
 */
export function RejectNotice({ items, effect, onOpenRole }: { items: AccessItem[]; effect: RejectEffect; onOpenRole: (roleId: string) => void }) {
  const { removed, stays, accountKeptBy } = effect;
  const single = items.length === 1 ? items[0] : null;
  const roles = items.filter((i) => i.type.endsWith('role'));
  const openRole = (p: GrantPath) =>
    p.kind === 'direct' || items.some((i) => i.roleId === p.sourceId) ? undefined : (
      <Button variant="secondary" size="sm" onClick={() => onOpenRole(p.sourceId)}>
        Review {p.sourceName}
      </Button>
    );

  if (accountKeptBy.length) {
    const names = listNames(accountKeptBy.map((p) => p.sourceName));
    const many = accountKeptBy.length > 1;
    const account = items.find((i) => i.type === 'account');
    return (
      <InfoBanner
        tone="warning"
        layout="stacked"
        title="The Account Will Stay"
        description={`${names} still ${many ? 'grant' : 'grants'} access in ${account?.applicationName}, so rejecting removes only what is assigned directly to the account. To remove the account, reject the ${many ? 'roles' : 'role'} as well.`}
        action={openRole(accountKeptBy[0])}
      />
    );
  }
  if (single?.type === 'license') return <InfoBanner description="The license is removed from this user identity and becomes available to assign." />;

  const staying = stays.map((s) => s.unit.name);
  const why = stays.length ? `${listNames(staying)} ${staying.length === 1 ? 'stays' : 'stay'}, because ${listNames([...new Set(stays.map((s) => (s.through.kind === 'direct' ? 'a direct assignment' : s.through.sourceName)))])} still ${new Set(stays.map((s) => pathLabel(s.through))).size === 1 ? 'grants' : 'grant'} ${staying.length === 1 ? 'it' : 'them'}.` : '';
  const keeper = stays.find((s) => s.through.kind !== 'direct')?.through;

  if (single && roles.length && !removed.length) {
    return (
      <InfoBanner
        tone="warning"
        layout="stacked"
        title="No Access Is Removed"
        description={stays.length ? `Only the role is removed. ${why}` : 'This role no longer grants any access, so only the role itself is removed.'}
        action={keeper ? openRole(keeper) : undefined}
      />
    );
  }
  if (!removed.length && !stays.length) return null;
  const also = single?.type === 'account' ? 'Also Removes' : 'Removes';
  return (
    <InfoBanner
      tone="warning"
      layout="stacked"
      title={removed.length ? `${also} ${countOf(removed.length, 'Entitlement')}` : 'No Entitlement Is Removed'}
      description={[removed.length ? `${listNames(removed.map((u) => u.name))} will be removed.` : '', why].filter(Boolean).join(' ')}
      action={keeper ? openRole(keeper) : undefined}
    />
  );
}
