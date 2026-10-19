'use client';

import * as React from 'react';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { CopyButton } from '../CopyButton/CopyButton';

/**
 * JsonView — a read-only payload in a quiet grey box: the copy button in the corner, line
 * numbers down the left, values coloured by type, and objects or arrays that fold to one line.
 *
 * Why not a bare `<pre>` of `JSON.stringify`: in one grey every value looks the same, so an
 * admin hunting for `"exists": true` or an id reads every line. Colour by type lets the eye land
 * on the kind of value it wants; line numbers let two people point at the same line; folding
 * puts away the part that is not being looked at. No header bar — it still reads as the payload.
 *
 * Colours are text tokens, all AA on the subtle ground: keys in primary ink, strings green,
 * numbers amber-brown, booleans blue, null muted. Nothing is red or orange: in a payload those
 * read as errors, and `"exists": true` is not one.
 */
export interface JsonViewProps {
  /** Any JSON-serialisable value. */
  value: unknown;
  /** What the payload is — the copy button's accessible name. */
  label?: string;
  /** Fill the parent's height and scroll inside (the parent must be a flex column). */
  fill?: boolean;
  /** Paths (`$.input.payload`) that start folded. */
  defaultCollapsed?: string[];
  /**
   * `onSubtle` for a payload that sits on a grey panel: the box turns white so it still reads
   * as its own surface instead of melting into the grey around it. @default 'default'
   */
  tone?: 'default' | 'onSubtle';
  className?: string;
}

type Line = {
  depth: number;
  key?: string;
  /** Set on a line that opens a non-empty object or array — it can fold. */
  fold?: { path: string; isArray: boolean; count: number; folded: boolean };
  open?: string;
  close?: string;
  value?: unknown;
  primitive: boolean;
  comma: boolean;
};

function toLines(value: unknown, collapsed: Set<string>): Line[] {
  const lines: Line[] = [];
  const walk = (node: unknown, key: string | undefined, depth: number, path: string, comma: boolean) => {
    if (node !== null && typeof node === 'object') {
      const isArray = Array.isArray(node);
      const entries = isArray
        ? (node as unknown[]).map((v, i) => [String(i), v, undefined] as const)
        : Object.entries(node as object).map(([k, v]) => [k, v, k] as const);
      if (entries.length === 0) {
        lines.push({ depth, key, open: isArray ? '[]' : '{}', primitive: false, comma });
        return;
      }
      const folded = collapsed.has(path);
      const fold = { path, isArray, count: entries.length, folded };
      if (folded) {
        lines.push({ depth, key, fold, primitive: false, comma });
        return;
      }
      lines.push({ depth, key, fold, open: isArray ? '[' : '{', primitive: false, comma: false });
      entries.forEach(([seg, v, k], i) => walk(v, k, depth + 1, `${path}.${seg}`, i < entries.length - 1));
      lines.push({ depth, close: isArray ? ']' : '}', primitive: false, comma });
      return;
    }
    lines.push({ depth, key, value: node, primitive: true, comma });
  };
  walk(value, undefined, 0, '$', false);
  return lines;
}

const PUNCT = 'text-text-tertiary';

function Value({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="italic text-text-tertiary">null</span>;
  if (typeof value === 'string') return <span className="text-[var(--ds-color-status-success-fg)]">&quot;{value}&quot;</span>;
  if (typeof value === 'number') return <span className="text-[var(--ds-color-status-warning-fg)]">{value}</span>;
  // Booleans in blue: an orange-red `true` read as an error.
  if (typeof value === 'boolean') return <span className="text-[var(--ds-color-status-info-fg)]">{String(value)}</span>;
  return <span>{String(value)}</span>;
}

export function JsonView({ value, label = 'JSON', fill = false, defaultCollapsed = [], tone = 'default', className = '' }: JsonViewProps) {
  const [collapsed, setCollapsed] = React.useState<Set<string>>(() => new Set(defaultCollapsed));
  const lines = React.useMemo(() => toLines(value, collapsed), [value, collapsed]);
  const text = React.useMemo(() => JSON.stringify(value, null, 2), [value]);
  const gutter = `${String(lines.length).length + 1}ch`;
  const toggle = (path: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  return (
    <div className={['relative', fill ? 'flex min-h-0 flex-1 flex-col' : '', className].filter(Boolean).join(' ')}>
      <div
        className={[
          'ds-scroll overflow-y-auto rounded-lg border border-border py-3 pl-3 pr-12 font-mono text-caption leading-6',
          tone === 'onSubtle' ? 'bg-surface' : 'bg-subtle',
          fill ? 'min-h-0 flex-1' : 'max-h-[560px]',
        ].join(' ')}
      >
        {lines.map((line, i) => (
          <div key={i} className="flex">
            {/* Line numbers: a reference, not content — muted and left out of selection. */}
            <span className="shrink-0 select-none text-right tabular-nums text-text-disabled" style={{ width: gutter }} aria-hidden>
              {i + 1}
            </span>
            {/* The fold control, on a line that opens an object or array. */}
            <span className="grid w-5 shrink-0 place-items-start justify-center pt-1">
              {line.fold ? (
                <button
                  type="button"
                  onClick={() => toggle(line.fold!.path)}
                  aria-expanded={!line.fold.folded}
                  aria-label={`${line.fold.folded ? 'Expand' : 'Collapse'} ${line.key ?? 'block'}`}
                  className="grid h-4 w-4 place-items-center rounded-sm text-icon-subtle hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  <ChevronRight sx={{ fontSize: 14 }} className={`transition-transform ${line.fold.folded ? '' : 'rotate-90'}`} />
                </button>
              ) : null}
            </span>
            {/* Long values wrap rather than scroll sideways. */}
            <span className="min-w-0 whitespace-pre-wrap break-words" style={{ paddingLeft: `${line.depth * 2}ch` }}>
              {line.key !== undefined ? (
                <>
                  <span className="text-text-primary">&quot;{line.key}&quot;</span>
                  <span className={PUNCT}>: </span>
                </>
              ) : null}
              {line.fold?.folded ? (
                <>
                  <button
                    type="button"
                    onClick={() => toggle(line.fold!.path)}
                    className={`rounded-sm px-1 ${tone === 'onSubtle' ? 'bg-subtle' : 'bg-surface'} text-text-tertiary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle`}
                  >
                    {line.fold.isArray ? '[ … ]' : '{ … }'}
                  </button>
                  {line.comma ? <span className={PUNCT}>,</span> : null}
                  <span className="ml-2 font-sans text-text-tertiary">
                    {line.fold.count}{' '}
                    {line.fold.isArray ? (line.fold.count === 1 ? 'item' : 'items') : line.fold.count === 1 ? 'key' : 'keys'}
                  </span>
                </>
              ) : (
                <>
                  {line.primitive ? <Value value={line.value} /> : <span className={PUNCT}>{line.open ?? line.close}</span>}
                  {line.comma ? <span className={PUNCT}>,</span> : null}
                </>
              )}
            </span>
          </div>
        ))}
      </div>
      <span className="absolute right-2 top-2">
        <CopyButton value={text} label={label} />
      </span>
    </div>
  );
}

export default JsonView;
