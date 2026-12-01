'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * ViewDetailsButton — the ⓘ that opens a row's details (a drawer or side panel), on its own or as
 * the first of a row's actions.
 *
 * Why it exists: the same icon button had been hand-built seven times in three looks (a tertiary
 * Button, a plain icon with a brand hover, a plain icon with a darker hover), so one table's ⓘ
 * hovered differently from the next. This is the one look, the one `RowActions` uses: `icon.subtle`
 * at rest, a hover wash and brand ink, a focus ring.
 *
 * The ⓘ means "view details" product-wide; the eye is only for show/hide of secrets and file
 * previews. The click never reaches the row behind it.
 */
export interface ViewDetailsButtonProps {
  onClick: () => void;
  /** Names the row for assistive tech, e.g. `View details for AdministratorAccess`. */
  label: string;
  /** @default 'View Details' */
  tooltip?: string;
}

export function ViewDetailsButton({ onClick, label, tooltip = 'View Details' }: ViewDetailsButtonProps) {
  return (
    <Tooltip title={tooltip}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        aria-label={label}
        className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-surface-hover hover:text-text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
      >
        <InfoOutlined sx={{ fontSize: 18 }} />
      </button>
    </Tooltip>
  );
}

export default ViewDetailsButton;
