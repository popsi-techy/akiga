'use client';

import * as React from 'react';
import CloseOutlined from '@mui/icons-material/CloseOutlined';

/**
 * The slide-in slot a peek panel occupies.
 *
 * Animates **width**, not a transform: the panel takes space from the table
 * beside it rather than covering it, so the table reflows as it opens and stays
 * usable while it is open. `overflow-hidden` clips the fixed-width contents
 * while the wrapper is still narrower, which is what makes it read as a slide
 * rather than a squeeze.
 *
 * 320px. Narrow enough that the table beside it stays the protagonist; wide
 * enough for an entitlement peek (type, application, risk). Longer identity
 * emails in other peeks truncate — that is the trade, not a measurement error.
 */
export interface PeekSlotProps {
  open: boolean;
  width?: number;
  /**
   * Drop the gutter between the slot and what it opens beside.
   *
   * The default gutter is right on a page of cards, where the panel is another card. It
   * is wrong inside a region that is already divided by hairlines — a docked split — where
   * a floating card with 20px of air either side reads as a different kind of thing from
   * the columns around it. Pair with {@link PeekPanelProps.docked}.
   */
  flush?: boolean;
  children: React.ReactNode;
}

export function PeekSlot({ open, width = 320, flush = false, children }: PeekSlotProps) {
  return (
    <div
      className={`shrink-0 overflow-hidden transition-[width,margin] duration-200 ease-out ${open && !flush ? 'ml-5' : 'ml-0'}`}
      style={{ width: open ? width : 0 }}
      aria-hidden={!open}
    >
      <div className="h-full" style={{ width }}>
        {children}
      </div>
    </div>
  );
}

/**
 * The panel itself — one border, a fixed header and footer, a scrolling middle.
 *
 * Shared by every peek so the chrome cannot drift between them; the body is
 * whatever the caller passes. Callers render their rows `bare` (no card of their
 * own) — this panel is already the box.
 *
 * Why MUI was insufficient: Drawer covers the page; this takes width from the
 * table beside it. Dialog is a decision, not a side-read.
 */
export interface PeekPanelProps {
  avatar?: React.ReactNode;
  /**
   * A short line of context above the title — what this panel is a panel *of*.
   *
   * For a peek opened from a list the title is enough, because the list is still on
   * screen saying what was picked. It is not enough where the same title repeats across
   * parents ("Approval" on every request), so the eyebrow names the parent and the
   * position: `PROD_DEPLOY · STAGE 2 OF 4`. Rendered as an overline; keep it to a few
   * words, since it truncates before the title does.
   */
  eyebrow?: React.ReactNode;
  /**
   * Draw as a column of a divided region rather than as a card: no radius, and one
   * hairline on the leading edge instead of a border all the way round. Pair with
   * {@link PeekSlotProps.flush}.
   */
  docked?: boolean;
  title: string;
  /**
   * The line under the title — a sentence, or the objects that say the same thing better.
   *
   * A node rather than a string because a panel's condition is a status object: a level
   * that reads "Approved" in a chip on the card behind it should not read "Approved" in
   * grey prose here. Laid out as an inline row so a chip and a few words of context sit on
   * one baseline; a plain string still renders exactly as it did.
   */
  subtitle?: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function PeekPanel({
  avatar,
  eyebrow,
  docked = false,
  title,
  subtitle,
  onClose,
  footer,
  children,
}: PeekPanelProps) {
  return (
    <div
      className={[
        'flex h-full flex-col bg-surface',
        docked ? 'border-l border-border' : 'rounded-xl border border-border',
      ].join(' ')}
    >
      {/* Centred: the avatar sits level with the title block, whether it is one line or
          three. Avatars here are 32px (`sm`) — the header labels the panel, it does not lead it. */}
      <header className="flex items-center gap-3 border-b border-border px-5 py-4">
        {avatar}
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="mb-0.5 truncate text-overline uppercase text-text-tertiary">{eyebrow}</p>
          )}
          <h3 className="truncate text-h5 text-text-primary">{title}</h3>
          {subtitle != null && (
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-2 text-caption text-text-secondary">
              {subtitle}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Panel"
          className="-mr-1 shrink-0 rounded-md p-1 text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
        >
          <CloseOutlined sx={{ fontSize: 18 }} />
        </button>
      </header>

      {/* The gutter lives here, not on the rows — one inset, so the dividers stop
          where the content does. */}
      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-5 py-1">{children}</div>

      {footer && <footer className="border-t border-border px-5 py-3">{footer}</footer>}
    </div>
  );
}
