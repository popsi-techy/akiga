'use client';

import * as React from 'react';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { Button, type ButtonSize } from '../Button/Button';

export interface FilterButtonProps {
  onClick: () => void;
  /** Active filter count — shown as a brand pill inside the button when > 0. */
  count?: number;
  /** @default 'Filter' */
  label?: string;
  /** @default 'sm' */
  size?: ButtonSize;
  disabled?: boolean;
  /** Leading icon override. @default a tune (sliders) glyph. */
  icon?: React.ReactNode;
}

/**
 * FilterButton — the trigger for a {@link FilterDrawer}.
 *
 * A secondary button whose active-filter count rides in a brand pill on the
 * trailing edge, rather than as "(3)" in the label. The number reads as a badge,
 * the button barely changes width as the count grows, and every filter entry point
 * in the product carries the same mark.
 */
export function FilterButton({
  onClick,
  count = 0,
  label = 'Filter',
  size = 'sm',
  disabled,
  icon,
}: FilterButtonProps) {
  return (
    <Button
      variant="secondary"
      size={size}
      disabled={disabled}
      startIcon={icon ?? <TuneOutlined sx={{ fontSize: 18 }} />}
      onClick={onClick}
    >
      <span className="inline-flex items-center gap-2">
        {label}
        {count > 0 && (
          <span className="inline-flex min-w-[18px] items-center justify-center rounded-pill bg-brand px-1.5 py-0.5 text-caption-strong leading-none text-brand-on tabular-nums">
            {count}
          </span>
        )}
      </span>
    </Button>
  );
}

export default FilterButton;
