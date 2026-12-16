'use client';

import * as React from 'react';
import Link from 'next/link';
import { Tabs, Button, Skeleton, CopyValue, DataTable, Tooltip, InfoRow, InfoRowGroup, type TabItem, type Column } from '@ds/components';

/** Re-export DS InfoRow helpers for Directory detail Information cards. */
export { InfoRow, InfoRowGroup };

/**
 * The record's unique id, quiet and small with one click to copy. For the value an
 * operator quotes in a ticket or an API call, not a second title. Exported so an
 * Information card can show the same id-with-copy treatment as the header once did.
 */
export function CopyId({ id }: { id: string }) {
  // The product's one copy behaviour (DS CopyValue), in the header's quiet caption style.
  return <CopyValue value={id} label="ID" textClassName="text-caption text-text-tertiary" />;
}

/**
 * Sticky bleed header (avatar + title + chips + description + actions) + tabs +
 * a fill-height content region — the shared frame for every Directory detail page.
 *
 * There is no back link: the app frame's breadcrumb already sits directly above
 * this header and names the list it came from, so a second way back was the same
 * navigation stated twice, four pixels apart.
 */
export function DetailShell({
  avatar,
  title,
  idText,
  chips,
  description,
  actions,
  tabs,
  tab,
  onTab,
  docked = false,
  dock,
  divided = true,
  hideTitle = false,
  notice,
  children,
}: {
  /** Omit for a page whose title is the whole identity — a report has no entity mark. */
  avatar?: React.ReactNode;
  title: string;
  /** The record's unique id, shown small and muted beside the title with a copy button. */
  idText?: string;
  chips?: React.ReactNode;
  /** One-line caption, or a compact fact row (requested by / for / when). */
  description?: React.ReactNode;
  /**
   * Right-aligned header actions — buttons and a trailing Menu, the same slot the
   * Emergency Access detail carries. Keep it to one or two buttons plus the menu;
   * anything more belongs on the tab that owns it.
   */
  actions?: React.ReactNode;
  /**
   * Omit the strip when the page is one surface — Request Governance puts
   * workflow and facts side by side, so a tab would hide one of them.
   */
  tabs?: TabItem[];
  tab?: string;
  onTab?: (v: string) => void;
  /**
   * Emergency Access frame: full-bleed, tabs on their own rule, room for a
   * right-hand checklist. Stays on while the dock is closed so hiding it does
   * not restyle the page.
   */
  docked?: boolean;
  /** The checklist column. Omit it when the reader has closed it. */
  dock?: React.ReactNode;
  /**
   * Rule under the header band. Turn it off on a single-surface page with no tabs (a
   * report), where the content starts right under the title. @default true
   */
  divided?: boolean;
  /**
   * Hide the title band (title, description) where summary cards open the page: the
   * breadcrumb already names it, and the cards say what it holds. The title stays as a
   * screen-reader heading. @default false
   */
  hideTitle?: boolean;
  /**
   * A note about the record's state that holds on every tab — e.g. "User Identity Disabled".
   * Sits in the header band, between the title row and the tabs.
   */
  notice?: React.ReactNode;
  children: React.ReactNode;
}) {
  const withDock = docked || Boolean(dock);

  return (
    <div
      className={
        // 100% is main's content box. Cancel the page gutter and `py-6` so the shell
        // meets the frame edges; its header and content pad back by the gutter (1600px cap) — otherwise `overflow-hidden` clips the
        // tab rule 32px short of the right edge.
        withDock
          ? 'flex h-[calc(100%+2*var(--ds-space-6))] min-h-0 ds-bleed-x -mt-6 -mb-6 overflow-hidden'
          : 'flex h-[calc(100%+2*var(--ds-space-6))] min-h-0 flex-col ds-bleed-x -mt-6 -mb-6 overflow-hidden'
      }
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Sticky identity band: 12px above the title block and 12px before the tabs —
            enough air that the block does not kiss the topbar or the tab strip, tight
            enough that the band reads as chrome rather than a second page header. */}
        <div
          className={
            withDock || !divided
              ? `shrink-0 bg-canvas pt-3 ${withDock ? 'px-8' : 'ds-gutter-x'}`
              : 'shrink-0 border-b border-border bg-canvas ds-gutter-x pt-3'
          }
        >
          {/* items-center, not items-start: the identity block is two lines (~45px) and the
              action row is one 36px control, so top-aligning left the buttons sitting ~9px
              above the optical center of the header. */}
          {hideTitle ? <h1 className="sr-only">{title}</h1> : null}
          <div className={hideTitle ? 'hidden' : `mb-3 flex flex-wrap items-center justify-between gap-4`}>
            <div className="flex items-center gap-3">
              {avatar}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h1 className="text-h3 text-text-primary">{title}</h1>
                  {idText && <CopyId id={idText} />}
                  {chips}
                </div>
                {description != null && description !== '' && (
                  <div className="mt-px max-w-4xl text-body-sm text-text-secondary">{description}</div>
                )}
              </div>
            </div>
            {actions != null && (
              <div className={`flex shrink-0 items-center ${withDock ? 'gap-3' : 'gap-2'}`}>{actions}</div>
            )}
          </div>
          {notice != null && <div className="mb-3">{notice}</div>}
          {!withDock && tabs && tab != null && onTab && (
            <Tabs items={tabs} value={tab} onChange={onTab} noBorder aria-label={`${title} details`} />
          )}
        </div>
        {withDock && tabs && tab != null && onTab && (
          <div className="shrink-0 border-b border-border px-8">
            <Tabs items={tabs} value={tab} onChange={onTab} noBorder aria-label={`${title} details`} />
          </div>
        )}

        {/* The content region scrolls on its own, under the fixed header band: a tab of cards
            taller than the window (an Overview) scrolls, while a fill-height table fits the
            region exactly and scrolls its own body, so it never shows a second scrollbar. */}
        <div
          className={
            withDock
              ? 'ds-scroll flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-8 py-5'
              : divided
                ? 'ds-scroll ds-gutter-x flex min-h-0 flex-1 flex-col overflow-y-auto py-5'
                : 'ds-scroll ds-gutter-x flex min-h-0 flex-1 flex-col overflow-y-auto pb-5 pt-2'
          }
        >
          {children}
        </div>
      </div>
      {dock}
    </div>
  );
}

