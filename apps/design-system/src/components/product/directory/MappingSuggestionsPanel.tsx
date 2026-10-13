'use client';

import * as React from 'react';
import AutoAwesome from '@mui/icons-material/AutoAwesome';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import Check from '@mui/icons-material/Check';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import Refresh from '@mui/icons-material/Refresh';
import { AppIcon, Button, CopyButton, EmptyState, Tooltip } from '@ds/components';
import {
  generateMappingSuggestions,
  regenerateMappingSuggestion,
  type MappingSuggestion,
  type SuggestionContext,
} from '@/data/mapping-suggestions';
import { Monogram, useBranding } from '@/components/product/BrandMark';
import type { Branding } from '@/data/branding';

type Phase = 'idle' | 'loading' | 'ready' | 'failed';


/** The AI sparkle as a regular product icon: filled, 18px, in the icon ink. The box only
 *  keeps it aligned with the app logo beside it on a card. */
function SparkTile({ size = 28 }: { size?: number }) {
  return (
    <span aria-hidden className="grid shrink-0 place-items-center text-icon" style={{ width: size, height: size }}>
      <AutoAwesome sx={{ fontSize: 18 }} />
    </span>
  );
}


/**
 * One suggestion as a small flow, in the mapping table's column order: the IGA attribute
 * on top, a quiet connector, the application field that fills it underneath, then Accept and a quiet
 * control to suggest another field.
 */
function SuggestionCard({
  s,
  applicationName,
  branding,
  busy,
  onApply,
  onRegenerate,
}: {
  s: MappingSuggestion;
  branding: Branding;
  applicationName: string;
  busy: boolean;
  onApply: () => void;
  onRegenerate: () => void;
}) {
  return (
    <li
      aria-busy={busy}
      className="group relative overflow-hidden rounded-xl border border-border-subtle bg-surface transition-all duration-200 hover:border-border-strong hover:shadow-sm"
    >
      <div className={`p-4 transition-opacity ${busy ? 'opacity-40' : ''}`}>
        {/* First: the application field, as in the mapping table's first column. */}
        <div className="flex items-center gap-3">
          {/* A 32px outlined tile with the logo at 16px — 8px padding, matching the IGA mark below. */}
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border-subtle bg-surface">
            <AppIcon app={applicationName} size={22} variant="surface" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-caption text-text-tertiary">{applicationName}</p>
            <code className="block truncate font-mono text-body-sm-strong text-text-primary" title={s.path || s.applicationField}>
              {s.applicationField}
            </code>
          </div>
          <span className="opacity-0 transition-opacity group-hover:opacity-100 group-has-[:focus-visible]:opacity-100">
            <CopyButton value={s.applicationField} label={`${applicationName} attribute`} />
          </span>
        </div>

        {/* The connector: a thread from one mark to the other, with the arrow on it. */}
        {/* The thread runs edge to edge between the two tiles — no gap — with the arrow on it. */}
        <div className="ml-[15.5px] flex h-7 items-center">
          {/* -my-0.5: the tiles sit centred against two lines of text, a hair inside their
              rows, so the thread reaches a pixel into each row to meet the tile edges. */}
          <span className="relative -my-0.5 h-[calc(100%+4px)] w-px bg-[var(--ds-color-border-default)]">
            <span className="absolute left-1/2 top-1/2 grid h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-border-subtle bg-surface">
              <ArrowDownward sx={{ fontSize: 12 }} className="text-icon-subtle" aria-hidden />
            </span>
          </span>
        </div>

        {/* Then: the IGA attribute it lands in — marked with the IGA monogram. */}
        <div className="flex items-center gap-3">
          {/* Framed like the app logo above it: the monogram small, on a white outlined tile. */}
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-border-subtle bg-surface [&>span]:!rounded-[4px] [&>span]:!text-[11px] [&>span]:!leading-none">
            {/* 16px in a 32px tile — 8px padding, the same as the app logo above. */}
            <Monogram branding={branding} size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-caption text-text-tertiary">IGA attribute</p>
            <p className="truncate text-body-sm-strong text-text-primary">{s.igaLabel}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 border-t border-border-subtle bg-[color-mix(in_srgb,var(--ds-color-background-subtle)_55%,var(--ds-color-surface-default))] px-3.5 py-2 [&_button]:whitespace-nowrap">
        {/* Secondary: Accept all is the panel's one primary action. */}
        <Button
          size="xs"
          variant="secondary"
          startIcon={<Check sx={{ fontSize: 14 }} />}
          disabled={busy}
          onClick={onApply}
          aria-label={`Accept ${s.applicationField} for ${s.igaLabel}`}
        >
          Accept
        </Button>
        <span className="flex-1" />
        <Tooltip title="Suggest another field">
          <span className="inline-flex">
            <Button
              size="xs"
              variant="tertiary"
              iconOnly
              loading={busy}
              onClick={onRegenerate}
              aria-label={`Suggest another field for ${s.igaLabel}`}
            >
              <Refresh sx={{ fontSize: 16 }} />
            </Button>
          </span>
        </Tooltip>
      </div>
    </li>
  );
}

