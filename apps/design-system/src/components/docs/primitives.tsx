import * as React from 'react';
import { IsoGrid } from './line-art';

/*
 * Docs page primitives (ADR-0084). Quiet by design: big tight titles, hairlines instead
 * of boxes, mono for metadata. Status colour appears only in DoDont.
 */

/** Page header: title + description, used at the top of every docs page. */
export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-12">
      {eyebrow && <div className="mb-2 font-mono text-caption text-text-tertiary">{eyebrow.toLowerCase()}</div>}
      <h1 className="text-display font-emphasis-soft tracking-tight text-text-primary">{title}</h1>
      {description && <p className="mt-3 max-w-[620px] text-body leading-6 text-text-secondary">{description}</p>}
    </header>
  );
}

/** A titled content section. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-14">
      <h2 className="text-h4 font-emphasis-soft tracking-tight text-text-primary">{title}</h2>
      {description && <p className="mt-1 text-body-sm text-text-secondary">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/**
 * Generic card container. Border-first (flat) by default — separation comes from
 * the hairline border, matching the product. Pass `raised` for an opt-in faint
 * shadow on genuinely elevated content cards.
 */
export function Card({
  children,
  className = '',
  raised = false,
}: {
  children: React.ReactNode;
  className?: string;
  raised?: boolean;
}) {
  return (
    <div className={`rounded-xl border border-border-subtle bg-surface ${raised ? 'shadow-xs' : ''} ${className}`}>
      {children}
    </div>
  );
}

/** A single color swatch with metadata. */
export function Swatch({
  value,
  name,
  sub,
  ring = false,
}: {
  value: string;
  name: string;
  sub?: string;
  ring?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <div
        className={`h-16 w-full rounded-md ${ring ? 'ring-1 ring-inset ring-border' : ''}`}
        style={{ background: value }}
      />
      <div className="mt-2 text-body-sm-strong text-text-primary">{name}</div>
      {sub && <div className="text-caption text-text-tertiary">{sub}</div>}
      <div className="mt-0.5 font-mono text-caption uppercase text-text-secondary">{value}</div>
    </div>
  );
}

/** Renders a full primitive palette ramp (50..1000). */
export function Ramp({
  name,
  ramp,
}: {
  name: string;
  ramp: Record<string | number, string>;
}) {
  return (
    <div className="mb-6">
      <div className="mb-2 text-body-sm-strong text-text-primary">{name}</div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-11">
        {Object.entries(ramp).map(([step, value]) => (
          <Swatch key={step} value={value} name={step} ring />
        ))}
      </div>
    </div>
  );
}

/** Inline code / token name. */
export function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded-xs bg-sunken px-1.5 py-0.5 font-mono text-caption text-text-primary">
      {children}
    </code>
  );
}

/** A framed canvas showing live component instances, on a faint isometric grid. */
export function Preview({
  children,
  className = '',
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-border-subtle bg-subtle">
      <IsoGrid />
      <div className={`relative flex flex-wrap items-center gap-4 ${padded ? 'p-8' : ''} ${className}`}>
        {children}
      </div>
    </div>
  );
}

/** A labelled example: the preview, captioned underneath. */
export function Example({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      <Preview>{children}</Preview>
      <div className="mt-2 text-center font-mono text-caption text-text-tertiary">{label.toLowerCase()}</div>
    </div>
  );
}

/** Props reference table. */
export function PropsTable({
  rows,
}: {
  rows: { name: string; type: string; default?: string; description: string }[];
}) {
  return (
    <table className="w-full border-collapse text-left text-body-sm">
      <thead>
        <tr className="border-b border-border">
          {['Prop', 'Type', 'Default', 'Description'].map((h) => (
            <th key={h} className="py-2 pr-4 font-mono text-caption text-text-tertiary">
              {h.toLowerCase()}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name} className="border-b border-border-subtle">
            <td className="py-3 pr-4 align-top">
              <span className="font-mono text-caption-strong text-text-primary">{r.name}</span>
            </td>
            <td className="py-3 pr-4 align-top">
              <span className="font-mono text-caption text-text-link">{r.type}</span>
            </td>
            <td className="py-3 pr-4 align-top">
              <span className="font-mono text-caption text-text-tertiary">{r.default ?? '—'}</span>
            </td>
            <td className="py-3 align-top text-text-secondary">{r.description}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Do / Don't guidance pair: the one place the docs use status colour.
 * Pass `doExample` / `dontExample` to show the component itself above each list.
 */
export function DoDont({
  dos,
  donts,
  doExample,
  dontExample,
}: {
  dos: string[];
  donts: string[];
  doExample?: React.ReactNode;
  dontExample?: React.ReactNode;
}) {
  const side = (isDo: boolean, items: string[], example?: React.ReactNode) => (
    <div
      className={`overflow-hidden rounded-xl border ${
        isDo ? 'border-[var(--ds-color-status-success-border)]' : 'border-[var(--ds-color-status-danger-border)]'
      }`}
    >
      {example != null && (
        <div className="flex min-h-[88px] flex-wrap items-center justify-center gap-3 bg-surface p-5">{example}</div>
      )}
      <div
        className={`h-full px-4 py-3 ${
          isDo ? 'bg-[var(--ds-color-status-success-subtle)]' : 'bg-[var(--ds-color-status-danger-subtle)]'
        }`}
      >
        <div className={`mb-1 text-body-sm-strong ${isDo ? 'text-success' : 'text-danger'}`}>
          {isDo ? '✓ Do' : '✕ Do Not'}
        </div>
        <ul className="space-y-1 text-body-sm text-text-primary">
          {items.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </div>
    </div>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {side(true, dos, doExample)}
      {side(false, donts, dontExample)}
    </div>
  );
}

/** The component's rules, one line each, with the decision that records it. */
export function Rules({ rules }: { rules: { rule: string; adr?: string }[] }) {
  return (
    <ul className="border-t border-border-subtle">
      {rules.map((r) => (
        <li key={r.rule} className="flex items-baseline justify-between gap-6 border-b border-border-subtle py-3">
          <span className="text-body-sm text-text-primary">{r.rule}</span>
          {r.adr && <span className="shrink-0 font-mono text-caption text-text-link">ADR-{r.adr}</span>}
        </li>
      ))}
    </ul>
  );
}

/** A token reference table row set. */
export function TokenTable({
  head,
  rows,
}: {
  head: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <table className="w-full border-collapse text-left text-body-sm">
      <thead>
        <tr className="border-b border-border">
          {head.map((h) => (
            <th key={h} className="py-2 pr-4 font-mono text-caption text-text-tertiary">
              {h.toLowerCase()}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, i) => (
          <tr key={i} className="border-b border-border-subtle">
            {cells.map((c, j) => (
              <td key={j} className="py-3 pr-4 align-middle text-text-primary">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
