'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  EMAIL_TEMPLATE_CATEGORY_LABELS,
  groupEmailTemplatesByCategory,
  listEmailTemplates,
} from '@/data/email-templates';

const ROUTE = '/iga/email-templates';

/**
 * The Email Template console's sidebar: the template list itself, so the page can give its
 * whole width to the preview. The console has one destination, so a single "Email Templates"
 * link in the rail was a wasted step; the templates are the navigation.
 *
 * Names only, no descriptions: the rail is 240px and a two-line blurb per row turns 22
 * templates into a long scroll. Search covers what the blurbs carried (description and
 * category text), so nothing findable is lost.
 *
 * The search field is styled for the dark rail rather than the DS Input, which is a light
 * surface control; it stays a plain input so focus, typing and clearing behave natively.
 */
export function EmailTemplateNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = React.useState('');
  const templates = React.useMemo(() => listEmailTemplates(), []);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? templates.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          EMAIL_TEMPLATE_CATEGORY_LABELS[t.category].toLowerCase().includes(q),
      )
    : templates;
  const groups = groupEmailTemplatesByCategory(filtered);

  // With no ?template the workspace opens the first one; mark that row so the rail agrees.
  const selectedId = pathname === ROUTE ? (searchParams.get('template') ?? templates[0]?.id) : null;

  return (
    <div className="flex flex-col">
      {/* Pinned, so the search is still there after scrolling 22 templates. */}
      <div className="sticky top-0 z-raised -mx-2 px-2 pb-3 pt-3" style={{ background: 'var(--ds-color-background-sidebar)' }}>
        <div className="px-3 pb-1 pt-1 text-micro uppercase tracking-[0.08em] text-white/50">
          Templates ({templates.length})
        </div>
        <label className="relative mx-1 mt-1 block">
          <span className="sr-only">Search Templates</span>
          <SearchOutlined
            sx={{ fontSize: 16 }}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/50"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name e.g. OTP"
            className="h-8 w-full rounded-md bg-white/5 pl-8 pr-2.5 text-body-sm text-white ring-1 ring-white/10 placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </label>
      </div>

      {groups.length === 0 ? (
        <p className="px-3 py-4 text-body-sm text-white/50">No templates match the search.</p>
      ) : (
        groups.map((group) => (
          <section key={group.category} aria-label={group.label} className="mb-3">
            <h3 className="px-3 pb-1 pt-1 text-micro uppercase tracking-[0.08em] text-white/50">{group.label}</h3>
            <ul className="flex flex-col gap-0.5">
              {group.templates.map((t) => {
                const active = t.id === selectedId;
                return (
                  <li key={t.id}>
                    <Link
                      href={`${ROUTE}?template=${t.id}`}
                      scroll={false}
                      aria-current={active ? 'page' : undefined}
                      title={t.description}
                      className={[
                        'block truncate rounded-md px-3 py-1.5 text-body-sm-medium transition-colors',
                        active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white',
                      ].join(' ')}
                    >
                      {t.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
