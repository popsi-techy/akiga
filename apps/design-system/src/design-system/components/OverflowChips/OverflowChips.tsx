'use client';

import * as React from 'react';
import { Tooltip } from '../Tooltip/Tooltip';

const CHIP =
  'inline-flex max-w-[140px] items-center rounded-pill border border-border bg-subtle px-2 py-0.5 text-caption-medium text-text-primary';

/** Inside the tinted group the chip lifts off it instead of outlining against it. */
const CHIP_IN_GROUP =
  'inline-flex max-w-[140px] items-center rounded-pill bg-surface px-2 py-0.5 text-caption-medium text-text-primary shadow-xs';

/** The hover card names this many first; its own `+n` loads the rest. */
const MAX_IN_CARD = 10;

export interface OverflowChipItem {
  id: string;
  name: string;
}

/**
 * A few named things plus a `+n` that reveals the rest.
 *
 * For rows that must not change height with their contents — a table cell, a
 * label/value row, a summary beside a button. Naming one or two is what makes the
 * set concrete; the overflow is a real affordance rather than an ellipsis, so
 * hovering or focusing `+n` tells you what did not fit.
 *
 * Promoted out of the product once a second surface needed it: two implementations
 * of "one chip and a +n" would have drifted in chip shape, and the chip shape is
 * the whole point of the pattern.
 *
 * `renderItem` is for items that carry their own mark — an access pill with an
 * app logo, a person with their avatar. Those stay ungrouped: wrapping them in a
 * second tinted pill would nest two answers. People in particular are named with
 * the round avatar and the plain name rather than the default chip, since the
 * shape is what the rest of the product uses to say "person" and a pill around a
 * name claims it is one value among a set.
 */
export interface OverflowChipsProps<T extends OverflowChipItem = OverflowChipItem> {
  items: T[];
  /** How many to name before collapsing the rest. @default 1 */
  max?: number;
  /** Shown when there is nothing to name. @default 'None' */
  emptyLabel?: string;
  /** Custom chip. When set, chips are not grouped into one tinted pill. */
  renderItem?: (item: T) => React.ReactNode;
  /**
   * How the hover card draws what did not fit. `item` repeats `renderItem`, for people and
   * app-logo pills. `pill` names each in a plain pill, for a mark too large to repeat in a
   * wrapping card. @default 'item'
   */
  overflowAs?: 'item' | 'pill';
  /**
   * `onSubtle` inverts the grouped chrome for a grey well: a white capsule,
   * grey named pills, the same +n. Default grouped chrome is a grey capsule
   * with white chips, which disappears on `bg-subtle`.
   */
  tone?: 'default' | 'onSubtle';
}

const CHIP_ON_SUBTLE =
  'inline-flex max-w-[140px] items-center rounded-pill bg-subtle px-2 py-0.5 text-caption-medium text-text-primary';

/**
 * What did not fit. It opens at the height of the first ten and keeps it: loading the rest
 * scrolls inside the card, so the card never grows or moves away from the pointer.
 */
function OverflowCard<T extends OverflowChipItem>({
  items,
  render,
  className,
}: {
  items: T[];
  render: (item: T) => React.ReactNode;
  className: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState<{ width: number; height: number } | null>(null);
  const shown = size ? items : items.slice(0, MAX_IN_CARD);
  const more = items.length - shown.length;
  return (
    <div
      ref={ref}
      data-overflow-card
      style={size ?? undefined}
      className={`ds-scroll flex flex-wrap content-start items-center gap-1.5 overflow-y-auto p-3 ${className}`}
    >
      {shown.map((e) => (
        <React.Fragment key={e.id}>{render(e)}</React.Fragment>
      ))}
      {more > 0 && (
        <button
          type="button"
          aria-label={`Show ${more} more`}
          // Keeps focus on the trigger, whose blur would close the card.
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            const box = ref.current?.getBoundingClientRect();
            if (box) setSize({ width: Math.ceil(box.width), height: box.height });
          }}
          className="rounded-sm px-1 text-caption-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          +{more}
        </button>
      )}
    </div>
  );
}

