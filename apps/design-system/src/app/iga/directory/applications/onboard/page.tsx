'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import CableOutlined from '@mui/icons-material/CableOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import {
  AppIcon,
  CatalogCard,
  Input,
  NavList,
  SegmentedControl,
  resolveAppIcon,
} from '@ds/components';
import { AddApplicationDrawer } from '@/components/product/directory';
import { AtmosphericBackground } from '@/components/atmosphere/AtmosphericBackground';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import {
  appTypeCategories,
  appTypeMatches,
  listAppTypes,
  type AppTypeOption,
  type AppTypeCategory,
} from '@/data/app-types';

/**
 * Onboard an application — the application-type catalog.
 *
 * Same frame as the workflow template catalog: atmospheric search banner,
 * category rail that jumps, then a grid of type tiles. Clicking a tile opens
 * the onboard drawer. Custom is a category of its own, with one Custom app
 * card. A caption under search says what happens after a type is picked.
 */
export default function OnboardApplicationPage() {
  useSetBreadcrumbs([
    { label: 'Applications', href: '/iga/directory/applications' },
    { label: 'Onboard' },
  ]);

  const router = useRouter();
  const [picked, setPicked] = React.useState<AppTypeOption | null>(null);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState<AppTypeCategory>('application');
  // Two tile designs side by side for review: V1 the original tile with its summary, V2
  // the DS CatalogCard. Only the tile and its grid change; the catalog is the same.
  const [version, setVersion] = React.useState<'v1' | 'v2'>('v2');
  const Tile = version === 'v1' ? AppTypeTileV1 : AppTypeTile;

  const scroller = React.useRef<HTMLDivElement>(null);
  const sections = React.useRef(new Map<AppTypeCategory, HTMLElement>());

  // Only types that can be onboarded today; coming-soon types are not listed.
  const all = listAppTypes().filter((t) => t.status !== 'coming-soon');
  const catalog = all.filter((t) => appTypeMatches(t, query));
  const byCategory = (id: AppTypeCategory) => catalog.filter((t) => t.category === id);
  // From the full list, not the filtered catalog — the no-match state offers it as the
  // fallback for anything the catalog doesn't cover.
  const customTypes = all.filter((t) => t.category === 'custom');
  const visibleCategories = appTypeCategories.filter((cat) => byCategory(cat.id).length > 0);
  const firstVisible = visibleCategories[0]?.id;
  const activeVisible = visibleCategories.some((c) => c.id === active);

  React.useEffect(() => {
    if (firstVisible && !activeVisible) setActive(firstVisible);
  }, [activeVisible, firstVisible]);

  const jumpTo = (id: AppTypeCategory) => {
    setActive(id);
    const el = sections.current.get(id);
    const box = scroller.current;
    if (!el || !box) return;
    box.scrollTo({ top: el.offsetTop - box.offsetTop, behavior: 'smooth' });
  };

  /**
   * Whichever section header has passed the top most recently — except at the
   * very bottom, where the last section is selected outright. Without that
   * clamp the trailing sections are unreachable whenever the catalog only just
   * overflows: there is not enough scroll left to push their headers up.
   */
  const onScroll = () => {
    const box = scroller.current;
    if (!box) return;
    const atBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    let current = visibleCategories[0]?.id;
    if (atBottom) {
      current = visibleCategories[visibleCategories.length - 1]?.id;
    } else {
      for (const cat of visibleCategories) {
        const el = sections.current.get(cat.id);
        if (el && el.offsetTop - box.offsetTop <= box.scrollTop + 24) current = cat.id;
      }
    }
    if (current && current !== active) setActive(current);
  };

  const pick = (t: AppTypeOption) => {
    if (t.status === 'coming-soon') return;
    setPicked(t);
  };

  const q = query.trim();

  return (
    <div className="-mx-8 -my-6 flex h-[calc(100%+3rem)] flex-col">
      <header className="relative shrink-0 overflow-hidden border-b border-border px-6 py-7">
        <AtmosphericBackground />
        <div className="relative mx-auto flex w-full max-w-2xl flex-col items-center text-center">
          <h1 className="text-balance text-h3 text-text-primary">Select Application Type</h1>
          <div className="mt-3 w-full max-w-xl">
            <Input
              placeholder="Search by name or protocol e.g. SCIM"
              aria-label="Search Application Types"
              size="md"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            />
          </div>
          {/* How many templates the search leaves, and the way to the full docs. The link is a
              placeholder until the documentation site exists. */}
          <p className="mt-2.5 flex flex-wrap items-center justify-center gap-x-1.5 text-body-sm text-text-secondary">
            <span className="tabular-nums">
              {catalog.length} {catalog.length === 1 ? 'application' : 'applications'} available
            </span>
            <span aria-hidden>·</span>
            <a
              href="#"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              View All Documentation
              <OpenInNewOutlined sx={{ fontSize: 14 }} aria-hidden />
            </a>
          </p>
        </div>
      </header>

      <div className="flex min-h-0 min-w-0 flex-1 gap-5 px-6 py-5">
        <aside className="flex w-56 shrink-0 flex-col rounded-xl border border-border bg-surface px-3 py-4">
          <div className="mb-4">
            <SegmentedControl
              variant="compact"
              ariaLabel="Tile design"
              value={version}
              onChange={setVersion}
              options={[
                { value: 'v1', label: 'V1' },
                { value: 'v2', label: 'V2' },
              ]}
            />
          </div>
          <h2 className="mb-3 px-1 text-overline uppercase text-text-tertiary">Categories</h2>
          <NavList
            ariaLabel="Application type"
            value={active}
            onChange={(id) => jumpTo(id as AppTypeCategory)}
            items={appTypeCategories.filter((cat) => all.some((t) => t.category === cat.id)).map((cat) => ({
              id: cat.id,
              label: cat.label,
              count: byCategory(cat.id).length,
            }))}
          />
        </aside>

        <div
          ref={scroller}
          onScroll={onScroll}
          className="ds-scroll min-h-0 min-w-0 flex-1 overflow-y-auto"
        >
          {catalog.length === 0 && q ? (
            <div className="max-w-md space-y-4">
              <p className="text-body-sm text-text-secondary">
                “{q}” is not in the catalog. Set it up as a custom application, or{' '}
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded-sm text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  clear the search
                </button>{' '}
                to see every type.
              </p>
              {customTypes.map((t) => (
                <Tile key={t.id} appType={t} onSelect={pick} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-7">
              {visibleCategories.map((cat) => (
                <section
                  key={cat.id}
                  ref={(el) => {
                    if (el) sections.current.set(cat.id, el);
                    else sections.current.delete(cat.id);
                  }}
                >
                  <h2 className="text-h5 text-text-primary">{cat.label}</h2>
                  {/* Four across from a laptop up, two on narrower screens. */}
                  <div
                    className={
                      version === 'v1'
                        ? 'mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3'
                        : 'mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4'
                    }
                  >
                    {byCategory(cat.id).map((t) => (
                      <Tile key={t.id} appType={t} onSelect={pick} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      <AddApplicationDrawer
        open={picked !== null}
        appType={picked}
        onClose={() => setPicked(null)}
        onCreated={(id) => router.push(`/iga/directory/applications/${id}`)}
      />
    </div>
  );
}

/**
 * One application type in the catalog — a DS CatalogCard. The whole card opens the
 * onboard drawer; Guide is the pill in the corner.
 */
function AppTypeTile({
  appType,
  onSelect,
}: {
  appType: AppTypeOption;
  onSelect: (t: AppTypeOption) => void;
}) {
  return (
    <CatalogCard
      density="compact"
      media={<TypeMark name={appType.name} size={40} variant="subtle" />}
      title={appType.name}
      meta={{
        icon: <CableOutlined />,
        label: appType.protocol,
        ariaLabel: `Protocol: ${appType.protocol}`,
      }}
      // The guide will open on its own page; the destination does not exist yet,
      // so the pill is inert until it does.
      secondaryAction={{
        label: 'Guide',
        icon: <OpenInNewOutlined sx={{ fontSize: 12 }} aria-hidden />,
        ariaLabel: `${appType.name} guide (opens in a new page)`,
      }}
      actionIconOnly
      onSelect={() => onSelect(appType)}
    />
  );
}

/**
 * V1 — the original tile: mark, name and summary, then the protocol on the left of the
 * footer with Guide and a dark Proceed on the right.
 */
function AppTypeTileV1({
  appType,
  onSelect,
}: {
  appType: AppTypeOption;
  onSelect: (t: AppTypeOption) => void;
}) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-border bg-surface p-4 transition-all duration-200 hover:border-border-strong hover:shadow-sm">
      <div className="self-start">
        <TypeMark name={appType.name} size={40} />
      </div>
      <h3 className="mt-2 truncate text-body-strong text-text-primary">{appType.name}</h3>
      <p className="mt-0.5 line-clamp-2 text-body-sm text-text-secondary">{appType.summary}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
        <div
          aria-label={`Protocol: ${appType.protocol}`}
          className="flex min-w-0 items-center gap-1 text-caption text-text-secondary"
        >
          <CableOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
          <span className="truncate">{appType.protocol}</span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            aria-label={`${appType.name} guide (opens in a new page)`}
            className="inline-flex items-center gap-1 rounded-sm text-caption-medium text-text-secondary hover:text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            Guide
            <OpenInNewOutlined sx={{ fontSize: 14 }} aria-hidden />
          </button>
          <button
            type="button"
            className="rounded-sm bg-surface-inverse px-2.5 py-1 text-caption-medium text-text-inverse hover:bg-sidebar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            onClick={() => onSelect(appType)}
          >
            Proceed
          </button>
        </div>
      </div>
    </article>
  );
}

/**
 * The application mark. `wash` keeps the glyph at half the tile (the roomier V1 card).
 * `subtle` fills the tile, so a narrow catalog card still reads the brand first.
 */
function TypeMark({
  name,
  size,
  muted,
  variant = 'wash',
}: {
  name: string;
  size: number;
  muted?: boolean;
  variant?: 'wash' | 'subtle';
}) {
  if (resolveAppIcon(name)) {
    return (
      <span className={muted ? 'opacity-50 grayscale' : undefined}>
        <AppIcon app={name} size={size} variant={variant} />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-subtle ${
        variant === 'subtle' ? 'rounded-md' : 'rounded-sm'
      } ${
        muted ? 'text-icon-subtle opacity-50' : 'text-icon'
      }`}
      style={{ width: size, height: size }}
      title={name}
    >
      <TypeGlyph name={name} size={Math.round(size * (variant === 'subtle' ? 0.78 : 0.5))} />
    </span>
  );
}

/**
 * Tiny identification marks for types without a brand logo. These are wayfinding,
 * not decoration — they replace the letter tile so Custom, SCIM, a directory, and
 * a vault can be told apart at a glance.
 */
function TypeGlyph({ name, size }: { name: string; size: number }) {
  const kind = glyphKind(name);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      {kind === 'custom' && (
        <>
          <rect x="2" y="2" width="9" height="9" rx="2" fill="currentColor" opacity="0.35" />
          <rect x="13" y="2" width="9" height="9" rx="2" fill="currentColor" opacity="0.18" />
          <rect x="2" y="13" width="9" height="9" rx="2" fill="currentColor" opacity="0.18" />
          <rect x="13" y="13" width="9" height="9" rx="2" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" />
          <path d="M17.5 15.5v5M15 18h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'scim' && (
        <>
          <rect x="2" y="5" width="8" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <rect x="14" y="5" width="8" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M11 9h2.5M13.5 9l-1.5-1.5M13.5 9 12 10.5M13 15H10.5M10.5 15l1.5 1.5M10.5 15 12 13.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {kind === 'directory' && (
        <>
          <circle cx="12" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="5.5" cy="18" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="18.5" cy="18" r="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 8v3.5M12 11.5H5.5V15.5M12 11.5h6.5V15.5" stroke="currentColor" strokeWidth="1.5" />
        </>
      )}
      {kind === 'vault' && (
        <>
          <rect x="5" y="10" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 10V8a4 4 0 0 1 8 0v2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12" cy="15.5" r="1.25" fill="currentColor" />
        </>
      )}
      {kind === 'generic' && (
        <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.5" />
      )}
    </svg>
  );
}

function glyphKind(name: string): 'custom' | 'scim' | 'directory' | 'vault' | 'generic' {
  const n = name.toLowerCase();
  if (n.includes('custom')) return 'custom';
  if (n.includes('scim')) return 'scim';
  if (n.includes('directory') || n.includes('entra')) return 'directory';
  if (n.includes('cyberark') || n.includes('vault')) return 'vault';
  return 'generic';
}
