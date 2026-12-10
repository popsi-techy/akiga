'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { AppIcon, Avatar, Input, PeekSlot, ProgressRing, Tooltip } from '@ds/components';
import {
  RESOURCE_TYPE_LABEL,
  RESOURCE_TYPE_PLURAL,
  cartBreakdown,
  cartStatusOf,
  itemFlowProgress,
  requestItems,
  visibleApprovalLevels,
  type GovernanceRequest,
  type GovernanceRequestItem,
} from '@/data/request-governance';
import { ApprovalFlowCanvas } from './ApprovalFlowCanvas';
import { LevelDetailPanel } from './LevelDetailPanel';
import { ItemInfoTip, RequestItemCard } from './RequestItemCard';

/**
 * The body of a request — its cart on the left, the selected line's approval flow on the
 * right.
 *
 * It replaced a table of cart lines. A table answered "what is on this request" and
 * nothing else: the flow every line is moving through — which stage, who is holding it,
 * how long it has been there — was one cell of prose per row, and reading it meant opening
 * a drawer per line and holding four drawers in your head.
 *
 * So the cart became a rail and the flow became the page. The rail is the picker and stays
 * scannable — four facts a line; the canvas is where the reading happens. The first line is
 * selected on arrival because an empty canvas beside a full rail is a page asking a
 * question it could have answered itself.
 */
/**
 * The opening band of each column.
 *
 * One height, declared once, so the two columns start on the same line either side of the
 * divider. Only the canvas's band closes with a rule: the rail's separator is the search
 * field under it, and a rule as well would be two separators for one boundary.
 */
const HEADER_BAND = 'flex h-16 shrink-0';

