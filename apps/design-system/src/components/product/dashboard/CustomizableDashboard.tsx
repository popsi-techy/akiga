'use client';

/**
 * A dashboard its reader can arrange. Customize turns every tile and card into something to pick
 * up: the whole card is the handle, the others slide aside to show where it will land, and a
 * tilted copy follows the pointer.
 *
 * - Summary tiles reorder along their row.
 * - Cards reorder within a row or move to another (at most four per row; a full row turns red and
 *   refuses the card).
 * - The arrows beside a row move the whole row up or down.
 * - The handles between cards resize them while arranging.
 * - Cards (the widgets icon) shows or hides each tile and card.
 * - Reset (while customizing) goes back to the default layout, or to the layout before this session.
 * - Done saves the layout in this browser.
 */
import * as React from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import WidgetsOutlined from '@mui/icons-material/WidgetsOutlined';
import { Button, ChecklistMenu, Menu, Tooltip, useToast } from '@ds/components';
import {
  MAX_PER_ROW,
  cardIdsOf,
  cloneLayout,
  defaultLayout,
  readLayout,
  sameLayout,
  setShown,
  swapRows,
  writeLayout,
  type DashboardLayout,
  type DashboardSpec,
} from '@/data/dashboard-layout';
import { ResizableRow } from './ResizableRow';

export interface CustomizableDashboardProps<TileId extends string, CardId extends string> {
  /** What this dashboard can show, its default rows and where the arrangement is saved. */
  spec: DashboardSpec<TileId, CardId>;
  title: React.ReactNode;
  /** Not needed when the spec has no tiles. */
  renderTile?: (id: TileId) => React.ReactNode;
  renderCard: (id: CardId) => React.ReactNode;
  tileLabel?: (id: TileId) => string;
  cardLabel: (id: CardId) => string;
  /** A card's share of its row: list cards take a little more, so names and chips fit. */
  cardWeight?: (id: CardId) => number;
}

/** The customize-mode halo: a hairline ring and a soft wash around it, in the border tokens. */
const HALO = '0 0 0 1.5px var(--ds-color-border-strong), 0 0 0 5px var(--ds-color-background-subtle)';

