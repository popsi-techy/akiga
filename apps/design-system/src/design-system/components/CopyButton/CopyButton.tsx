'use client';

import * as React from 'react';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DoneOutlined from '@mui/icons-material/DoneOutlined';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * Copy to clipboard — the one behaviour every copy control in the product shares.
 *
 * The control shows a copy icon; a click copies, the icon turns into a green check and the
 * tooltip says "Copied" for 1.5s, then it settles back. No toast: the confirmation sits
 * where the click was. Where the icon is revealed on hover (fields, inline values), it also
 * shows on keyboard focus, so it is never mouse-only.
 */
export function useCopyToClipboard(resetMs = 1500) {
  const [copied, setCopied] = React.useState(false);
  // A blocked clipboard (permissions, insecure origin) says so in the tooltip, not silently.
  const [failed, setFailed] = React.useState(false);
  const timer = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = React.useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setFailed(false);
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), resetMs);
        return true;
      } catch {
        setFailed(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setFailed(false), resetMs * 2);
        return false;
      }
    },
    [resetMs],
  );
  return { copied, failed, copy };
}

export interface CopyButtonProps {
  /** The exact text that lands on the clipboard. */
  value: string;
  /** What is being copied, for the accessible name — "endpoint", "redirect URL". */
  label: string;
  /**
   * `always` — visible at rest. `hover` — hidden until the nearest `.group` ancestor is
   * hovered or holds keyboard focus (fields and inline values). @default 'always'
   */
  reveal?: 'always' | 'hover';
  disabled?: boolean;
}

const BUTTON =
  'grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon transition-[colors,opacity] hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:opacity-40';
const HOVER_REVEAL = 'opacity-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 focus-visible:opacity-100';

/** The icon button: copy icon at rest, green check once copied. */
export function CopyButton({ value, label, reveal = 'always', disabled }: CopyButtonProps) {
  const { copied, failed, copy } = useCopyToClipboard();
  return (
    <Tooltip title={copied ? 'Copied' : failed ? 'Could not copy — copy it manually' : 'Copy'}>
      <button
        type="button"
        className={`${BUTTON} ${reveal === 'hover' && !copied ? HOVER_REVEAL : ''}`}
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        disabled={disabled || !value}
        onClick={() => void copy(value)}
      >
        {copied ? (
          <DoneOutlined sx={{ fontSize: 16 }} className="text-success" />
        ) : (
          <ContentCopyOutlined sx={{ fontSize: 16 }} />
        )}
      </button>
    </Tooltip>
  );
}

export interface CopyValueProps {
  /** The text shown and copied. */
  value: string;
  /** What it is, for the accessible name — "ID". @default 'value' */
  label?: string;
  /** Type style for the value — defaults to body-sm primary. */
  textClassName?: string;
}

/**
 * An inline value with copy — an ID in a header or an info row. The whole value is the
 * button; the icon appears on hover or keyboard focus, and turns into a check once copied.
 */
export function CopyValue({ value, label = 'value', textClassName = 'text-body-sm text-text-primary' }: CopyValueProps) {
  const { copied, failed, copy } = useCopyToClipboard();
  return (
    <Tooltip title={copied ? 'Copied' : failed ? 'Could not copy — copy it manually' : 'Copy'}>
      <button
        type="button"
        onClick={() => void copy(value)}
        aria-label={copied ? `${label} copied` : `Copy ${label} ${value}`}
        className="group inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-sm p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <span className={`min-w-0 truncate tabular-nums ${textClassName}`} title={value}>
          {value}
        </span>
        {copied ? (
          <DoneOutlined sx={{ fontSize: 15 }} className="shrink-0 text-success" aria-hidden />
        ) : (
          <ContentCopyOutlined
            sx={{ fontSize: 15 }}
            className="shrink-0 text-icon-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            aria-hidden
          />
        )}
      </button>
    </Tooltip>
  );
}

export default CopyButton;
