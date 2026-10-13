'use client';

import * as React from 'react';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import Check from '@mui/icons-material/Check';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import Refresh from '@mui/icons-material/Refresh';
import { Button, CopyButton, EmptyState, StatusChip, Tooltip } from '@ds/components';
import {
  generateMappingSuggestions,
  regenerateMappingSuggestion,
  type MappingSuggestion,
  type SuggestionContext,
} from '@/data/mapping-suggestions';

type Phase = 'idle' | 'loading' | 'ready' | 'failed';

const confidenceIntent = (n: number) => (n >= 90 ? 'success' : n >= 70 ? 'warning' : 'neutral');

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
      <aside className="flex h-full w-12 shrink-0 flex-col items-center border-l border-border bg-subtle pt-4">
        <Tooltip title="Show AI suggestions">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Show AI suggestions"
            className="grid h-8 w-8 place-items-center rounded-md text-icon-brand hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <ChevronLeft sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
        <AutoAwesomeOutlined sx={{ fontSize: 18 }} className="mt-2 text-icon-brand" aria-hidden />
      </aside>
    );
  }

  return (
    <aside
      aria-label="AI suggestions"
      aria-busy={phase === 'loading'}
      className="flex h-full w-[320px] shrink-0 flex-col border-l border-border bg-subtle"
    >
      <header className="shrink-0 border-b border-border px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="inline-flex min-w-0 items-center gap-1.5 text-body-sm-strong text-text-primary">
            <AutoAwesomeOutlined sx={{ fontSize: 18 }} className="shrink-0 text-icon-brand" aria-hidden />
            <span className="truncate">
              AI suggestions{phase === 'ready' && shown.length > 0 ? ` (${shown.length})` : ''}
            </span>
          </h3>
          <Tooltip title="Hide suggestions">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Hide suggestions"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <ChevronRight sx={{ fontSize: 18 }} />
            </button>
          </Tooltip>
        </div>
        {phase === 'ready' && shown.length > 0 && (
          <div className="mt-3 flex items-center justify-between gap-2 [&_button]:whitespace-nowrap">
            <Button size="xs" variant="tertiary" startIcon={<Refresh sx={{ fontSize: 14 }} />} onClick={generate}>
              Refresh all
            </Button>
            <Button size="xs" variant="secondary" onClick={() => onApply(shown)}>
              Apply all
            </Button>
          </div>
        )}
      </header>

      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
        {phase === 'idle' && (
          <EmptyState
            icon={<AutoAwesomeOutlined />}
            title="Let AI map the fields for you."
            description="It reads the test response and suggests an IGA attribute for each field."
            action={
              <Button size="sm" startIcon={<AutoAwesomeOutlined sx={{ fontSize: 16 }} />} onClick={generate}>
                Generate suggestions
              </Button>
            }
          />
        )}

        {phase === 'loading' && (
          <div className="space-y-2" role="status">
            <p className="text-caption text-text-secondary">Analysing the response…</p>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[88px] animate-pulse rounded-lg border border-border bg-surface" />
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
                Refresh all
              </Button>
            }
          />
        )}

        {phase === 'ready' && shown.length > 0 && (
          <ul className="space-y-2">
            {shown.map((s) => {
              const busy = busyId === s.id;
              return (
                <li key={s.id} className="rounded-lg border border-border bg-surface p-3" aria-busy={busy}>
                  <div className={busy ? 'opacity-50' : undefined}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-caption text-text-secondary">
                        IGA · <span className="text-text-primary">{s.igaLabel}</span>
                      </p>
                      <Tooltip title={s.reason}>
                        <span tabIndex={0} className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle">
                          <StatusChip intent={confidenceIntent(s.confidence)} label={`${s.confidence}%`} dot={false} />
                        </span>
                      </Tooltip>
                    </div>
                    <p className="mt-2.5 text-caption text-text-secondary">{applicationName}</p>
                    <div className="mt-1 flex items-center gap-1 rounded-md border border-border bg-subtle py-1 pl-2.5 pr-1">
                      <code className="min-w-0 flex-1 truncate font-mono text-body-sm-strong text-text-primary" title={s.applicationField}>
                        {s.applicationField}
                      </code>
                      <CopyButton value={s.applicationField} label={`${applicationName} attribute`} />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 [&_button]:whitespace-nowrap">
                    <Button
                      size="xs"
                      variant="secondary"
                      startIcon={<Check sx={{ fontSize: 14 }} />}
                      disabled={busy}
                      onClick={() => onApply([s])}
                      aria-label={`Apply ${s.applicationField} to ${s.igaLabel}`}
                    >
                      Apply
                    </Button>
                    <Tooltip title="Suggest another field">
                      <span className="inline-flex">
                        <Button
                          size="xs"
                          variant="secondary"
                          iconOnly
                          loading={busy}
                          onClick={() => regenerate(s)}
                          aria-label={`Suggest another field for ${s.igaLabel}`}
                        >
                          <Refresh sx={{ fontSize: 16 }} />
                        </Button>
                      </span>
                    </Tooltip>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
