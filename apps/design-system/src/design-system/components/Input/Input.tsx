'use client';

import * as React from 'react';
import { typography } from '../../tokens/tokens';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import { Tooltip } from '../Tooltip/Tooltip';
import { useToast } from '../Toast/ToastProvider';

/**
 * Input — text field extended from MUI, themed by tokens.
 * The label sits ABOVE the box (a standalone <label> with a gap), matching the
 * product — not MUI's floating outlined label. Helper/error text renders below.
 * The label is associated to the field (htmlFor/id) for accessibility. A field with no
 * visible label — a toolbar search, say — names itself with `aria-label`, which is
 * forwarded to the native input rather than left on MUI's wrapper.
 *
 * `copyable` is the read-only variant for a value IGA generates for the reader to
 * paste elsewhere (an endpoint, a token): grey fill, monospace, and a copy button
 * that appears on hover or keyboard focus. `secret` masks it to the last four
 * characters behind a show/hide toggle, which stays visible because it shows state.
 */
export interface InputProps
  extends Omit<TextFieldProps, 'variant' | 'size' | 'error' | 'color' | 'label'> {
  label?: string;
  /**
   * Explanation shown in a tooltip on an info icon beside the label. For the
   * sentence a user only needs once — `helperText` is for what they need every
   * time, and putting it there would leave a permanent paragraph under a field
   * whose meaning is obvious after the first read.
   */
  hint?: React.ReactNode;
  helperText?: React.ReactNode;
  /** Error message; presence sets the error state. */
  error?: string;
  size?: 'xs' | 'sm' | 'md';
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
  /** Read-only value to copy out: grey, monospace, copy button on hover/focus. */
  copyable?: boolean;
  /** With `copyable`: masked to the last 4 characters behind a show/hide toggle. */
  secret?: boolean;
  /** Small action on the label line, right-aligned — e.g. Regenerate on a token. */
  labelAction?: React.ReactNode;
}

const ICON_BUTTON =
  'grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:opacity-40';

/** Vertical padding that lands each size on its `controlHeight`, at 14px/20px text. */
const PAD_Y: Record<'xs' | 'sm' | 'md', string> = { xs: '6px', sm: '8px', md: '10px' };

