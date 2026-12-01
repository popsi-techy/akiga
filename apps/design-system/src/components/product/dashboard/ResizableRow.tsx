'use client';

/**
 * A row of dashboard cards. Normally a plain flex row (each card's share set by its weight). While
 * customizing, a handle sits between each pair of cards: drag it to give one card more of the row
 * and its neighbor less, down to a fifth of the row (never under 160px). Widths are a working
 * aid while arranging; leaving customize mode returns the row to its weights.
 */
import * as React from 'react';

const MIN_WIDTH_PCT = 0.2;
const MIN_WIDTH_FLOOR = 160;
const HANDLE_WIDTH = 20;

export function ResizableRow({
  children,
  customizing,
  weights,
  blocked = false,
}: {
  children: React.ReactNode;
  customizing: boolean;
  /** Each card's share of the row in normal mode. */
  weights?: number[];
  /** The row is full and refuses the card being dragged: the handles turn red. */
  blocked?: boolean;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  // Each card's share of the row, as a fraction: it fills the row at any width, even after a resize.
  const [shares, setShares] = React.useState<number[] | null>(null);
  const [hovered, setHovered] = React.useState<number | null>(null);
  const [dragging, setDragging] = React.useState<number | null>(null);
  const items = React.Children.toArray(children);
  const count = items.length;
  const weightKey = (weights ?? []).join(',');

  // Customize starts from the row's weights; a card dropped in or taken out shares the row equally.
  React.useLayoutEffect(() => {
    if (!customizing) {
      if (shares) setShares(null);
      return;
    }
    if (!shares) {
      const w = Array.from({ length: count }, (_, i) => weights?.[i] ?? 1);
      const sum = w.reduce((a, b) => a + b, 0);
      setShares(w.map((x) => x / sum));
    } else if (shares.length !== count) {
      setShares(Array(count).fill(1 / count));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customizing, count, weightKey, shares]);

  const startDrag = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!shares) return;
    setDragging(index);
    const startX = e.clientX;
    const start = [...shares];
    const pair = start[index] + start[index + 1];
    const cardsWidth = (containerRef.current?.getBoundingClientRect().width ?? 0) - HANDLE_WIDTH * (count - 1);
    if (cardsWidth <= 0) return;
    const min = Math.max(MIN_WIDTH_FLOOR / cardsWidth, MIN_WIDTH_PCT);
    const onMove = (mv: MouseEvent) => {
      const a = Math.max(min, Math.min(start[index] + (mv.clientX - startX) / cardsWidth, pair - min));
      setShares((prev) => {
        if (!prev) return prev;
        const next = [...prev];
        next[index] = a;
        next[index + 1] = pair - a;
        return next;
      });
    };
    const onUp = () => {
      setDragging(null);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  if (!customizing) {
    return (
      <div ref={containerRef} className="flex flex-col items-stretch gap-5 lg:flex-row">
        {items.map((child, i) => (
          <div key={i} className="flex min-w-0 [&>*]:flex-1" style={{ flex: `${weights?.[i] ?? 1} 1 0%` }}>
            {child}
          </div>
        ))}
      </div>
    );
  }

  const out: React.ReactNode[] = [];
  items.forEach((child, i) => {
    out.push(
      <div
        key={`card-${i}`}
        className="flex items-stretch [&>*]:flex-1"
        style={{
          width: shares?.[i] !== undefined ? `calc((100% - ${HANDLE_WIDTH * (count - 1)}px) * ${shares[i]})` : undefined,
          flex: shares?.[i] !== undefined ? '0 0 auto' : '1 1 0%',
          minWidth: MIN_WIDTH_FLOOR,
        }}
      >
        {child}
      </div>,
    );
    if (i < count - 1) {
      const active = hovered === i || dragging === i;
      out.push(
        <div
          key={`handle-${i}`}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Cards"
          onMouseDown={(e) => startDrag(i, e)}
          onMouseEnter={() => setHovered(i)}
          onMouseLeave={() => setHovered(null)}
          className="z-10 flex shrink-0 cursor-col-resize items-center justify-center self-stretch"
          style={{ width: HANDLE_WIDTH }}
        >
          <div
            className="h-[70%] min-h-10 w-0.5 rounded-full transition-colors"
            style={{
              background: blocked
                ? 'var(--ds-color-status-danger-fill)'
                : active
                  ? 'var(--ds-color-brand-primary)'
                  : 'transparent',
            }}
          />
        </div>,
      );
    }
  });
  return (
    <div ref={containerRef} className="flex w-full flex-nowrap items-stretch">
      {out}
    </div>
  );
}
