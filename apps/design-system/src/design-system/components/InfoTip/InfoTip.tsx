'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Tooltip, type TooltipProps } from '../Tooltip/Tooltip';

/**
 * InfoTip — the grey ⓘ that explains on hover (ADR-0048). Pass a string for a short label
 * tooltip, or a `HoverCard` (or any node) for a details card.
 *
 * A `span` with `tabIndex`, not a button: it often sits inside clickable rows and panels, and a
 * button inside a button is invalid. Focus opens it too, since Tooltip responds to focus.
 *
 * A ⓘ that *opens* something on click is not an InfoTip: it is link blue (ADR-0048).
 */
export interface InfoTipProps {
  /** The tooltip: a string shows as a label tooltip, a node (e.g. `HoverCard`) as a card. */
  content: React.ReactNode;
  /** Accessible name, e.g. "Details for Emily Davis". Required unless `insideControl`. */
  label?: string;
  /**
   * The icon sits inside another control (a `SelectableList` row is a `<button>`). The trigger
   * then drops out of the tab order and swallows the click, so it does not toggle the row.
   * @default false
   */
  insideControl?: boolean;
  /** Icon size: 14px beside body-sm text, 15px beside body text. @default 14 */
  size?: 14 | 15;
  placement?: TooltipProps['placement'];
  className?: string;
}

export function InfoTip({ content, label, insideControl = false, size = 14, placement = 'top', className = '' }: InfoTipProps) {
  const card = typeof content !== 'string';
  return (
    <Tooltip variant={card ? 'card' : 'label'} placement={placement} title={content}>
      <span
        tabIndex={insideControl ? undefined : 0}
        aria-label={insideControl ? undefined : label}
        onClick={(e) => e.stopPropagation()}
        className={`inline-grid shrink-0 cursor-help place-items-center rounded-full align-middle text-icon-subtle transition-colors hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle ${className}`}
      >
        <InfoOutlined sx={{ fontSize: size }} />
      </span>
    </Tooltip>
  );
}

export default InfoTip;
