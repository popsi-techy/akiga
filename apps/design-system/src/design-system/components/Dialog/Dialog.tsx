'use client';

import * as React from 'react';
import MuiDialog from '@mui/material/Dialog';
import { Button } from '../Button/Button';
import { Input } from '../Input/Input';

/**
 * Dialog — a focused modal for confirmations and short decisions. Extends MUI
 * Dialog (overlay, focus trap, Esc). Follows the product's copy rules: the title
 * states the action/question, the body states the consequence, and buttons are
 * verbs. Use tone="danger" for destructive confirmations.
 */
export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  /** 'danger' renders a red confirm for destructive actions. @default 'default' */
  tone?: 'default' | 'danger';
  loading?: boolean;
  hideCancel?: boolean;
  /** Optional leading icon (e.g. a warning) shown above the title. */
  icon?: React.ReactNode;
  /**
   * Type-to-confirm: the confirm button stays disabled until this exact text is typed.
   * For destructive actions on something with real data behind it — deleting a live
   * application, not a draft. Pass the entity's name.
   */
  confirmPhrase?: string;
  /**
   * A second way forward, beside the confirm: for a choice between two outcomes (e.g. Apply and
   * Save, or Save Without Them). Cancel, Esc and the backdrop still only close, so dismissing
   * never picks either outcome.
   */
  secondaryAction?: { label: string; onClick: () => void };
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  tone = 'default',
  loading = false,
  hideCancel = false,
  icon,
  confirmPhrase,
  secondaryAction,
}: DialogProps) {
  const titleId = React.useId();
  const bodyId = React.useId();
  const [typed, setTyped] = React.useState('');
  // Start empty every time it opens.
  React.useEffect(() => {
    if (open) setTyped('');
  }, [open]);
  const phraseMatches = !confirmPhrase || typed.trim() === confirmPhrase;
  return (
    <MuiDialog
      open={open}
      onClose={onClose}
      aria-labelledby={titleId}
      aria-describedby={children ? bodyId : undefined}
      // Three buttons need more room than two: buttons never shrink, so the dialog widens instead.
      PaperProps={{ sx: { borderRadius: 'var(--ds-radius-xl)', width: secondaryAction ? 560 : 440, maxWidth: '92vw' } }}
    >
      <div className="p-6">
        {icon && <div className="mb-3">{icon}</div>}
        <h2 id={titleId} className="text-h4 leading-6 text-text-primary">
          {title}
        </h2>
        {children && (
          <div id={bodyId} className="mt-2 text-body leading-6 text-text-secondary">
            {children}
          </div>
        )}
        {confirmPhrase && (
          <div className="mt-4">
            <Input
              label={`Type ${confirmPhrase} to confirm`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={confirmPhrase}
              autoComplete="off"
              size="sm"
            />
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          {!hideCancel && (
            <Button variant="secondary" onClick={onClose}>
              {cancelLabel}
            </Button>
          )}
          {secondaryAction && (
            <Button variant="secondary" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} disabled={!phraseMatches}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </MuiDialog>
  );
}

export default Dialog;