export function RequestFlowBoard({
  row,
  selectedItemId,
  onSelectItem,
  onChanged,
}: {
  row: GovernanceRequest;
  /** Called after the board changes the request, so the page re-reads it. */
  onChanged?: () => void;
  /** The line to show. Falls back to the first — an unknown id is a stale deep link,
   *  not an empty canvas. */
  selectedItemId?: string | null;
  onSelectItem?: (item: GovernanceRequestItem) => void;
}) {
  const items = requestItems(row);
  const [levelIndex, setLevelIndex] = React.useState<number | null>(null);
  const [query, setQuery] = React.useState('');

  const selected: GovernanceRequestItem | undefined =
    items.find((i) => i.id === selectedItemId) ?? items[0];

  // Level 2 of one line is not level 2 of another, and a request opened from another id
  // shares nothing with the panel that was open on it.
  React.useEffect(() => {
    setLevelIndex(null);
  }, [row.id, selected?.id]);

  /**
   * Every line's progress, read once.
   *
   * The count, the segment line and the cards all want it, and calling
   * `itemFlowProgress` per consumer walked the cart three times for one answer — which is
   * also how three places start disagreeing about whether a line is done.
   */
  const flow = React.useMemo(
    () => new Map(items.map((i) => [i.id, itemFlowProgress(row, i)])),
    [items, row],
  );
  const progress = selected ? flow.get(selected.id) ?? null : null;
  // The tally splits what is left the same way the header does: failed, pending.
  const tally = cartStatusOf(row);
  // A canceled request counts only the lines that landed before it was withdrawn.
  const landed = items.filter((i) => flow.get(i.id)?.complete).length;

  /**
   * One cart, one kind of thing — so the rail names it once, in its heading, instead of
   * repeating it on every card below. A cart holding more than one kind falls back to the
   * generic noun, because a heading that names only the first line's type would be wrong
   * about the rest.
   */
  const types = new Set(items.map((i) => i.resourceType));
  const railHeading =
    types.size === 1
      ? `Requested ${RESOURCE_TYPE_PLURAL[items[0].resourceType]}`
      : 'Requested Items';

  // The search narrows the rail and nothing else. A line the reader is looking at stays on
  // the canvas even once it has been typed out of the list — losing the thing you were
  // reading because you went looking for something else is not a filter, it is a bug.
  const q = query.trim().toLowerCase();
  const shown = q
    ? items.filter((i) =>
        [i.resourceName, i.resourceDetail, i.appName, RESOURCE_TYPE_LABEL[i.resourceType]]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
      )
    : items;

  if (!selected || !progress) {
    return (
      <div className="grid h-full place-items-center">
        <p className="text-body-sm text-text-secondary">This request has no catalog items yet.</p>
      </div>
    );
  }

  // Entitlements only. An entitlement is defined *inside* one application, so its name is
  // ambiguous without it — "Write" means nothing until you know which system. A technical
  // role bundles access that can span applications, so prefixing it with one of them would
  // claim a scope it does not have, and an application is its own name.
  const parentApp = selected.resourceType === 'entitlement' ? selected.appName ?? null : null;
  // A cart of one has nothing to search and nothing to group, so the rail keeps neither
  // the field nor the section labels — and the title band then owns the closing rule.
  const searchable = items.length > 1;


  const card = (item: GovernanceRequestItem) => (
    <RequestItemCard
      key={item.id}
      item={item}
      progress={flow.get(item.id)!}
      selected={item.id === selected.id}
      onSelect={() => onSelectItem?.(item)}
    />
  );

  const levels = visibleApprovalLevels(progress.view);
  const openLevel = levelIndex === null ? null : levels[levelIndex] ?? null;

  return (
    /* Full-bleed out of the shell's page gutter. The board is a docked split, not a pair
       of cards on a page: the rule between the columns is the only edge either of them
       needs, and giving each one a border and a 20px gutter as well spent ~60px of the
       canvas on chrome that said nothing. */
    <div className="ds-bleed-x -mt-5 flex h-[calc(100%+var(--ds-space-5))] min-h-0">
      {/*
        * Measured in the page, not computed on paper — the arithmetic came out 4px light
        * twice. A card's title row spends 209px of the rail before a letter is drawn: the
        * rail's 24px gutters, the card's 16px padding, the 28px mark, the gaps either side
        * of the text, and the widest risk chip, "Critical (88)" at 79. The catalogue's
        * longest name, "Production Administrator", is 169 at `text-body-strong`, which
        * puts the floor at 378. 380 is that with room, and 400 gives the next long name
        * somewhere to go.
        *
        * 300 was the floor from when the card carried no risk chip on that row. Keeping it
        * and shrinking the chip instead traded the name — the one thing the rail exists to
        * show — for a fact that had nowhere better to be.
        *
        * `xl` rather than a viewport guess: this rail sits beside the app sidebar and the
        * canvas, so what matters is the container, not the window.
        */}
      <aside className="flex min-h-0 w-[352px] shrink-0 flex-col border-r border-border xl:w-[360px]">
        {/*
          * Band one — what this list is.
          *
          * A real heading, not a third grey overline. The band used to stack an overline,
          * a caption and a rule at the same 12px weight, so nothing in it led and the
          * reader had three quiet lines to sort through before reaching the cards. The
          * name now carries the weight, the count hangs under it, and the overline is
          * freed for the level below — the section labels inside the list — which is what
          * makes those read as subordinate to this rather than as its equals.
          *
          * Same 64px as the canvas header, so the two columns still open level.
          */}
        {/* One compact band, the same as the API calls rail: the heading with its count in
            brackets and the pending tally opposite, then the search right under it, closed by
            the rule. */}
        <div className="shrink-0 border-b border-border px-6 py-3">
          <div className={`flex items-center justify-between gap-3 ${searchable ? 'mb-2' : ''}`}>
            <h2 className="min-w-0 truncate text-body-sm-strong text-text-primary">
              {railHeading} ({items.length})
            </h2>
            <Tooltip
              title={
                <span className="flex flex-col gap-1 py-0.5">
                  {cartBreakdown(row).map((b) => (
                    <span key={b.label} className="flex items-center justify-between gap-4">
                      <span className="flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: b.intent === 'neutral' ? 'var(--ds-color-icon-default)' : `var(--ds-color-status-${b.intent}-fill)` }}
                        />
                        {b.label}
                      </span>
                      <span className="tabular-nums">{b.count}</span>
                    </span>
                  ))}
                </span>
              }
            >
            <span
              tabIndex={0}
              className="flex shrink-0 cursor-default items-center gap-1.5 rounded text-caption text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <ProgressRing
                value={row.canceled ? landed : tally.completed}
                total={items.length}
                size={16}
                accent="var(--ds-color-status-success-fill)"
                completeCheck={false}
                // Each line in its state's colour, matching the tally beside it.
                segments={
                  row.canceled
                    ? undefined
                    : [
                        { value: tally.completed, color: 'var(--ds-color-status-success-fill)' },
                        { value: tally.failed, color: 'var(--ds-color-status-danger-fill)' },
                        { value: tally.pending, color: 'var(--ds-color-status-warning-fill)' },
                      ]
                }
              />
              {row.canceled
                ? `${items.length - landed} of ${items.length} canceled`
                : railTally(tally)}
            </span>
            </Tooltip>
          </div>
          {searchable && (
            <Input
              size="sm"
              placeholder={`Search items e.g. ${items[0].resourceName}`}
              aria-label="Search Requested Items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            />
          )}
        </div>

        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {/* One column, in the order the cart was filed. Splitting it under "Pending" and
              "Completed" headings cut a two-card rail into two one-card lists, which is
              more structure than a cart of this size has in it — each card already says
              its own state, and the band above says how many are left. */}
          <div className="-mx-2.5 flex flex-col gap-0.5">{shown.map(card)}</div>

          {shown.length === 0 && (
            <p className="text-body-sm text-text-secondary">
              Nothing on this request matches “{query.trim()}”.
            </p>
          )}
        </div>
      </aside>

      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Chips sit against the name, not at the far edge: they qualify it, and a header
            that pushes them to the right reads as two unrelated things on one line. */}
        <header className={`${HEADER_BAND} items-center gap-3 border-b border-border px-8`}>
          {/* An application and an entitlement both belong to a vendor, so they wear its
              logo — the same mark the reader already knows from the catalog. `surface`
              rather than the default tile: this band is white, so the logo sits on the
              header rather than in a box of its own.

              A technical role belongs to no single application, so there is no logo to
              wear. It takes the tile the request table gives it — the glyph on its amber
              ground — rather than a bare glyph, which on a white band read as an
              unfinished image slot beside the vendor marks it alternates with. */}
          {/* The record's avatar: a technical role spans apps, so it takes the square entity
              letter avatar; an application or entitlement wears its vendor's logo. */}
          {selected.resourceType === 'role' ? (
            <Avatar name={selected.resourceName} size="md" kind="entity" />
          ) : (
            <AppIcon
              app={selected.resourceType === 'application' ? selected.resourceName : selected.appName}
              logoFrom={selected.appType}
              size={40}
              variant="outlined"
            />
          )}
          {/* Name with its details tip, then the one-line description under it. */}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 className="min-w-0 truncate text-h5 text-text-primary">
                {parentApp && (
                  <>
                    <span className="text-body-lg text-text-secondary">{parentApp}</span>
                    <span aria-hidden className="text-text-tertiary">
                      {' – '}
                    </span>
                  </>
                )}
                {selected.resourceName}
              </h2>
              <ItemInfoTip item={selected} riskScore={progress.view.riskScore} />
            </div>
            {selected.resourceDetail && (
              <p className="truncate text-caption text-text-secondary" title={selected.resourceDetail}>
                {selected.resourceDetail}
              </p>
            )}
          </div>
        </header>

        {/* The level panel docks beside the flow and below the header, so the header keeps
            saying which line is on the board while a level is open. */}
        {/* `overflow-x-auto` is the release valve for the floor below: the flow keeps a
            readable width and the docked panel keeps its own, and on a window too narrow
            for both the board scrolls sideways rather than crushing the nodes to one word
            a line. It never appears at a width anyone administers from. */}
        <div className="flex min-h-0 flex-1 overflow-x-auto">
          {/* The flow's own ground. White nodes on a white page read as a list; on the
              subtle ground they read as a diagram — the same ground the workflow builder's
              canvas uses, so the two canvases in the product are one idea. */}
          <div className="ds-scroll min-h-0 min-w-[420px] flex-1 overflow-y-auto bg-subtle px-8 py-6">
            <ApprovalFlowCanvas
              progress={progress}
              item={selected}
              onChanged={onChanged}
              selectedLevelIndex={levelIndex}
              onSelectLevel={(i) => setLevelIndex((prev) => (prev === i ? null : i))}
            />
          </div>

          <PeekSlot open={Boolean(openLevel)} width={380} flush>
            {openLevel && levelIndex !== null && (
              <LevelDetailPanel
                hop={openLevel}
                index={levelIndex}
                progress={progress}
                onClose={() => setLevelIndex(null)}
              />
            )}
          </PeekSlot>
        </div>
      </section>
    </div>
  );
}

/**
 * The rail's tally: "1 of 2 pending" while every open line is in one state, "2 of 2
 * completed" once all have settled. Open lines in both states (failed, pending) drop the
 * total, so the band still fits beside the heading: "1 failed · 1 pending".
 */
function railTally(t: { open: number; failed: number; pending: number; total: number }): string {
  if (t.open === 0) return `${t.total} of ${t.total} completed`;
  const parts = (
    [
      [t.failed, 'failed'],
      [t.pending, 'pending'],
    ] as const
  ).filter(([n]) => n > 0);
  if (parts.length === 1) return `${parts[0][0]} of ${t.total} ${parts[0][1]}`;
  return parts.map(([n, word]) => `${n} ${word}`).join(' · ');
}
