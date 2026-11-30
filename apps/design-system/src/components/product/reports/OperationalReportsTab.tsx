'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { FilterButton, FilterDrawer, Input, NavCard, type FilterSelection } from '@ds/components';
import {
  OPERATIONAL_REPORTS,
  REPORT_CATEGORY_LABEL,
  type OperationalReport,
  type ReportCategory,
} from '@/data/reports';

const CATEGORIES = Object.keys(REPORT_CATEGORY_LABEL) as ReportCategory[];

/**
 * The registers an administrator runs — the hub's landing tab.
 *
 * Twelve cards, four categories. Chips narrow the grid in place; search finds a register
 * by name without leaving the catalogue.
 */
export function OperationalReportsTab({
  reports = OPERATIONAL_REPORTS.filter((r) => !r.hidden),
}: {
  reports?: OperationalReport[];
}) {
  const router = useRouter();
  // Category filter — multi-select, applied from the drawer.
  const [categories, setCategories] = React.useState<string[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');

  const q = query.trim().toLowerCase();
  const searched = reports.filter(
    (r) =>
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      REPORT_CATEGORY_LABEL[r.category].toLowerCase().includes(q),
  );

  const available = CATEGORIES.map((c) => ({
    value: c,
    label: REPORT_CATEGORY_LABEL[c],
    count: searched.filter((r) => r.category === c).length,
  })).filter((o) => o.count > 0);

  const filterGroups = [
    {
      id: 'category',
      label: 'Category',
      optionHeader: 'Category',
      searchPlaceholder: 'Search categories e.g. Identity',
      options: available.map((o) => ({ id: o.value, label: o.label })),
    },
  ];
  const applyFilter = (next: FilterSelection) => setCategories(next.category ?? []);
  const countFor = (ids: string[]) =>
    ids.length ? searched.filter((r) => ids.includes(r.category)).length : searched.length;

  const shown = categories.length
    ? searched.filter((r) => categories.includes(r.category))
    : searched;

  return (
    <div className="ds-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            aria-label="Search Reports"
            placeholder="Search reports e.g. Access Assignment Register"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
          />
        </div>
        {available.length > 1 && (
          <FilterButton count={categories.length} onClick={() => setFilterOpen(true)} />
        )}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface px-6 py-10 text-center text-body-sm text-text-secondary">
          {q ? 'No report matches that search.' : 'No reports are cataloged yet.'}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((r) => (
            <NavCard
              key={r.id}
              title={r.name}
              description={r.description}
              tags={r.href ? (r.tags ?? [REPORT_CATEGORY_LABEL[r.category]]) : ['Coming soon']}
              tagIntent="info"
              disabled={!r.href}
              onClick={r.href ? () => router.push(r.href as string) : undefined}
            />
          ))}
        </div>
      )}

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Registers"
        subtitle="Narrow the register catalog by category."
        groups={filterGroups}
        value={{ category: categories }}
        onApply={applyFilter}
        renderStatus={(staged) => {
          const n = countFor(staged.category ?? []);
          return `${n} register${n === 1 ? '' : 's'}`;
        }}
      />
    </div>
  );
}
