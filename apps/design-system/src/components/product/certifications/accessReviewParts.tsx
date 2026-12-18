'use client';

/** The pieces the access review table and its drawer share. */
import * as React from 'react';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Button, InfoBanner, TextAction } from '@ds/components';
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

/** A choice already made, in place of its buttons: what it was, and a way to change it. */
export function Decided({ chip, what, onChange }: { chip: React.ReactNode; what: string; onChange?: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-3">
      {chip}
      {onChange && (
        <TextAction icon={<EditOutlined />} ariaLabel={`Change the decision on ${what}`} onClick={onChange}>
          Change
        </TextAction>
      )}
    </div>
  );
}

/**
 * What rejecting will do, shown once Reject is chosen: what goes with it, and what stays because
 * another role or a direct assignment still grants it.
 */
export function RejectNotice({ items, effect, onOpenRole }: { items: AccessItem[]; effect: RejectEffect; onOpenRole?: (roleId: string) => void }) {
  const { removed, stays, accountKeptBy } = effect;
  const single = items.length === 1 ? items[0] : null;
  const roles = items.filter((i) => i.type.endsWith('role'));
  const openRole = (p: GrantPath) =>
    !onOpenRole || p.kind === 'direct' || items.some((i) => i.roleId === p.sourceId) ? undefined : (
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
