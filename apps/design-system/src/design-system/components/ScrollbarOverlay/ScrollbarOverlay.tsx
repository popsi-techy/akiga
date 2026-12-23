'use client';

import * as React from 'react';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import ArrowDropUp from '@mui/icons-material/ArrowDropUp';
import ArrowLeft from '@mui/icons-material/ArrowLeft';
import ArrowRight from '@mui/icons-material/ArrowRight';
import { zIndex } from '../../tokens/tokens';

type Axis = 'x' | 'y';

/** The strip at the region's edge that answers to the pointer. */
const EDGE = 10;
/** Room for an arrow at each end. Kept while thin too, so the thumb does not jump as it widens. */
const ARROW = 14;
const MIN_THUMB = 28;
const STEP = 48;
/** How long the bar outlives the pointer, so brushing past the edge does not make it flicker. */
const LINGER = 400;
/** Rounding leaves a pixel or two of overflow that nobody can scroll to. */
const SLACK = 2;

/**
 * Every scroll region in the product, by the classes it already has. globals.css hides the native
 * bar on the same ones. Sideways is listed apart: a region that scrolls down also computes to
 * `overflow-x: auto`, and must not grow a second bar over a stray pixel.
 */
const REGIONS: Record<Axis, string> = {
  y: '.ds-scroll:not(.overflow-x-auto), .MuiPopover-paper, .MuiAutocomplete-listbox',
  x: '.MuiTableContainer-root, .ds-scroll.overflow-x-auto, .ds-scroll.overflow-auto, .ds-editor-content pre',
};

const overflowOf = (el: HTMLElement, axis: Axis) =>
  axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;

type Geometry = { left: number; top: number; length: number; thumbAt: number; thumb: number; inverse: boolean };

/** Where the region is really visible: some are larger than the parent that clips them. */
function visibleBox(el: HTMLElement) {
  let { top, right, bottom, left } = el.getBoundingClientRect();
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).overflow === 'visible') continue;
    const b = p.getBoundingClientRect();
    top = Math.max(top, b.top);
    right = Math.min(right, b.right);
    bottom = Math.min(bottom, b.bottom);
    left = Math.max(left, b.left);
  }
  return { top, right: Math.min(right, window.innerWidth), bottom: Math.min(bottom, window.innerHeight), left };
}

/**
 * A page body that scrolls runs its content to its own edge, with the page's gutter beyond. There the
 * bar goes in the gutter instead of over the text. A table or a card keeps it inside its border.
 */
function gutterShift(el: HTMLElement): number {
  const main = el.parentElement?.closest('main');
  if (!main || el.matches(REGIONS.x)) return 0;
  const own = getComputedStyle(el);
  if (parseFloat(own.paddingRight) >= EDGE || parseFloat(own.borderRightWidth) > 0) return 0;
  const gutter = parseFloat(getComputedStyle(main).paddingRight);
  const flush = Math.abs(main.getBoundingClientRect().right - gutter - el.getBoundingClientRect().right) <= 1;
  return flush && gutter > EDGE ? EDGE : 0;
}

function measure(el: HTMLElement, axis: Axis): Geometry | null {
  const max = overflowOf(el, axis);
  if (!el.isConnected || max <= SLACK) return null;
  const box = visibleBox(el);
  const start = axis === 'y' ? box.top + Number(el.dataset.scrollbarTop ?? 0) : box.left;
  // Where both bars show, the sideways one stops short of the corner.
  const corner = axis === 'x' && el.matches(REGIONS.y) && overflowOf(el, 'y') > SLACK ? EDGE : 0;
  const length = (axis === 'y' ? box.bottom : box.right - corner) - start;
  const track = length - ARROW * 2;
  if (track < MIN_THUMB * 1.5) return null;
  const [client, full, at] = axis === 'y' ? [el.clientHeight, el.scrollHeight, el.scrollTop] : [el.clientWidth, el.scrollWidth, el.scrollLeft];
  const thumb = Math.max(MIN_THUMB, (track * client) / full);
  return {
    left: axis === 'y' ? box.right - EDGE + gutterShift(el) : start,
    top: axis === 'y' ? start : box.bottom - EDGE,
    length,
    thumb,
    thumbAt: ARROW + ((track - thumb) * at) / max,
    inverse: el.dataset.scrollbar === 'inverse',
  };
}

