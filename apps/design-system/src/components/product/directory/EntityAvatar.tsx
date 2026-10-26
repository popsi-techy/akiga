'use client';

import * as React from 'react';
import { Avatar } from '@ds/components';
import { AppBadge } from '@/components/product/sod/labels';

export type EntityKind =
  | 'user'
  | 'account'
  | 'application'
  | 'entitlement'
  | 'technical-role'
  | 'business-role'
  | 'governance-team';

/**
 * One consistent visual per Directory entity.
 *
 * Everything gets a **letter avatar** — the entity's initial, brand on brand-tint
 * — with one exception: an application shows its real logo (falling back to the
 * same letter treatment when there isn't one), because a recognisable product
 * mark identifies an app faster than any letter can.
 *
 * Shape is the one thing that is not uniform, and it carries meaning: a `user` is
 * a person, so it gets the round avatar, while everything else — an account, an
 * app, a role, a team — is a *thing* and takes the rounded square. That is the one
 * distinction worth spending shape on, since a person and the accounts belonging
 * to them appear side by side constantly.
 *
 * Entitlements, accounts, roles and groups used to get a per-kind icon tile: a
 * key, a badge, a hard hat. That looked considered and wasn't — the kind is
 * already stated by the page you are on and the label beside the mark, so the
 * icon repeated it, while the *name* — the one thing that distinguishes two
 * entitlements from each other — went unrepresented. A letter carries the name.
 */
export function EntityAvatar({
  kind,
  name,
  appType,
  size = 'sm',
  person = false,
}: {
  kind: EntityKind;
  name?: string;
  /** Vendor / catalog type — used to resolve a logo when `name` is a custom instance. */
  appType?: string;
  /** `sm` 28px (table rows) · `panel` 32px (side-panel headers) · `md` 40px (page headers). */
  size?: 'sm' | 'panel' | 'md';
  /** For an `account`: a human account takes the round person avatar (`accountAvatarKind`). */
  person?: boolean;
}) {
  const px = size === 'md' ? 40 : size === 'panel' ? 32 : 28;
  if (kind === 'application') {
    return <AppBadge app={name ?? ''} logoFrom={appType} size={px} appearance="logo" />;
  }
  // Table `sm` is Avatar `s` (28px) — the same box AppBadge already used, so a
  // letter and a logo in one directory row are the same size.
  return <Avatar name={name} size={size === 'md' ? 'md' : size === 'panel' ? 'sm' : 's'} kind={kind === 'user' || person ? 'person' : 'entity'} />;
}

export default EntityAvatar;
