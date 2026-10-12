'use client';

import * as React from 'react';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import Refresh from '@mui/icons-material/Refresh';
import { Button, EmptyState, StatusChip, Tooltip } from '@ds/components';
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
  prepare,
  mappedAttributes,
  onApply,
  onFixRequest,
}: {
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
  const [openWhy, setOpenWhy] = React.useState<string | null>(null);
  const ctxRef = React.useRef<SuggestionContext | null>(null);

  const mapped = new Set(mappedAttributes);
  const shown = items.filter((s) => !mapped.has(s.igaAttribute));

  const generate = async () => {
    setPhase('loading');
    setOpenWhy(null);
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

  const drop = (id: string) => setItems((xs) => xs.filter((x) => x.id !== id));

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
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 pt-4">
        <h3 className="inline-flex items-center gap-1.5 text-body-sm-strong text-text-primary">
          <AutoAwesomeOutlined sx={{ fontSize: 18 }} className="text-icon-brand" aria-hidden />
          AI suggestions
        </h3>
        <Tooltip title="Hide suggestions">
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Hide suggestions"
            className="grid h-7 w-7 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <ChevronRight sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
      </header>

      {phase === 'ready' && shown.length > 0 && (
        <div className="flex shrink-0 items-center justify-between gap-2 px-5 pt-3">
          <p className="whitespace-nowrap text-caption text-text-secondary">
            {shown.length} {shown.length === 1 ? 'suggestion' : 'suggestions'}
          </p>
          <div className="flex items-center gap-1 [&_button]:whitespace-nowrap">
            <Button size="sm" variant="tertiary" startIcon={<Refresh sx={{ fontSize: 16 }} />} onClick={generate}>
              Refresh all
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onApply(shown)}>
              Apply all
            </Button>
          </div>
        </div>
      )}

      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3">
        {phase === 'idle' && (
          <EmptyState
            icon={<AutoAwesomeOutlined />}
            title="Let AI map the fields for you."
            description="It reads the test response and suggests an IGA attribute for each field."
            action={
              <Button startIcon={<AutoAwesomeOutlined sx={{ fontSize: 18 }} />} onClick={generate}>
                Generate suggestions
              </Button>
            }
          />
        )}

        {phase === 'loading' && (
          <div className="space-y-3" role="status">
            <p className="text-caption text-text-secondary">Analysing the response…</p>
            {[0, 1, 2].map((i) => (
              <div key={i} className="animate-pulse space-y-2 rounded-lg border border-border bg-surface p-4">
                <div className="h-3 w-1/3 rounded-sm bg-subtle" />
                <div className="h-4 w-1/2 rounded-sm bg-subtle" />
                <div className="h-8 rounded-sm bg-subtle" />
              </div>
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
                <Button variant="secondary" onClick={onFixRequest}>
                  Check the request
                </Button>
                <Button variant="tertiary" onClick={generate}>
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
            description="Every field IGA recognised is already mapped or skipped."
            action={
              <Button variant="secondary" startIcon={<Refresh sx={{ fontSize: 16 }} />} onClick={generate}>
                Refresh all
              </Button>
            }
          />
        )}

        {phase === 'ready' && shown.length > 0 && (
          <ul className="space-y-3">
            {shown.map((s) => {
              const busy = busyId === s.id;
              const why = openWhy === s.id;
              return (
                <li key={s.id} className="rounded-lg border border-border bg-surface p-4" aria-busy={busy}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-caption text-text-secondary">{s.igaLabel}</p>
                    <StatusChip intent={confidenceIntent(s.confidence)} label={`${s.confidence}%`} dot={false} />
                  </div>
                  <p className={`mt-0.5 font-mono text-body-sm-strong text-text-primary ${busy ? 'opacity-50' : ''}`}>
                    {s.applicationField}
                  </p>
                  <p className="mt-2 break-words rounded-sm bg-subtle px-2 py-1.5 font-mono text-caption text-text-secondary">
                    {s.path}
                    {s.sample ? ` · ${s.sample}` : ''}
                  </p>
                  <button
                    type="button"
                    aria-expanded={why}
                    onClick={() => setOpenWhy(why ? null : s.id)}
                    className="mt-2 rounded-sm text-caption-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                  >
                    Why this?
                  </button>
                  {why && <p className="mt-1 text-caption text-text-secondary">{s.reason}</p>}
                  <div className="mt-3 flex items-center gap-1 [&_button]:whitespace-nowrap">
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => onApply([s])}>
                      Use suggestion
                    </Button>
                    <Button size="sm" variant="tertiary" disabled={busy} onClick={() => drop(s.id)}>
                      Skip
                    </Button>
                    <Tooltip title="Regenerate">
                      <span className="ml-auto inline-flex">
                        <Button
                          size="sm"
                          variant="secondary"
                          iconOnly
                          loading={busy}
                          onClick={() => regenerate(s)}
                          aria-label={`Regenerate the suggestion for ${s.igaLabel}`}
                        >
                          <Refresh sx={{ fontSize: 18 }} />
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
