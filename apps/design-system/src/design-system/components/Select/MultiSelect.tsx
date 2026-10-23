'use client';

import * as React from 'react';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import { controlHeight, spacing, typography } from '../../tokens/tokens';
import { Checkbox } from '../Checkbox/Checkbox';
import type { SelectOption } from './Select';

/**
 * MultiSelect — Select's many-choice sibling: same box, same label above, same menu, but
 * each option carries a checkbox and the menu stays open while you pick.
 *
 * Nothing chosen means no restriction, so the empty field reads as `emptyLabel` ("All
 * types") rather than a blank box or a placeholder that looks like a hint. Chosen values
 * sit in the box as flat grey tags (no outline, 4px corner) — the first `maxChips`
 * named and the rest as `+n`, so the field never grows taller; the menu shows them all.
 *
 * `pageSize` loads a long list lazily: the menu opens with that many options and adds the
 * next batch as you scroll near its end. Chosen options always render, loaded or not, so a
 * pick is never hidden behind an unloaded page.
 */
export interface MultiSelectProps {
  label?: string;
  options: SelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  /** What the field reads as with nothing chosen — "All types", "Any application". */
  emptyLabel: string;
  helperText?: React.ReactNode;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  id?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
  /** Chips named in the field before the rest collapse into `+n`. @default 2 */
  maxChips?: number;
  /** Load the menu this many options at a time, the next batch on scroll. Omit to show all. */
  pageSize?: number;
}

/**
 * A value inside a field: a flat grey tag on radius.xs — no outline, no pill. Inside an
 * outlined box a second outline reads as a nested control; the fill alone separates it.
 */
const CHIP =
  // 22px tall with 8px each side; -my-px keeps the field at the control height. The fill
  // sits between border.faint and border.subtle — visible on white, quieter than a hairline.
  'inline-flex min-w-0 max-w-[160px] items-center rounded-xs px-2 py-[3px] -my-px text-caption-medium text-text-primary bg-[color-mix(in_srgb,var(--ds-color-border-subtle)_65%,var(--ds-color-surface-default))]';

export function MultiSelect({
  label,
  options,
  value,
  onChange,
  emptyLabel,
  helperText,
  disabled,
  size = 'sm',
  id,
  ariaLabel,
  maxChips = 2,
  pageSize,
}: MultiSelectProps) {
  const [loaded, setLoaded] = React.useState(pageSize ?? options.length);
  const shown = pageSize
    ? options.filter((o, i) => i < loaded || value.includes(o.value))
    : options;
  const more = pageSize ? Math.max(0, options.length - loaded) : 0;
  // Near the end of the scroll, load the next batch.
  const onMenuScroll = (e: React.UIEvent<HTMLElement>) => {
    if (!pageSize || more === 0) return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setLoaded((n) => n + pageSize);
  };
  const reactId = React.useId();
  const fieldId = id ?? reactId;
  const labelId = `${fieldId}-label`;
  const pad = size === 'xs' ? '6px' : size === 'sm' ? '8px' : '10px';

  return (
    <div className="w-full">
      {label && (
        <label id={labelId} htmlFor={fieldId} className="mb-1.5 flex items-center gap-1.5 text-body-sm-strong text-text-primary">
          {label}
        </label>
      )}
      <TextField
        id={fieldId}
        select
        variant="outlined"
        size={size === 'md' ? 'medium' : 'small'}
        disabled={disabled}
        helperText={helperText}
        fullWidth
        value={value}
        onChange={(e) => {
          const v = e.target.value as unknown as string[] | string;
          onChange(typeof v === 'string' ? v.split(',') : v);
        }}
        SelectProps={{
          multiple: true,
          displayEmpty: true,
          labelId: label ? labelId : undefined,
          SelectDisplayProps: ariaLabel ? { 'aria-label': ariaLabel } : undefined,
          renderValue: (selected) => {
            const picked = selected as unknown as string[];
            if (picked.length === 0) return emptyLabel;
            const chosen = options.filter((o) => picked.includes(o.value));
            const rest = chosen.length - maxChips;
            return (
              <span className="flex min-w-0 items-center gap-2">
                {chosen.slice(0, maxChips).map((o) => (
                  <span key={o.value} className={CHIP} title={o.label}>
                    <span className="truncate">{o.label}</span>
                  </span>
                ))}
                {rest > 0 && (
                  <span className="shrink-0 text-caption-medium text-text-secondary" title={chosen.slice(maxChips).map((o) => o.label).join(', ')}>
                    +{rest}
                  </span>
                )}
              </span>
            );
          },
          MenuProps: {
            // Each open starts from the first batch again.
            TransitionProps: { onExited: () => pageSize && setLoaded(pageSize) },
            PaperProps: {
              className: 'ds-scroll',
              onScroll: onMenuScroll,
              sx: {
                maxHeight: `calc(8 * ${controlHeight.sm} + ${spacing[2]})`,
                '& .MuiMenuItem-root': { fontSize: typography.body.fontSize, gap: '10px' },
                // The checkbox already says it is chosen; the row tint would say it twice.
                '& .MuiMenuItem-root.Mui-selected': { backgroundColor: 'transparent' },
                '& .MuiMenuItem-root.Mui-selected:hover': { backgroundColor: 'var(--ds-color-surface-hover)' },
              },
            },
          },
        }}
        sx={{
          '& .MuiInputBase-root': {
            borderRadius: 'var(--ds-radius-md)',
            fontSize: typography.body.fontSize,
            backgroundColor: 'var(--ds-color-surface-default)',
          },
          '& .MuiSelect-select': { paddingTop: pad, paddingBottom: pad },
          '& .MuiFormHelperText-root': { marginLeft: 0, marginTop: '6px', fontSize: typography.caption.fontSize },
        }}
      >
        {shown.map((o) => (
          <MenuItem key={o.value} value={o.value} disabled={o.disabled}>
            <Checkbox checked={value.includes(o.value)} presentational />
            {o.icon ? <span className="grid h-5 w-5 shrink-0 place-items-center">{o.icon}</span> : null}
            <span className="min-w-0 truncate">{o.label}</span>
          </MenuItem>
        ))}
        {more > 0 && (
          // Not an option: a quiet, unselectable line that says more load as you scroll.
          <MenuItem disabled value="__more__" sx={{ fontSize: typography.caption.fontSize }}>
            Scroll for {Math.min(more, pageSize ?? more)} more…
          </MenuItem>
        )}
      </TextField>
    </div>
  );
}

export default MultiSelect;