/** Card-shaped placeholders with a soft sweep, so loading reads as the cards to come. */
function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle bg-surface p-3.5">
      <div className="flex items-center gap-2.5">
        <span className="h-8 w-8 animate-pulse rounded-md bg-subtle" />
        <span className="h-3 w-28 animate-pulse rounded-pill bg-subtle" />
      </div>
      <div className="ml-[15.5px] h-7 w-px bg-[var(--ds-color-border-subtle)]" />
      <div className="flex items-center gap-2.5">
        <span className="h-8 w-8 animate-pulse rounded-md bg-subtle" />
        <span className="h-3 w-20 animate-pulse rounded-pill bg-subtle" />
      </div>
    </div>
  );
}

/**
 * Suggested attribute mappings beside the mapping table. Nothing is suggested until the
 * admin asks: suggestions are read off a test response, and generating them is a choice.
 *
 * `prepare` returns the response to read from — running the test first when there is
 * none — or throws with the reason it could not.
 */
export function MappingSuggestionsPanel({
  applicationName,
  prepare,
  mappedAttributes,
  onApply,
  onFixRequest,
}: {
  applicationName: string;
  prepare: () => Promise<SuggestionContext>;
  /** IGA attributes already in the table; their suggestions drop out. */
  mappedAttributes: string[];
  onApply: (suggestions: MappingSuggestion[]) => void;
  onFixRequest: () => void;
}) {
  const branding = useBranding();
  const [collapsed, setCollapsed] = React.useState(false);
  const [phase, setPhase] = React.useState<Phase>('idle');
  const [error, setError] = React.useState('');
  const [items, setItems] = React.useState<MappingSuggestion[]>([]);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const ctxRef = React.useRef<SuggestionContext | null>(null);

  const mapped = new Set(mappedAttributes);
  const shown = items.filter((s) => !mapped.has(s.igaAttribute));

  const generate = async () => {
    setPhase('loading');
    try {
      const ctx = await prepare();
      ctxRef.current = ctx;
      setItems(await generateMappingSuggestions({ ...ctx, exclude: mappedAttributes }));
      setPhase('ready');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Suggestions could not be generated.');
      setPhase('failed');
    }
  };

  const regenerate = async (s: MappingSuggestion) => {
    if (!ctxRef.current) return;
    setBusyId(s.id);
    const next = await regenerateMappingSuggestion(s, ctxRef.current);
    setBusyId(null);
    if (next) setItems((xs) => xs.map((x) => (x.id === s.id ? next : x)));
    else setItems((xs) => xs.map((x) => (x.id === s.id ? { ...x, reason: `${x.reason} No other field fits.` } : x)));
  };

  if (collapsed) {
    return (
      <aside className="flex h-full w-12 shrink-0 flex-col items-center gap-3 border-l border-border bg-subtle pt-4">
        <Tooltip title="Show AI suggestions">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Show AI suggestions"
            className="grid h-8 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <ChevronLeft sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
        <SparkTile />
      </aside>
    );
  }

  return (
    <aside
      aria-label="AI suggestions"
      aria-busy={phase === 'loading'}
      className="flex h-full w-[320px] shrink-0 flex-col border-l border-border bg-subtle"
    >
      {/* Flat white header, set apart from the grey list by its border. */}
      <header className="relative shrink-0 border-b border-border bg-surface px-4 pb-3 pt-4">
        <div className="flex items-center gap-3">
          <SparkTile size={18} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-body-sm-strong text-text-primary">
              AI suggestions
            </h3>
          </div>
          {/* Refresh rides in the header, as Retry does on the Response panel. */}
          {phase === 'ready' && (
            <Button size="xs" variant="tertiary" startIcon={<Refresh sx={{ fontSize: 14 }} />} onClick={generate}>
              Refresh
            </Button>
          )}
          <Tooltip title="Hide suggestions">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Hide suggestions"
              className="-mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <ChevronRight sx={{ fontSize: 18 }} />
            </button>
          </Tooltip>
        </div>
      </header>

      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-4">
        {phase === 'idle' && (
          <EmptyState
            icon={<AutoAwesomeOutlined />}
            title="Let AI map the fields for you."
            description="It reads the test response and suggests an IGA attribute for each field."
            action={
              <Button size="sm" variant="secondary" startIcon={<AutoAwesomeOutlined sx={{ fontSize: 16 }} />} onClick={generate}>
                Generate suggestions
              </Button>
            }
          />
        )}

        {phase === 'loading' && (
          <div className="space-y-3" role="status">
            <p className="flex items-center gap-1.5 text-caption text-text-secondary">
              <AutoAwesomeOutlined sx={{ fontSize: 14 }} className="animate-pulse text-[var(--ds-color-brand-primary)]" aria-hidden />
              Reading the response…
            </p>
            {[0, 1, 2].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}

        {phase === 'failed' && (
          <EmptyState
            icon={<ErrorOutline />}
            title="The test call failed."
            description={error}
            action={
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={onFixRequest}>
                  Check the request
                </Button>
                <Button size="sm" variant="tertiary" onClick={generate}>
                  Try again
                </Button>
              </div>
            }
          />
        )}

        {phase === 'ready' && shown.length === 0 && (
          <EmptyState
            icon={<AutoAwesomeOutlined />}
            title={items.length === 0 ? 'Nothing left to suggest.' : 'All suggestions reviewed.'}
            description="Every field IGA recognised is already mapped."
            action={
              <Button size="sm" variant="secondary" startIcon={<Refresh sx={{ fontSize: 16 }} />} onClick={generate}>
                Refresh
              </Button>
            }
          />
        )}

        {phase === 'ready' && shown.length > 0 && (
          // A summary card leads the list: what was matched, and the one action that takes it all.
          // The count lives here, so the header title stays short beside Refresh.
          <div className="mb-3 rounded-xl border border-border-subtle bg-surface p-4">
            <p className="text-body-sm text-text-primary">
              <span className="text-body-sm-strong">
                {shown.length} {applicationName} {shown.length === 1 ? 'attribute' : 'attributes'}
              </span>{' '}
              matched to IGA attributes. Accept all, or review each suggestion below.
            </p>
            <div className="mt-3">
              <Button fullWidth variant="secondary" startIcon={<Check sx={{ fontSize: 18 }} />} onClick={() => onApply(shown)}>
                Accept all
              </Button>
            </div>
          </div>
        )}
        {phase === 'ready' && shown.length > 0 && (
          <ul className="space-y-3">
            {shown.map((s) => (
              <SuggestionCard
                key={s.id}
                s={s}
                applicationName={applicationName}
                branding={branding}
                busy={busyId === s.id}
                onApply={() => onApply([s])}
                onRegenerate={() => regenerate(s)}
              />
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
