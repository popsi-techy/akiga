'use client';

import * as React from 'react';
import { Avatar, InfoTip, StatusChip } from '@ds/components';
import { RiskScoreChip } from '@/components/product/directory';
import type { SodAccess } from '@/data/sod-types';
import { ACCESS_TYPE_LABEL, AppBadge, isRole } from './labels';

/**
 * Info affordance living inside the access pill, opening the access details card.
 *
 * A `span` with `tabIndex`, not a button: the chip appears inside rows that are
 * themselves clickable, and nesting a button inside one breaks both semantics and
 * keyboard order. `tabIndex` still lets the card open on focus, since MUI Tooltip
 * responds to focus as well as hover.
 */
export function AccessDetailsTip({
  access,
  insideControl = false,
}: {
  access: SodAccess;
  /**
   * Set when the icon sits within another control — a `SelectableList` row is a
   * `<button>`, and a button may not contain focusable content. The trigger then
   * drops `tabIndex` (hover still opens the card) and swallows the click so tapping
   * the icon doesn't toggle the row it lives in.
   *
   * The same details stay keyboard-reachable from the impact-panel chips, whose
   * triggers sit outside any control.
   */
  insideControl?: boolean;
}) {
  return (
    <InfoTip
      label={`Details for ${access.name}`}
      insideControl={insideControl}
      content={<AccessDetailsCard access={access} />}
    />
  );
}


/**
 * Compact details card for one access, shown from the chip's info affordance.
 *
 * Three tiers, so the eye lands in order: the name is the heading, the description
 * is secondary prose, and the facts below are label/value pairs with the label
 * recessed. The divider separates identity from attributes.
 */
export function AccessDetailsCard({ access }: { access: SodAccess }) {
  return (
    <div className="w-[292px] text-left">
      <div className="flex items-center gap-2.5 px-3.5 pb-3 pt-3.5">
        {/* Initial of the access name, not a type glyph: the type is already named in
            the chip beside it, so a letter identifies *this* access instead of
            repeating its category. `soft` keeps circles reserved for people. */}
        <Avatar
          name={access.name}
          initials={access.name.trim().charAt(0).toUpperCase()}
          size="s"
        />
        {/* The type is a neutral chip beside the name, never a line under it. */}
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <span className="min-w-0 truncate text-h5 leading-tight text-text-primary">{access.name}</span>
          <StatusChip intent="neutral" dot={false} label={ACCESS_TYPE_LABEL[access.type]} />
        </span>
      </div>
      <div className="space-y-3 border-t border-border-subtle px-3.5 py-3">
        {access.description && (
          <p className="text-body-sm leading-5 text-text-secondary">{access.description}</p>
        )}
        {/* A role spans applications, so it has no single Application to name. */}
        <dl className={['grid gap-x-3 gap-y-1', isRole(access.type) ? 'grid-cols-1' : 'grid-cols-2'].join(' ')}>
          <dt className="text-caption text-text-tertiary">Risk Score</dt>
          {!isRole(access.type) && <dt className="text-caption text-text-tertiary">Application</dt>}
          <dd className="min-w-0">
            {typeof access.risk === 'number' ? (
              <RiskScoreChip score={access.risk} />
            ) : (
              <span className="text-body-sm text-text-tertiary">—</span>
            )}
          </dd>
          {!isRole(access.type) && (
            <dd className="flex min-w-0 items-center gap-1.5">
              <AppBadge app={access.appName} size={18} variant="subtle" appearance="logo" />
              <span className="min-w-0 truncate text-body-sm-strong text-text-primary">
                {access.appName}
              </span>
            </dd>
          )}
        </dl>
      </div>
    </div>
  );
}

/**
 * An entitlement's name with the info icon that opens its details card: description, Risk Score and
 * application. Lets a table drop its Description and Risk Score columns and keep the facts one hover away.
 */
export function EntitlementNameWithInfo({
  id,
  name,
  appId = '',
  appName,
  description,
  risk,
  insideControl = false,
  children,
}: {
  id: string;
  name: string;
  appId?: string;
  appName: string;
  description?: string;
  risk?: number;
  /** Set when the row itself is clickable, so hovering the icon never toggles it. */
  insideControl?: boolean;
  /** Shown after the icon, e.g. a status chip. */
  children?: React.ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{name}</span>
      <AccessDetailsTip
        insideControl={insideControl}
        access={{ id, name, appId, appName, type: 'entitlement', description, risk }}
      />
      {children ? <span className="ml-1 shrink-0">{children}</span> : null}
    </span>
  );
}
