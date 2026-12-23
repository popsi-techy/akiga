'use client';

import * as React from 'react';

/**
 * PathName — a long name that is a path, shortened in the order its parts matter.
 *
 * Why plain CSS truncation is insufficient: `text-overflow: ellipsis` cuts from the end, so a name
 * like "GitHub/Folder 1/Folder A/Folder A1/file.pdf : Read" loses the file and the access level —
 * the two things it exists to say — and keeps the folders nobody reads. Cutting every part evenly
 * is no better: "Rea…" could be Read or Read and Write.
 *
 * A name is read as `root/middle…/leaf : qualifier` (split on "/" and the last " : "). As the room
 * narrows it gives up, in order:
 *   1. middle segments, from the root side, into one "…";
 *   2. then the root, down to its minimum;
 *   3. then the leaf and the qualifier together, always the longer of the two first, so neither
 *      swallows the row. A file keeps its extension ("quart….pdf").
 * Every part keeps at least {@link MIN_CHARS} characters (a file, that many plus its extension) and
 * its own "…". A name with neither "/"
 * nor " : " truncates at the end like any other text. The full name is always the tooltip and what
 * assistive technology reads.
 *
 * It measures with a hidden copy of the text in the same box, so weight and letter-spacing count,
 * and re-fits on resize, so it adapts to table columns, chips and drawers alike.
 */
export interface PathNameProps {
  /** The full name, e.g. "GitHub/Folder 1/Folder A/file.pdf : Read". */
  text: string;
  /** Typography and colour; the component adds only the layout it needs. */
  className?: string;
  /** Path separator. @default '/' */
  separator?: string;
  /** Separator before the qualifier (access level). @default ' : ' */
  qualifierSeparator?: string;
}

/** The fewest characters a part keeps before its "…". */
const MIN_CHARS = 4;
const ELLIPSIS = '…';


const extOf = (s: string) => /\.[A-Za-z0-9]{1,5}$/.exec(s)?.[0] ?? '';

const cutEnd = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, Math.max(1, n))}${ELLIPSIS}`);

/** Shortens a leaf, keeping its extension so the file type still reads: "quarterly.pdf" → "quar….pdf". */
function cutLeaf(s: string, n: number): string {
  if (s.length <= n) return s;
  const ext = extOf(s);
  if (!ext) return cutEnd(s, n);
  const stem = s.slice(0, -ext.length);
  return `${stem.slice(0, Math.max(1, n - ext.length))}${ELLIPSIS}${ext}`;
}

interface Parts {
  root: string;
  middle: string[];
  leaf: string | null;
  qualifier: string | null;
}

export function parsePathName(text: string, separator = '/', qualifierSeparator = ' : '): Parts | null {
  const q = text.lastIndexOf(qualifierSeparator);
  const path = q >= 0 ? text.slice(0, q) : text;
  const qualifier = q >= 0 ? text.slice(q + qualifierSeparator.length) : null;
  const segments = path.split(separator).filter((x) => x !== '');
  if (segments.length < 2 && qualifier === null) return null;
  if (segments.length < 2) return { root: segments[0] ?? path, middle: [], leaf: null, qualifier };
  return { root: segments[0], middle: segments.slice(1, -1), leaf: segments[segments.length - 1], qualifier };
}

function compose(p: Parts, sep: string, qSep: string, keepMiddle: number, root: number, leaf: number, qual: number): string {
  const hidden = p.middle.length - keepMiddle;
  const segs = [cutEnd(p.root, root), ...(hidden > 0 ? [ELLIPSIS] : []), ...p.middle.slice(hidden)];
  if (p.leaf !== null) segs.push(cutLeaf(p.leaf, leaf));
  const path = segs.join(sep);
  return p.qualifier === null ? path : `${path}${qSep}${cutEnd(p.qualifier, qual)}`;
}

/** The longest staged form of `text` whose `measure`d width fits `width`. Exported for tests. */
export function fitPathName(
  text: string,
  width: number,
  measure: (s: string) => number,
  separator = '/',
  qualifierSeparator = ' : ',
): string {
  const p = parsePathName(text, separator, qualifierSeparator);
  if (!p || measure(text) <= width) return text;
  const fits = (s: string) => measure(s) <= width;
  const R = p.root.length;
  const L = p.leaf?.length ?? 0;
  const Q = p.qualifier?.length ?? 0;

  // 1. Collapse middle segments, from the root side.
  for (let k = p.middle.length - 1; k >= 0; k--) {
    const s = compose(p, separator, qualifierSeparator, k, R, L, Q);
    if (fits(s)) return s;
  }
  // 2. Shorten the root to its minimum. 3. Then the longer of the leaf and the qualifier, a
  // character at a time, so the two shrink toward each other.
  let leaf = L;
  let root = R;
  let qual = Q;
  const leafMin = Math.min(L, MIN_CHARS + extOf(p.leaf ?? '').length);
  const qualMin = Math.min(Q, MIN_CHARS);
  const at = () => compose(p, separator, qualifierSeparator, 0, root, leaf, qual);
  for (; root > MIN_CHARS; root--) if (fits(at())) return at();
  while (leaf > leafMin || qual > qualMin) {
    if (fits(at())) return at();
    const leafRoom = leaf - leafMin;
    const qualRoom = qual - qualMin;
    if (leafRoom > 0 && (leaf >= qual || qualRoom <= 0)) leaf--;
    else qual--;
  }
  // Narrower than every minimum: the smallest staged form, which CSS then clips.
  return at();
}

export function PathName({ text, className = '', separator = '/', qualifierSeparator = ' : ' }: PathNameProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  // A hidden copy in the same box inherits every text style (weight, letter-spacing, features),
  // so what it measures is what renders.
  const probe = React.useRef<HTMLSpanElement>(null);
  const [shown, setShown] = React.useState(text);

  React.useLayoutEffect(() => {
    const el = ref.current;
    const pr = probe.current;
    if (!el || !pr) return;
    const measure = (s: string) => {
      pr.textContent = s;
      return pr.getBoundingClientRect().width;
    };
    const fit = () => {
      const width = el.clientWidth;
      if (!width) return;
      setShown(fitPathName(text, width, measure, separator, qualifierSeparator));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, separator, qualifierSeparator]);

  return (
    <span ref={ref} title={text} className={`relative block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap ${className}`}>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{text}</span>
      <span ref={probe} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 w-max whitespace-nowrap" />
    </span>
  );
}

export default PathName;
