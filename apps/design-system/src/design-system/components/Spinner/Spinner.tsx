'use client';

import * as React from 'react';
import CircularProgress from '@mui/material/CircularProgress';

/**
 * Spinner — something is running and its end is not known yet.
 *
 * `lg` stands alone in the middle of an area that is still being prepared, over one line that says
 * what is happening. `sm` sits beside text. A button that starts work takes `loading` on Button
 * instead; content whose shape is known loads as a Skeleton; work with steps or a percentage is
 * JobProgress.
 */
export interface SpinnerProps {
  /** `sm` 16px beside text · `lg` 32px on its own. @default 'sm' */
  size?: 'sm' | 'lg';
  /** `inherit` takes the text color around it. @default 'brand' */
  tone?: 'brand' | 'inherit';
  /** Accessible name. Omit it when visible text beside the spinner already says what is running. */
  label?: string;
}

const SIZE = { sm: { px: 16, thickness: 5 }, lg: { px: 32, thickness: 4 } } as const;

export function Spinner({ size = 'sm', tone = 'brand', label }: SpinnerProps) {
  const s = SIZE[size];
  return (
    <CircularProgress
      size={s.px}
      thickness={s.thickness}
      color="inherit"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      sx={{ flexShrink: 0, ...(tone === 'brand' ? { color: 'var(--ds-color-brand-primary)' } : {}) }}
    />
  );
}

export default Spinner;
