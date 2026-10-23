import * as React from 'react';

/**
 * StatList — key figures as a ruled list: icon and label on the left, the count on the
 * right, a hairline between rows. The register of a report or a statement, where
 * StatTile is the register of a dashboard.
 *
 * Use it when a page shows **many** figures that are read, not monitored — an
 * organizational report's overview, a summary sent to auditors. A wall of tiles there
 * gives every number the same shout and spends colour on decoration; a list lets the eye
 * run down labels and compare counts on one right edge (tabular figures).
 *
 * Figures come in **groups**, each under an overline heading that spans the width. A
 * group's rows split into two balanced columns, top to bottom then across (one column on a
 * narrow page); an odd row goes to the left column, so the columns never differ by more
 * than one row. A report with a single group still fills the width.
 *
 * Icons are neutral (`icon.default`), never tinted: the figure is the content, and a
 * colour per row would be nineteen accents with nothing to say. The value stays in text
 * ink for the same reason.
 */
export interface StatListItem {
  id: string;
  label: string;
  value: React.ReactNode;
  /** An outlined MUI icon; sized here. */
  icon?: React.ReactNode;
  /** Shown as the label's tooltip — what the figure counts. */
  hint?: string;
}

export interface StatListGroup {
  id: string;
  title: string;
  items: StatListItem[];
}

export interface StatListProps {
  groups: StatListGroup[];
  /** Two by default; one for a narrow container. */
  columns?: 1 | 2;
  className?: string;
}

function Row({ item }: { item: StatListItem }) {
  return (
    <li className="flex min-h-11 items-center gap-3 py-2.5">
      {item.icon && (
        <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center text-icon [&>svg]:!text-[18px]">
          {item.icon}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate text-body-sm text-text-secondary" title={item.hint ?? item.label}>
        {item.label}
      </span>
      <span className="shrink-0 text-body-strong tabular-nums text-text-primary">{item.value}</span>
    </li>
  );
}

export function StatList({ groups, columns = 2, className = '' }: StatListProps) {
  const shown = groups.filter((g) => g.items.length > 0);
  return (
    <div className={`space-y-6 ${className}`}>
      {shown.map((g) => {
        const half = columns === 2 ? Math.ceil(g.items.length / 2) : g.items.length;
        const cols = [g.items.slice(0, half), g.items.slice(half)].filter((c) => c.length > 0);
        return (
          <section key={g.id}>
            <h3 className="mb-1 text-overline uppercase text-text-tertiary">{g.title}</h3>
            {/* Each column its own list, so a hairline never runs across the gutter. */}
            <div className={columns === 2 ? 'grid gap-x-10 md:grid-cols-2' : ''}>
              {cols.map((col, i) => (
                <ul key={i} className={`divide-y divide-border-subtle ${i > 0 ? "border-t border-border-subtle md:border-t-0" : ""}`}>
                  {col.map((item) => (
                    <Row key={item.id} item={item} />
                  ))}
                </ul>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default StatList;
