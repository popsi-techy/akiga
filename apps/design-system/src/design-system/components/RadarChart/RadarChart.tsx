'use client';

import * as React from 'react';

/**
 * RadarChart — a lightweight SVG radar (no chart library) that compares a few series across
 * the same handful of measures: the *shape* of one thing against the shape of another.
 *
 * Each axis is scaled to its own maximum, so measures in different units (a count, a score)
 * share one chart; the tooltip and the hidden table carry the real values. Use it for 5–8
 * axes and 2–4 series. More series than that is a tangle: compare fewer, or use a table.
 *
 * - Colour follows the series in a fixed order (chart.series1, 2, 3 …), never its rank.
 * - The `emphasis` series (the subject being compared) is drawn last and filled stronger,
 *   so it reads on top; the others are context.
 * - Hovering an axis shows every series' value on it; a visually hidden table gives the same
 *   values to screen readers. A legend is always shown for two or more series.
 */
export interface RadarAxis {
  id: string;
  label: string;
  /** How a raw value on this axis reads in the tooltip and table, e.g. `(v) => v.toFixed(1)`. */
  format?: (value: number) => string;
}

export interface RadarSeries {
  id: string;
  label: string;
  /** A CSS colour token, e.g. 'var(--ds-color-chart-series1)'. */
  color: string;
  /** Raw value per axis id. */
  values: Record<string, number>;
  /** The subject of the comparison: drawn last, with the stronger fill. */
  emphasis?: boolean;
}

export interface RadarChartProps {
  axes: RadarAxis[];
  series: RadarSeries[];
  /** Width and height of the plot in px. @default 360 */
  size?: number;
  /** Concentric grid rings. @default 4 */
  rings?: number;
  ariaLabel: string;
}

const LABEL_ROOM = 64;
/** Extra width either side for axis labels, which run sideways from the left and right spokes. */
const SIDE_ROOM = 72;

export function RadarChart({ axes, series, size = 360, rings = 4, ariaLabel }: RadarChartProps) {
  const [active, setActive] = React.useState<number | null>(null);
  const c = size / 2;
  const r = c - LABEL_ROOM;
  const n = axes.length;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const at = (i: number, t: number) => [c + Math.cos(angle(i)) * r * t, c + Math.sin(angle(i)) * r * t] as const;

  // Each axis to its own maximum, with headroom so the largest point is not on the rim.
  const max = axes.map((a) => Math.max(...series.map((s) => s.values[a.id] ?? 0), 0) * 1.15 || 1);
  const fmt = (a: RadarAxis, v: number) => (a.format ? a.format(v) : String(Math.round(v * 10) / 10));
  const ordered = [...series.filter((s) => !s.emphasis), ...series.filter((s) => s.emphasis)];

  const ringPath = (t: number) => axes.map((_, i) => at(i, t).join(',')).join(' ');
  const wedge = (i: number) => {
    const half = Math.PI / n;
    const a0 = angle(i) - half;
    const a1 = angle(i) + half;
    const R = r + LABEL_ROOM / 2;
    return `M${c},${c} L${c + Math.cos(a0) * R},${c + Math.sin(a0) * R} A${R},${R} 0 0 1 ${c + Math.cos(a1) * R},${c + Math.sin(a1) * R} Z`;
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size + SIDE_ROOM * 2, height: size, paddingLeft: SIDE_ROOM }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} overflow="visible" role="img" aria-label={ariaLabel} onMouseLeave={() => setActive(null)}>
          {/* Grid: recessive rings and spokes. */}
          {Array.from({ length: rings }, (_, k) => (
            <polygon
              key={k}
              points={ringPath((k + 1) / rings)}
              fill="none"
              stroke="var(--ds-color-border-subtle)"
              strokeWidth={1}
            />
          ))}
          {axes.map((_, i) => {
            const [x, y] = at(i, 1);
            return (
              <line
                key={i}
                x1={c}
                y1={c}
                x2={x}
                y2={y}
                stroke={active === i ? 'var(--ds-color-border-strong)' : 'var(--ds-color-border-subtle)'}
                strokeWidth={1}
              />
            );
          })}

          {/* Series: context first, the emphasised one on top. */}
          {ordered.map((s) => {
            const pts = axes.map((a, i) => at(i, Math.min((s.values[a.id] ?? 0) / max[i], 1)));
            return (
              <g key={s.id}>
                <polygon
                  points={pts.map((p) => p.join(',')).join(' ')}
                  fill={s.color}
                  fillOpacity={s.emphasis ? 0.18 : 0.08}
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                {pts.map(([x, y], i) => (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r={active === i ? 5 : 3.5}
                    fill={s.color}
                    stroke="var(--ds-color-surface-default)"
                    strokeWidth={2}
                  />
                ))}
              </g>
            );
          })}

          {/* Axis labels, anchored away from the centre. */}
          {axes.map((a, i) => {
            const [x, y] = at(i, 1);
            const cos = Math.cos(angle(i));
            const sin = Math.sin(angle(i));
            const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
            return (
              <text
                key={a.id}
                x={x + cos * 12}
                y={y + sin * 12 + (sin > 0.2 ? 10 : sin < -0.2 ? -2 : 4)}
                textAnchor={anchor}
                className={['text-caption', active === i ? 'fill-[var(--ds-color-text-primary)]' : 'fill-[var(--ds-color-text-secondary)]'].join(' ')}
              >
                {a.label}
              </text>
            );
          })}

          {/* Hit areas: one wedge per axis, larger than the marks. */}
          {axes.map((a, i) => (
            <path key={a.id} d={wedge(i)} fill="transparent" onMouseEnter={() => setActive(i)} />
          ))}
        </svg>

        {active !== null && (
          <div
            className="pointer-events-none absolute z-raised min-w-[168px] rounded-md border border-border bg-surface px-3 py-2 shadow-md"
            style={(() => {
              const [x, y] = at(active, 1);
              return { left: Math.min(Math.max(x - 84 + SIDE_ROOM, 0), size + SIDE_ROOM * 2 - 168), top: y > c ? y - 92 : y + 12 };
            })()}
          >
            <p className="text-caption-strong text-text-primary">{axes[active].label}</p>
            <ul className="mt-1 space-y-0.5">
              {series.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 text-caption text-text-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <span className="tabular-nums text-text-primary">{fmt(axes[active], s.values[axes[active].id] ?? 0)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {series.length > 1 && (
        <ul className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1">
          {series.map((s) => (
            <li key={s.id} className="inline-flex items-center gap-1.5 text-caption text-text-secondary">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
              <span className={s.emphasis ? 'font-emphasis text-text-primary' : undefined}>{s.label}</span>
            </li>
          ))}
        </ul>
      )}

      {/* The same values as a table, for screen readers. */}
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            {series.map((s) => (
              <th key={s.id} scope="col">
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {axes.map((a) => (
            <tr key={a.id}>
              <th scope="row">{a.label}</th>
              {series.map((s) => (
                <td key={s.id}>{fmt(a, s.values[a.id] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default RadarChart;