/** The nearest region around `from` that has something to scroll this way. */
function regionAt(from: EventTarget | null, axis: Axis): HTMLElement | null {
  let el = from instanceof Element ? from.closest<HTMLElement>(REGIONS[axis]) : null;
  while (el && (overflowOf(el, axis) <= SLACK || !/auto|scroll/.test(getComputedStyle(el)[axis === 'y' ? 'overflowY' : 'overflowX']))) {
    el = el.parentElement?.closest<HTMLElement>(REGIONS[axis]) ?? null;
  }
  return el;
}

/**
 * The product's scrollbars, mounted once in the root layout. Pointing at a region that scrolls shows
 * a thin bar at its edge; pointing at the bar widens it into a full one with a track and arrows. It
 * floats over the region, so showing it never moves the content.
 *
 * Regions need nothing of their own beyond `.ds-scroll`. They keep scrolling natively (wheel, touch,
 * keyboard), so the bars are hidden from assistive technology: they are the mouse's way in, by drag,
 * by a click on the track, or by the arrows.
 *
 * Two attributes for the exceptions: `data-scrollbar="inverse"` on a dark surface, and
 * `data-scrollbar-top` in pixels to start the bar lower, clear of a control on the same edge.
 */
export function ScrollbarOverlay() {
  return (
    <>
      <Bar axis="y" />
      <Bar axis="x" />
    </>
  );
}