/** Detail "not found" state with a Back link. */
export function DetailNotFound({ title, backHref, backLabel }: { title: string; backHref: string; backLabel: string }) {
  return (
    <div className="mx-auto max-w-2xl py-16 text-center">
      <h1 className="text-h3 text-text-primary">{title}</h1>
      <p className="mt-2 text-body text-text-secondary">This item does not exist or was removed.</p>
      <div className="mt-4 flex justify-center">
        <Link href={backHref}>
          <Button variant="secondary">{backLabel}</Button>
        </Link>
      </div>
    </div>
  );
}

/** A relationship tab's table — fill-height, row-click cross-navigates. */
export function RelationTable<Row extends { id: string }>({
  columns,
  rows,
  onRowClick,
  emptyTitle,
  emptyMessage,
  layout = 'auto',
}: {
  columns: Column<Row>[];
  rows: Row[];
  onRowClick?: (row: Row) => void;
  emptyTitle: string;
  emptyMessage: string;
  /** `fixed` when every column but one has a width, so the table fits and truncates. */
  layout?: 'auto' | 'fixed';
}) {
  return (
    <div className="h-full">
      <DataTable<Row>
        layout={layout} columns={columns} rows={rows} onRowClick={onRowClick} fillHeight emptyTitle={emptyTitle} emptyMessage={emptyMessage} />
    </div>
  );
}

/**
 * What a detail page shows while its client-side stores load: the identity band, the tab
 * strip and two cards, in the real page's geometry — instead of a blank content area.
 */
export function DetailShellSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex h-[calc(100%+2*var(--ds-space-6))] min-h-0 flex-col ds-bleed-x -mt-6 -mb-6 overflow-hidden"
    >
      <div className="shrink-0 border-b border-border bg-canvas ds-gutter-x pt-3">
        <div className="mb-3 flex items-center gap-3">
          <Skeleton width={40} height={40} radius="md" />
          <div className="space-y-2">
            <Skeleton width={220} height={20} />
            <Skeleton width={300} height={12} />
          </div>
        </div>
        <div className="flex gap-6 pb-3">
          {[72, 72, 48, 60, 104, 104].map((w, i) => (
            <Skeleton key={i} width={w} height={14} />
          ))}
        </div>
      </div>
      <div className="ds-gutter-x grid gap-5 py-5 lg:grid-cols-2">
        <Skeleton height={220} radius="lg" />
        <Skeleton height={220} radius="lg" />
      </div>
    </div>
  );
}