export function CustomizableDashboard<TileId extends string, CardId extends string>({ spec, title, renderTile, renderCard, tileLabel = (id) => id, cardLabel, cardWeight = () => 1 }: CustomizableDashboardProps<TileId, CardId>) {
  type Layout = DashboardLayout<TileId, CardId>;
  const toast = useToast();
  // Read after mount: the server has no saved layout, so both first paint the default.
  const [layout, setLayout] = React.useState<Layout>(() => defaultLayout(spec));
  React.useEffect(() => setLayout(readLayout(spec)), [spec]);

  const [customizing, setCustomizing] = React.useState(false);
  const before = React.useRef<Layout>(layout);
  const [activeCard, setActiveCard] = React.useState<CardId | null>(null);
  const [blockedRow, setBlockedRow] = React.useState<number | null>(null);
  const [hoveredRow, setHoveredRow] = React.useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const tiles = layout.tiles.filter((t) => !layout.hidden.includes(t));
  const rows = layout.rows;

  const toggleCustomize = () => {
    if (customizing) {
      writeLayout(spec, layout);
      setCustomizing(false);
      if (!sameLayout(layout, before.current)) toast.success('Layout saved.');
      return;
    }
    before.current = cloneLayout(layout);
    setCustomizing(true);
  };

  /** Shown or hidden from Dashboard Cards (customize mode only): saved with the layout on Done. */
  const toggleShown = (id: string, shown: boolean) =>
    setLayout((l) => {
      const next = setShown(spec, l, id, shown);
      if (!customizing) writeLayout(spec, next);
      return next;
    });

  // ---- tiles: reorder along the row
  const onTileDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    setLayout((l) => {
      const from = l.tiles.indexOf(active.id as TileId);
      const to = l.tiles.indexOf(over.id as TileId);
      return from < 0 || to < 0 ? l : { ...l, tiles: arrayMove(l.tiles, from, to) };
    });
  };

  // ---- cards: within a row on drop, across rows live as the pointer moves
  const rowOf = (l: Layout, id: string) => l.rows.findIndex((r) => r.includes(id as CardId));

  const onCardDragStart = ({ active }: DragStartEvent) => setActiveCard(active.id as CardId);

  const onCardDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || active.id === over.id) return setBlockedRow(null);
    const from = rowOf(layout, active.id as string);
    const to = rowOf(layout, over.id as string);
    if (from < 0 || to < 0 || from === to) return setBlockedRow(null);
    if (layout.rows[to].filter((c) => c !== active.id).length >= MAX_PER_ROW) return setBlockedRow(to);
    setBlockedRow(null);
    // Move it now, so the target row opens a space for it while it is still being dragged.
    setLayout((l) => {
      const f = rowOf(l, active.id as string);
      const t = rowOf(l, over.id as string);
      if (f < 0 || t < 0 || f === t) return l;
      const next = l.rows.map((r) => [...r]);
      next[f].splice(next[f].indexOf(active.id as CardId), 1);
      const at = next[t].indexOf(over.id as CardId);
      next[t].splice(at >= 0 ? at + 1 : next[t].length, 0, active.id as CardId);
      return { ...l, rows: next.filter((r) => r.length > 0) };
    });
  };

  const onCardDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveCard(null);
    setBlockedRow(null);
    if (!over || active.id === over.id) return;
    setLayout((l) => {
      const r = rowOf(l, active.id as string);
      if (r < 0 || r !== rowOf(l, over.id as string)) return l;
      const next = l.rows.map((x) => [...x]);
      next[r] = arrayMove(next[r], next[r].indexOf(active.id as CardId), next[r].indexOf(over.id as CardId));
      return { ...l, rows: next };
    });
  };

  const onCardDragCancel = () => {
    setActiveCard(null);
    setBlockedRow(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-h2 text-text-primary">{title}</h1>
        <div className="flex items-center gap-2">
          {/* Choosing cards and resetting are part of arranging, so both appear only in customize mode. */}
          {customizing && (
            <>
              <CardsPicker spec={spec} layout={layout} tileLabel={tileLabel} cardLabel={cardLabel} onToggle={toggleShown} />
              <ResetMenu
                onDefault={() => setLayout(defaultLayout(spec))}
                onRecent={() => setLayout(cloneLayout(before.current))}
              />
            </>
          )}
          <Button variant={customizing ? 'inverse' : 'secondary'} size="sm" onClick={toggleCustomize}>
            {customizing ? 'Done' : 'Customize'}
          </Button>
        </div>
      </div>

      {/* Summary tiles: reorder only */}
      {tiles.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onTileDragEnd}>
          <SortableContext items={tiles} strategy={horizontalListSortingStrategy}>
            <ResizableRow customizing={customizing}>
              {tiles.map((id) => (
                <SortableItem key={id} id={id} disabled={!customizing}>
                  <Arrangeable customizing={customizing}>{renderTile?.(id)}</Arrangeable>
                </SortableItem>
              ))}
            </ResizableRow>
          </SortableContext>
        </DndContext>
      )}

      {/* Card rows: across rows, at most four per row */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={onCardDragStart}
        onDragOver={onCardDragOver}
        onDragEnd={onCardDragEnd}
        onDragCancel={onCardDragCancel}
      >
        {rows.map((row, r) => {
          const blocked = blockedRow === r;
          return (
            <div key={r} className="relative" onMouseEnter={() => setHoveredRow(r)} onMouseLeave={() => setHoveredRow(null)}>
              {customizing && hoveredRow === r && rows.length > 1 && (
                <div className="absolute -right-3.5 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1">
                  <RowMover label="Move Row Up" disabled={r === 0} onClick={() => setLayout((l) => swapRows(l, r, r - 1))}>
                    <KeyboardArrowUp sx={{ fontSize: 18 }} />
                  </RowMover>
                  <RowMover label="Move Row Down" disabled={r === rows.length - 1} onClick={() => setLayout((l) => swapRows(l, r, r + 1))}>
                    <KeyboardArrowDown sx={{ fontSize: 18 }} />
                  </RowMover>
                </div>
              )}
              <div
                className="rounded-[18px] p-0.5 transition-[outline-color] duration-150"
                style={{ outline: `2px solid ${blocked ? 'var(--ds-color-status-danger-fill)' : 'transparent'}`, outlineOffset: -2 }}
              >
                <SortableContext items={row} strategy={horizontalListSortingStrategy}>
                  <ResizableRow customizing={customizing} blocked={blocked} weights={row.map(cardWeight)}>
                    {row.map((id) => (
                      <SortableItem key={id} id={id} disabled={!customizing}>
                        <Arrangeable customizing={customizing}>{renderCard(id)}</Arrangeable>
                      </SortableItem>
                    ))}
                  </ResizableRow>
                </SortableContext>
              </div>
            </div>
          );
        })}

        {/* The card being dragged follows the pointer, tilted, while its place shows where it lands. */}
        <DragOverlay dropAnimation={{ duration: 200, easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)' }}>
          {activeCard && (
            <div
              className="pointer-events-none flex h-full cursor-grabbing [&>*]:flex-1"
              style={{ opacity: 0.92, transform: 'rotate(2deg)', boxShadow: 'var(--ds-elevation-lg)', borderRadius: 'var(--ds-radius-lg)' }}
            >
              {renderCard(activeCard)}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

/** A sortable tile or card: in customize mode the whole of it is the handle. */
function SortableItem({ id, disabled, children }: { id: string; disabled: boolean; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  return (
    <div
      ref={setNodeRef}
      {...(disabled ? {} : attributes)}
      {...(disabled ? {} : listeners)}
      className="flex w-full [&>*]:flex-1"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        cursor: disabled ? undefined : 'grab',
        touchAction: disabled ? undefined : 'none',
      }}
    >
      {children}
    </div>
  );
}

/** The halo that says "this can be moved"; the content is shown, not used, while arranging. */
function Arrangeable({ customizing, children }: { customizing: boolean; children: React.ReactNode }) {
  return (
    <div
      className="flex min-w-0 flex-col transition-shadow duration-200 [&>*]:flex-1"
      style={{ borderRadius: 'var(--ds-radius-lg)', boxShadow: customizing ? HALO : undefined }}
    >
      <div className={['flex min-w-0 flex-1 flex-col [&>*]:flex-1', customizing ? 'pointer-events-none select-none' : ''].join(' ')}>{children}</div>
    </div>
  );
}

function RowMover({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip title={disabled ? '' : label} placement="left">
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className="grid h-7 w-7 place-items-center rounded-full border border-border bg-surface text-icon transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:cursor-default disabled:text-text-disabled"
        style={{ boxShadow: disabled ? 'none' : 'var(--ds-elevation-md)' }}
      >
        {children}
      </button>
    </Tooltip>
  );
}

/** An icon button in the header, with the tooltip saying what it opens. */
function HeaderIcon({ label, icon, open, onClick }: { label: string; icon: React.ReactNode; open?: boolean; onClick?: (e: React.MouseEvent<HTMLElement>) => void }) {
  return (
    <Tooltip title={open ? '' : label}>
      <Button variant="tertiary" size="sm" iconOnly aria-label={label} aria-expanded={open} onClick={onClick}>
        {icon}
      </Button>
    </Tooltip>
  );
}

/** Which tiles and cards are on the dashboard: checked is shown. The DS checklist, applied on Apply. */
function CardsPicker<TileId extends string, CardId extends string>({
  spec,
  layout,
  tileLabel,
  cardLabel,
  onToggle,
}: {
  spec: DashboardSpec<TileId, CardId>;
  layout: DashboardLayout<TileId, CardId>;
  tileLabel: (id: TileId) => string;
  cardLabel: (id: CardId) => string;
  onToggle: (id: string, shown: boolean) => void;
}) {
  const name = spec.tiles.length > 0 ? 'Dashboard Cards' : 'Cards';
  return (
    <ChecklistMenu
      title={name}
      trigger={({ onClick, open }) => <HeaderIcon label={name} icon={<WidgetsOutlined sx={{ fontSize: 18 }} />} open={open} onClick={onClick} />}
      groups={[
        ...(spec.tiles.length > 0 ? [{ heading: 'Summary Tiles', options: spec.tiles.map((id) => ({ id, label: tileLabel(id) })) }] : []),
        { heading: spec.tiles.length > 0 ? 'Cards' : undefined, options: cardIdsOf(spec).map((id) => ({ id, label: cardLabel(id) })) },
      ]}
      isChecked={(id) => !layout.hidden.includes(id)}
      onToggle={onToggle}
      staged
    />
  );
}

/** Reset while customizing: to the default layout, or to the one before this session. */
function ResetMenu({ onDefault, onRecent }: { onDefault: () => void; onRecent: () => void }) {
  return (
    <Menu
      ariaLabel="Reset Layout"
      trigger={<HeaderIcon label="Reset Layout" icon={<RestartAltOutlined sx={{ fontSize: 18 }} />} />}
      items={[
        { label: 'Reset to Default', description: 'Restore the original layout', onClick: onDefault },
        { label: 'Reset to Recently Changed', description: 'Undo the changes made this session', onClick: onRecent },
      ]}
    />
  );
}
