'use client';

import * as React from 'react';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import Assignment from '@mui/icons-material/Assignment';
import { Avatar, Button, StatusChip, Tooltip } from '@ds/components';

export function RequestWizardChrome({
  reference,
  step,
  stepCount,
  requestedForName,
  primaryLabel,
  primaryDisabled,
  primaryDisabledReason,
  primaryLoading,
  onBack,
  onPrimary,
  dock,
  children,
}: {
  reference: string;
  step?: number;
  stepCount?: number;
  requestedForName?: string;
  primaryLabel?: string;
  primaryDisabled?: boolean;
  primaryDisabledReason?: string;
  primaryLoading?: boolean;
  onBack: () => void;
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
        <div className="flex min-w-0 items-center gap-3">
          <Tooltip title="Back">
            <Button variant="tertiary" iconOnly aria-label="Back" onClick={onBack}>
              <ArrowBackOutlined sx={{ fontSize: 20 }} />
            </Button>
          </Tooltip>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-brand-subtle text-icon-brand">
            <Assignment sx={{ fontSize: 18 }} />
          </span>
          <h1 className="truncate text-h3 text-text-primary">Request “{reference}”</h1>
          {step != null && stepCount != null && (
            <StatusChip dot={false} intent="info" label={`Step ${step}/${stepCount}`} />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {requestedForName && (
            <div className="flex items-center gap-2">
              <span className="text-body-sm text-text-secondary">Requesting For:</span>
              {/* Asymmetric padding, because the contents are. A round 24px mark carries
                  its own optical inset, so an equal `px-2` left and right left a visible
                  gap before the avatar and none after the name — the pill read as sitting
                  off its contents rather than around them. 4px of inset all round the mark
                  against 10px after the text keeps the 1:2.5 ratio an avatar pill wants,
                  and 4px is the grid step rather than a hairline. */}
              <span className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface py-1 pl-1 pr-2.5">
                <Avatar name={requestedForName} size="xs" kind="person" />
                <span className="text-body-sm text-text-primary">{requestedForName}</span>
              </span>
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