export function Input({
  label,
  hint,
  helperText,
  error,
  required,
  size = 'sm',
  startAdornment,
  endAdornment,
  fullWidth = true,
  id,
  InputProps,
  inputProps,
  'aria-label': ariaLabel,
  copyable = false,
  secret = false,
  labelAction,
  ...rest
}: InputProps) {
  const reactId = React.useId();
  const fieldId = id ?? reactId;
  const toast = useToast();
  const [revealed, setRevealed] = React.useState(false);

  // Copyable: the real value is copied; a secret shows only its last four until revealed.
  const raw = typeof rest.value === 'string' ? rest.value : '';
  const masked = copyable && secret && !revealed;
  const copyName = (label ?? ariaLabel ?? 'Value').toString();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      toast.success(`${copyName} copied.`);
    } catch {
      toast.error(`Could not copy ${copyName.toLowerCase()}.`);
    }
  };
  const copyControls = copyable ? (
    <span className="flex items-center gap-0.5">
      {secret ? (
        <Tooltip title={revealed ? 'Hide' : 'Show'}>
          <button
            type="button"
            className={ICON_BUTTON}
            aria-label={`${revealed ? 'Hide' : 'Show'} ${copyName.toLowerCase()}`}
            aria-pressed={revealed}
            onClick={() => setRevealed((r) => !r)}
          >
            {revealed ? <VisibilityOffOutlined sx={{ fontSize: 16 }} /> : <VisibilityOutlined sx={{ fontSize: 16 }} />}
          </button>
        </Tooltip>
      ) : null}
      <Tooltip title="Copy">
        <button
          type="button"
          className={`${ICON_BUTTON} opacity-0 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100`}
          aria-label={`Copy ${copyName.toLowerCase()}`}
          disabled={!raw}
          onClick={() => void copy()}
        >
          <ContentCopyOutlined sx={{ fontSize: 16 }} />
        </button>
      </Tooltip>
    </span>
  ) : null;

  const labelEl = label ? (
        <label
          htmlFor={fieldId}
          className="mb-1.5 flex items-center gap-1.5 text-body-sm-strong text-text-primary"
        >
          <span>
            {label}
            {required && (
              <span aria-hidden className="text-danger">
                {' '}
                *
              </span>
            )}
          </span>
          {hint && (
            <Tooltip title={hint}>
              {/* Focusable so the explanation is reachable without a pointer. */}
              <span
                tabIndex={0}
                aria-label={typeof hint === 'string' ? hint : undefined}
                className="inline-flex shrink-0 text-icon-subtle"
              >
                <InfoOutlined sx={{ fontSize: 15 }} />
              </span>
            </Tooltip>
          )}
        </label>
  ) : null;

  return (
    <div className={`${fullWidth ? 'w-full' : 'inline-block'} ${copyable ? 'group' : ''}`}>
      {labelAction ? (
        // The action sits beside the label, not inside it — a button in a <label> would
        // also focus the field on click.
        <div className="mb-1.5 flex min-h-7 items-center justify-between gap-2 [&>label]:mb-0">
          {labelEl}
          {labelAction}
        </div>
      ) : (
        labelEl
      )}
      <TextField
        id={fieldId}
        variant="outlined"
        size={size === 'md' ? 'medium' : 'small'}
        required={required}
        error={Boolean(error)}
        helperText={error || helperText}
        fullWidth={fullWidth}
        /*
          `aria-label` has to be pulled out and put here by hand.

          Everything left in `...rest` spreads onto TextField, which passes unknown props
          to the root FormControl — so `aria-label` landed on a wrapping <div> and the
          input itself had no accessible name at all. Every unlabelled search field in the
          product passed one and none of them had it. `inputProps` (lowercase) is the only
          route to the native <input>.

          Only where there is no visible label: a field that already has one is named by
          it, and a second, different name read out over the top of it is worse than none.
        */
        inputProps={{
          ...(ariaLabel && !label ? { 'aria-label': ariaLabel } : null),
          ...inputProps,
        }}
        InputProps={{
          ...InputProps,
          ...(copyable ? { readOnly: true } : null),
          startAdornment: startAdornment ? (
            <InputAdornment position="start">{startAdornment}</InputAdornment>
          ) : (
            InputProps?.startAdornment
          ),
          endAdornment: copyControls ? (
            <InputAdornment position="end">{copyControls}</InputAdornment>
          ) : endAdornment ? (
            <InputAdornment position="end">{endAdornment}</InputAdornment>
          ) : (
            InputProps?.endAdornment
          ),
        }}
        sx={{
          '& .MuiInputBase-root': { borderRadius: 'var(--ds-radius-md)', fontSize: typography.body.fontSize, backgroundColor: 'var(--ds-color-surface-default)' },
          // Shared control-height scale (xs 32 / sm 36 / md 40) — matches Button &
          // Select so controls always align in a toolbar. Multiline keeps auto height.
          '& .MuiInputBase-input:not(.MuiInputBase-inputMultiline)': {
            paddingTop: PAD_Y[size],
            paddingBottom: PAD_Y[size],
          },
          '& .MuiFormHelperText-root': { marginLeft: 0, marginTop: '6px', fontSize: typography.caption.fontSize },
          ...(copyable
            ? {
                '& .MuiInputBase-root': {
                  borderRadius: 'var(--ds-radius-md)',
                  fontSize: typography.body.fontSize,
                  backgroundColor: 'var(--ds-color-background-subtle)',
                  paddingRight: '4px',
                },
                '& .MuiInputBase-input': { fontFamily: 'var(--ds-font-mono)', textOverflow: 'ellipsis' },
              }
            : null),
        }}
        {...rest}
        {...(copyable ? { title: masked ? undefined : raw } : null)}
        {...(masked ? { value: `${'•'.repeat(20)}${raw.slice(-4)}` } : null)}
      />
    </div>
  );
}

export default Input;