function Bar({ axis }: { axis: Axis }) {
  const vertical = axis === 'y';
  const root = React.useRef<HTMLDivElement>(null);
  const region = React.useRef<HTMLElement | null>(null);
  const drag = React.useRef<{ from: number; scroll: number; ratio: number } | null>(null);
  const hideTimer = React.useRef(0);
  const thinTimer = React.useRef(0);
  const repeat = React.useRef(0);
  const [geo, setGeo] = React.useState<Geometry | null>(null);
  const [shown, setShown] = React.useState(false);
  const [wide, setWide] = React.useState(false);

  const scrollBy = (by: number) => region.current?.scrollBy(vertical ? { top: by } : { left: by });

  React.useEffect(() => {
    let observer: ResizeObserver | null = null;
    let last: EventTarget | null = null;
    let pointer = { x: -1, y: -1 };

    const refresh = () => {
      const next = region.current ? measure(region.current, axis) : null;
      if (next) setGeo((g) => (g && (Object.keys(next) as (keyof Geometry)[]).every((k) => g[k] === next[k]) ? g : next));
      else setShown(false);
      return next !== null;
    };
    const hideSoon = (ms = LINGER) => {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => setShown(false), ms);
    };
    const thinSoon = () => {
      window.clearTimeout(thinTimer.current);
      thinTimer.current = window.setTimeout(() => setWide(false), LINGER);
    };
    const show = (el: HTMLElement) => {
      window.clearTimeout(hideTimer.current);
      if (region.current !== el) {
        region.current = el;
        setWide(false);
        observer?.disconnect();
        observer = new ResizeObserver(refresh);
        observer.observe(el);
        // The content growing (a group opening) changes the bar, but not the region's own size.
        for (const c of Array.from(el.children)) observer.observe(c);
      }
      if (refresh()) setShown(true);
    };

    const onMove = (e: PointerEvent) => {
      if (drag.current || e.pointerType === 'touch') return;
      pointer = { x: e.clientX, y: e.clientY };
      // Most moves stay on the same element: nothing to look up again.
      if (e.target !== last) onTarget(e.target);
    };
    const onTarget = (target: EventTarget | null) => {
      last = target;
      if (root.current?.contains(target as Node)) {
        window.clearTimeout(hideTimer.current);
        window.clearTimeout(thinTimer.current);
        return;
      }
      thinSoon();
      const el = regionAt(target, axis);
      if (el) show(el);
      else hideSoon();
    };
    // Under a pointer that stays still, a drawer or menu can open, or a region can fill until it scrolls.
    const watch = window.setInterval(() => {
      if (drag.current || pointer.x < 0) return;
      const under = document.elementFromPoint(pointer.x, pointer.y);
      if (under !== last) {
        // Whatever opened covers the old region, so its bar goes at once instead of lingering on top.
        if (under && !root.current?.contains(under) && !region.current?.contains(under)) setShown(false);
        onTarget(under);
      } else if (!root.current?.contains(under)) {
        const el = regionAt(under, axis);
        if (el) show(el);
      }
    }, 150);
    const onLeave = () => {
      last = null;
      pointer = { x: -1, y: -1 };
      if (drag.current) return;
      thinSoon();
      hideSoon();
    };
    const onScroll = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement)) return;
      // Its own scroll moves the thumb; an ancestor's moves the region the bar sits on.
      if (region.current && el.contains(region.current)) refresh();
      // Scrolling from the keyboard shows the bar as well, for as long as it moves.
      if (
        el !== region.current &&
        !drag.current &&
        el.contains(document.activeElement) &&
        !el.matches(':hover') &&
        !root.current?.matches(':hover') &&
        regionAt(el, axis) === el
      ) {
        show(el);
      }
      if (el === region.current && !drag.current && !el.matches(':hover') && !root.current?.matches(':hover')) {
        if (refresh()) setShown(true);
        hideSoon(1000);
      }
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', refresh);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', refresh);
      window.clearInterval(watch);
      observer?.disconnect();
      for (const t of [hideTimer, thinTimer, repeat]) window.clearTimeout(t.current);
    };
  }, [axis]);

  if (!geo) return null;

  const stopRepeat = () => window.clearTimeout(repeat.current);
  const hold = (by: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const go = (wait: number) => {
      scrollBy(by);
      repeat.current = window.setTimeout(() => go(60), wait);
    };
    go(350);
  };
  const arrow = (by: number, Icon: typeof ArrowDropUp, at: string) => (
    <span
      onPointerDown={hold(by)}
      onPointerUp={stopRepeat}
      onPointerLeave={stopRepeat}
      onPointerCancel={stopRepeat}
      className={`absolute flex items-center justify-center transition-opacity duration-150 ${vertical ? 'inset-x-0 h-3.5' : 'inset-y-0 w-3.5'} ${at} ${
        wide ? 'opacity-100' : 'opacity-0'
      } ${geo.inverse ? 'text-white/60 hover:text-white' : 'text-icon-subtle hover:text-icon'}`}
    >
      <Icon sx={{ fontSize: 14 }} />
    </span>
  );

  const thumbTone = geo.inverse
    ? wide
      ? 'bg-white/50 hover:bg-white/70'
      : 'bg-white/30'
    : wide
      ? 'bg-icon-subtle'
      : 'bg-border-strong';
  const thumbSize = vertical ? `right-0.5 ${wide ? 'w-1.5' : 'w-[3px]'}` : `bottom-0.5 ${wide ? 'h-1.5' : 'h-[3px]'}`;

  return (
    <div
      ref={root}
      aria-hidden
      data-scrollbar-axis={axis}
      onPointerEnter={() => setWide(true)}
      onWheel={(e) => region.current?.scrollBy({ top: e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY, left: e.deltaX })}
      onPointerDown={(e) => {
        // The track: one page towards the click. preventDefault keeps focus, so an open menu stays open.
        const el = region.current;
        if (!el || e.button !== 0) return;
        e.preventDefault();
        const at = vertical ? e.clientY - geo.top : e.clientX - geo.left;
        scrollBy((at < geo.thumbAt ? -0.9 : 0.9) * (vertical ? el.clientHeight : el.clientWidth));
      }}
      className={`fixed select-none rounded-pill transition-[opacity,background-color] duration-150 motion-reduce:transition-none ${
        shown ? 'opacity-100' : 'pointer-events-none opacity-0'
      } ${wide ? (geo.inverse ? 'bg-white/10' : 'bg-sunken') : ''}`}
      style={{ left: geo.left, top: geo.top, zIndex: zIndex.tooltip, ...(vertical ? { width: EDGE, height: geo.length } : { height: EDGE, width: geo.length }) }}
    >
      {arrow(-STEP, vertical ? ArrowDropUp : ArrowLeft, vertical ? 'top-0' : 'left-0')}
      <span
        onPointerDown={(e) => {
          const el = region.current;
          if (!el || e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          const travel = Math.max(1, geo.length - ARROW * 2 - geo.thumb);
          drag.current = {
            from: vertical ? e.clientY : e.clientX,
            scroll: vertical ? el.scrollTop : el.scrollLeft,
            ratio: overflowOf(el, axis) / travel,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const el = region.current;
          if (!d || !el) return;
          const to = d.scroll + ((vertical ? e.clientY : e.clientX) - d.from) * d.ratio;
          if (vertical) el.scrollTop = to;
          else el.scrollLeft = to;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        className={`absolute rounded-full duration-150 motion-reduce:transition-none ${vertical ? 'transition-[width,background-color]' : 'transition-[height,background-color]'} ${thumbSize} ${thumbTone}`}
        style={vertical ? { top: geo.thumbAt, height: geo.thumb } : { left: geo.thumbAt, width: geo.thumb }}
      />
      {arrow(STEP, vertical ? ArrowDropDown : ArrowRight, vertical ? 'bottom-0' : 'right-0')}
    </div>
  );
}
