'use client';

import * as React from 'react';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Avatar, Button, StatusChip, Tooltip } from '@ds/components';

export function RequestWizardChrome({
  reference,
  chips,
  step,
  stepCount,
  requestedForName,
  primaryLabel,
  primaryDisabled,
  primaryDisabledReason,
  primaryLoading,
  onBack,
  onEditRequestedFor,
  onPrimary,
  dock,
  children,
}: {
  reference: string;
  /** Status and type, as on the submitted request's header. */
  chips?: React.ReactNode;
  step?: number;
  stepCount?: number;
  requestedForName?: string;
  primaryLabel?: string;
  primaryDisabled?: boolean;
  primaryDisabledReason?: string;
  primaryLoading?: boolean;
  /** Leave out to hide Back, as on the preview, where each section has its own Edit. */
  onBack?: () => void;
  /** Shows an Edit button beside the person, back to the step that chose them. */
  onEditRequestedFor?: () => void;
  onPrimary?: () => void;
  /** Full-height right rail — justification, and anything else that must not scroll with the step. */
  dock?: React.ReactNode;
  children: React.ReactNode;
}) {
  const cta =
    primaryLabel && onPrimary ? (
      <Button
        variant="primary"
        endIcon={<ArrowForwardOutlined />}
        disabled={primaryDisabled}
        loading={primaryLoading}
        onClick={onPrimary}
      >
        {primaryLabel}
      </Button>
    ) : null;

  return (
    <div
      className={
        dock
          ? // `main` is already `py-6`. 100% is its content box — the area
            // *inside* that padding. Pull the chrome into both paddings with
            // matching negative margins and grow by 2× space-6 so the rail
            // meets the viewport. Putting `-mt-6` only on the header (the old
            // shape) left the top padding in the scroll height, so `main`
            // scrolled by exactly 24px. The sides bleed the same way (-mx-8): this box clips
            // its overflow, so children pulling past it with their own -mx-8 were cut off at
            // the padding — the rail lost its right edge and a white strip showed instead.
            'flex h-[calc(100%+2*var(--ds-space-6))] min-h-0 ds-bleed-x -mt-6 -mb-6 flex-col overflow-hidden'
          : // Same vertical bleed, so the band meets the topbar; the sides bleed on the band itself.
            'flex h-[calc(100%+2*var(--ds-space-6))] min-h-0 -mt-6 -mb-6 flex-col'
      }
    >
      {/* Docked identity band: bleeds to the topbar the way DetailShell does,
          then a hairline so the steps below read as the page, not more chrome. */}
      <div className={`${dock ? '' : 'ds-bleed-x '}flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-canvas ds-gutter-x py-3`}>
        {/* The submitted request's header (DetailShell), so a draft and the record it becomes
            read as one thing: letter avatar, reference, status and type, then where it stands. */}
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <Tooltip title="Back">
              <Button variant="tertiary" iconOnly aria-label="Back" onClick={onBack}>
                <ArrowBackOutlined sx={{ fontSize: 20 }} />
              </Button>
            </Tooltip>
          )}
          <Avatar name={reference} kind="entity" size="sm" />
          {/* One line, the step as a chip, so the band stays short and the step below gets the room. */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="truncate text-h3 text-text-primary">{reference}</h1>
            {chips}
            {step != null && stepCount != null ? (
              <StatusChip intent="info" dot={false} label={`Step ${step} of ${stepCount}`} />
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {requestedForName && (
            <div className="flex items-center gap-2">
              <span className="text-body-sm text-text-secondary">Requesting For:</span>
              {/* A pill around the person: 4px inset round the round mark, 10px after the name. */}
              {onEditRequestedFor ? (
                // The pill itself opens the step that chose the person; it grows a pencil on hover or focus.
                <Tooltip title="Edit Requesting For">
                  <button
                    type="button"
                    aria-label={`Edit Requesting For: ${requestedForName}`}
                    onClick={onEditRequestedFor}
                    className="group inline-flex items-center gap-2 rounded-pill border border-border bg-surface py-1 pl-1 pr-2.5 transition-colors hover:border-border-strong hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <Avatar name={requestedForName} size="xs" kind="person" />
                    <span className="text-body-sm text-text-primary">{requestedForName}</span>
                    {/* Closed at rest (the gap cancelled too), the pencil opens on hover or focus, so the pill grows. */}
                    <span className="-ml-2 inline-flex w-0 overflow-hidden opacity-0 transition-all group-hover:ml-0 group-hover:w-4 group-hover:opacity-100 group-focus-visible:ml-0 group-focus-visible:w-4 group-focus-visible:opacity-100">
                      <EditOutlined aria-hidden className="text-text-secondary" sx={{ fontSize: 16 }} />
                    </span>
                  </button>
                </Tooltip>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface py-1 pl-1 pr-2.5">
                  <Avatar name={requestedForName} size="xs" kind="person" />
                  <span className="text-body-sm text-text-primary">{requestedForName}</span>
                </span>
              )}
            </div>
          )}
          {cta && primaryDisabled && primaryDisabledReason ? (
            <Tooltip title={primaryDisabledReason}>{cta}</Tooltip>
          ) : (
            cta
          )}
        </div>
      </div>
      {dock ? (
        <div className="flex min-h-0 flex-1">
          <div className="ds-scroll ds-gutter-x min-h-0 flex-1 overflow-y-auto pt-6">{children}</div>
          {dock}
        </div>
      ) : (
        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto py-6">{children}</div>
      )}
    </div>
  );
}
