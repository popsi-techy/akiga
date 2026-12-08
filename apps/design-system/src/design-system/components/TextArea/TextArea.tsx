'use client';

import * as React from 'react';
import { Input, type InputProps } from '../Input/Input';

/**
 * TextArea — a multi-line Input of fixed height that says when it holds more than it shows.
 *
 * The box is `rows` lines tall and never grows, so a form keeps its layout however much is
 * typed. Text past the last line scrolls inside it, and two cues say so:
 *
 * - **A fade** on the edge with more beyond it: the last visible line softens into the box
 *   while there is text below, the first line while there is text above. It goes away at
 *   the end, so a reader who sees a crisp last line knows they have read it all.
 * - **A slim scrollbar on hover and focus** (`.ds-textarea` in globals.css). At rest the fade
 *   alone says "more", so the bar would only repeat it; once the pointer or caret is in the
 *   box, the bar appears to say how much more and to be dragged. No arrow buttons. The fade
 *   stops short of the bar's 8px strip, so the bar is never faded with the text.
 *
 * Everything else — label, hint, helper text, error, focus ring, sizes — is Input's, so a
 * TextArea and the Input above it in a form read as one family.
 *
 * Why not Input `multiline`: with `minRows` it grows to fit, which moves everything below it;
 * with `rows` it is fixed but gives no sign that text is hidden.
 */
export interface TextAreaProps
  extends Omit<InputProps, 'multiline' | 'rows' | 'minRows' | 'maxRows' | 'copyable' | 'withCopy' | 'secret' | 'startAdornment' | 'endAdornment'> {
  /** Visible lines; the box never grows past them. @default 3 */
  rows?: number;
  /**
   * The most characters the field takes. Typing and pasting stop there, and a "n / max"
   * count sits at the right of the helper line so the limit is seen before it is hit,
   * not discovered by a paste that comes up short.
   */
  maxLength?: number;
}

/** How far the fade reaches into the box: about one line. */
const FADE = '1.25rem';
/** The scrollbar strip (`.ds-textarea::-webkit-scrollbar` width), kept out of the fade. */
const BAR = '8px';

export function TextArea({ rows = 3, maxLength, inputProps, value, ...rest }: TextAreaProps) {
  const ref = React.useRef<HTMLTextAreaElement | null>(null);
  const [edges, setEdges] = React.useState({ above: false, below: false });

  const measure = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const above = el.scrollTop > 1;
    const below = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setEdges((prev) => (prev.above === above && prev.below === below ? prev : { above, below }));
  }, []);

  // Re-measure when the text changes (typing, a pasted or restored value) and on resize.
  React.useLayoutEffect(measure, [measure, value]);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const fade = `linear-gradient(to bottom, ${edges.above ? 'transparent' : 'black'} 0, black ${edges.above ? FADE : '0'}, black calc(100% - ${edges.below ? FADE : '0px'}), ${edges.below ? 'transparent' : 'black'} 100%)`;
  // Two layers: the fade over the text, and a solid strip over the scrollbar so it never fades.
  const maskStyle: React.CSSProperties =
    edges.above || edges.below
      ? {
          maskImage: `${fade}, linear-gradient(black, black)`,
          WebkitMaskImage: `${fade}, linear-gradient(black, black)`,
          maskSize: `calc(100% - ${BAR}) 100%, ${BAR} 100%`,
          WebkitMaskSize: `calc(100% - ${BAR}) 100%, ${BAR} 100%`,
          maskPosition: 'left top, right top',
          WebkitMaskPosition: 'left top, right top',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
        }
      : {};

  return (
    <Input
      {...rest}
      value={value}
      multiline
      rows={rows}
      helperEnd={
        maxLength != null
          ? `${(typeof value === 'string' ? value.length : 0).toLocaleString('en-US')} / ${maxLength.toLocaleString('en-US')}`
          : undefined
      }
      inputRef={(el: HTMLTextAreaElement | null) => {
        ref.current = el;
      }}
      inputProps={{
        ...inputProps,
        ...(maxLength != null ? { maxLength } : null),
        onScroll: measure,
        className: ['ds-textarea', inputProps?.className].filter(Boolean).join(' '),
        style: { ...(inputProps?.style ?? {}), ...maskStyle },
      }}
    />
  );
}

export default TextArea;