const onScrollbar = (target: EventTarget | null) => target instanceof Element && target.closest('[data-scrollbar-axis]') != null;

/**
 * The scrollbar floats outside the card, so reaching for it counts as leaving. This holds the
 * card open while the pointer is on the bar, and closes it once the pointer is on neither.
 */
function useCardOpen() {
  const [open, setOpen] = React.useState(false);
  const [held, setHeld] = React.useState(false);
  React.useEffect(() => {
    if (!held) return;
    const onMove = (e: PointerEvent) => {
      if (onScrollbar(e.target)) return;
      setHeld(false);
      if (!(e.target instanceof Element && e.target.closest('[data-overflow-card]'))) setOpen(false);
    };
    document.addEventListener('pointermove', onMove);
    return () => document.removeEventListener('pointermove', onMove);
  }, [held]);
  return {
    open,
    onOpen: () => setOpen(true),
    onClose: (e: React.SyntheticEvent | Event) => {
      if ('relatedTarget' in e && onScrollbar(e.relatedTarget as EventTarget | null)) setHeld(true);
      else setOpen(false);
    },
  };
}

export function OverflowChips<T extends OverflowChipItem = OverflowChipItem>({
  items,
  max = 1,
  emptyLabel = 'None',
  renderItem,
  overflowAs = 'item',
  tone = 'default',
}: OverflowChipsProps<T>) {
  const card = useCardOpen();
  if (items.length === 0) return <span className="text-text-tertiary">{emptyLabel}</span>;

  const shown = items.slice(0, max);
  const rest = items.slice(max);
  const plainCard = renderItem == null || overflowAs === 'pill';
  const onSubtle = tone === 'onSubtle';
  // Named-only chips share one pill with `+n`. Custom chips bring their own
  // shape, so grouping them would nest two pills. `onSubtle` always groups:
  // a lone grey chip on a grey well has no edge.
  const grouped = renderItem == null && (onSubtle || rest.length > 0);

  const chip = (e: T, inGroup: boolean) =>
    renderItem ? (
      renderItem(e)
    ) : (
      <span
        className={onSubtle ? (inGroup ? CHIP_ON_SUBTLE : CHIP) : inGroup ? CHIP_IN_GROUP : CHIP}
        title={e.name}
      >
        <span className="truncate">{e.name}</span>
      </span>
    );

  return (
    <span
      className={[
        // `inline-flex`, so the group is as wide as the chips in it. A block
        // flex container stretches to its cell, which turns the tinted pill
        // into a band across the column and reads as a filled field.
        'inline-flex max-w-full flex-nowrap items-center gap-1.5 align-middle',
        grouped
          ? onSubtle
            ? 'rounded-pill border border-border bg-surface py-1 pl-1 pr-2.5'
            : 'rounded-pill bg-subtle py-1 pl-1 pr-2.5'
          : '',
      ].join(' ')}
    >
      {shown.map((e) => (
        <React.Fragment key={e.id}>{chip(e, grouped)}</React.Fragment>
      ))}
      {rest.length > 0 && (
        <Tooltip
          variant="card"
          {...card}
          // Chips in the overlay too — the same mark for the same kind of thing,
          // so the hidden ones read as a continuation of the row rather than a
          // different list. Free to wrap here: the card sizes to its contents.
          title={
            <OverflowCard
              items={rest}
              className={renderItem ? 'max-w-[420px]' : 'max-w-[260px]'}
              render={(e) =>
                plainCard ? (
                  <span className={CHIP} title={e.name}>
                    <span className="truncate">{e.name}</span>
                  </span>
                ) : (
                  chip(e, false)
                )
              }
            />
          }
        >
          {/* Plain text inside the group, not a second chip: the count is a
              remainder, and giving it the same outline as a named item claims it
              is one. */}
          <span
            tabIndex={0}
            aria-label={`${rest.length} more: ${rest.map((e) => e.name).join(', ')}`}
            className="cursor-help whitespace-nowrap rounded-sm text-caption-medium text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            +{rest.length}
          </span>
        </Tooltip>
      )}
    </span>
  );
}

export default OverflowChips;
