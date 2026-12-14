'use client';

import * as React from 'react';
import Link from 'next/link';
import Dialog from '@mui/material/Dialog';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import type { NavItem } from '@/lib/navigation';

export type BrowseGroup = { title: string; items: NavItem[] };
type Scope = { title: string; groups: BrowseGroup[] };

/*
 * The home page's browse dialog (ADR-0084): a searchable list of one section on the left,
 * the real docs page on the right. Pages are loaded on demand from app/(docs); the URL
 * carries ?doc= so a link to an open dialog can be shared.
 */

const cache = new Map<string, React.LazyExoticComponent<React.ComponentType>>();
function pageFor(href: string) {
  let C = cache.get(href);
  if (!C) {
    C = React.lazy(() => import(`../../app/(docs)${href}/page`));
    cache.set(href, C);
  }
  return C;
}

class PageBoundary extends React.Component<{ href: string; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="text-body-sm text-text-secondary">
        This page could not be shown here.{' '}
        <Link href={this.props.href} className="text-text-link hover:underline">
          Open Page
        </Link>
      </p>
    );
  }
}

const Ctx = React.createContext<(scope: Scope, href: string) => void>(() => {});
export const useBrowse = () => React.useContext(Ctx);

export function DocsBrowserProvider({ scopes, children }: { scopes: Scope[]; children: React.ReactNode }) {
  const [scope, setScope] = React.useState<Scope | null>(null);
  const [href, setHref] = React.useState<string | null>(null);
  const [q, setQ] = React.useState('');
  const paneRef = React.useRef<HTMLDivElement>(null);

  const setUrl = (doc: string | null) => {
    const url = new URL(window.location.href);
    if (doc) url.searchParams.set('doc', doc);
    else url.searchParams.delete('doc');
    window.history.replaceState(null, '', url);
  };

  const open = React.useCallback((s: Scope, h: string) => {
    setScope(s);
    setHref(h);
    setQ('');
    setUrl(h);
  }, []);

  // Reopen from a shared ?doc= link.
  React.useEffect(() => {
    const doc = new URLSearchParams(window.location.search).get('doc');
    if (!doc) return;
    const s = scopes.find((x) => x.groups.some((g) => g.items.some((i) => i.href === doc)));
    if (s) open(s, doc);
  }, [scopes, open]);

  const close = () => {
    setScope(null);
    setUrl(null);
  };

  const pick = (h: string) => {
    setHref(h);
    setUrl(h);
    paneRef.current?.scrollTo({ top: 0 });
  };

  const s = q.trim().toLowerCase();
  const groups = (scope?.groups ?? [])
    .map((g) => ({ ...g, items: g.items.filter((i) => !s || i.label.toLowerCase().includes(s)) }))
    .filter((g) => g.items.length > 0);
  const flat = groups.flatMap((g) => g.items);
  const current = scope?.groups.flatMap((g) => g.items).find((i) => i.href === href);
  const Page = href ? pageFor(href) : null;

  return (
    <Ctx.Provider value={open}>
      {children}
      <Dialog
        open={scope != null}
        onClose={close}
        maxWidth={false}
        // Below the drawer layer, so a demo drawer or modal opened from a page shows on top.
        sx={{ zIndex: (t) => t.zIndex.drawer - 10 }}
        PaperProps={{
          className: '!m-0 !flex !h-[min(860px,calc(100vh-48px))] !w-[min(1240px,calc(100vw-48px))] !max-w-none !flex-row !overflow-hidden !rounded-xl',
        }}
      >
        <aside className="flex w-[248px] shrink-0 flex-col border-r border-border-subtle bg-subtle">
          <div className="px-4 pb-3 pt-4">
            <div className="mb-3 text-body-strong text-text-primary">{scope?.title}</div>
            <label className="flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5">
              <SearchOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && flat[0]) pick(flat[0].href);
                }}
                placeholder={`Search ${scope?.title ?? ''}`}
                aria-label={`Search ${scope?.title ?? ''}`}
                className="w-full bg-transparent text-body-sm text-text-primary !outline-none placeholder:text-text-tertiary"
              />
            </label>
          </div>
          <nav className="ds-scroll flex-1 overflow-y-auto px-2 pb-4" aria-label={scope?.title}>
            {groups.length === 0 && <p className="px-2 py-4 text-body-sm text-text-tertiary">No Matches</p>}
            {groups.map((g) => (
              <div key={g.title} className="mb-4">
                {(scope?.groups.length ?? 0) > 1 && (
                  <div className="mb-1 px-2 font-mono text-caption text-text-tertiary">{g.title.toLowerCase()}</div>
                )}
                {g.items.map((i) => (
                  <button
                    key={i.href}
                    type="button"
                    onClick={() => pick(i.href)}
                    aria-current={i.href === href ? 'page' : undefined}
                    className={`block w-full rounded-md px-2 py-1 text-left text-body-sm transition-colors ${
                      i.href === href
                        ? 'bg-surface font-emphasis-soft text-text-primary shadow-xs'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {i.label}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle px-4">
            <span className="font-mono text-caption text-text-tertiary">{current?.href}</span>
            <div className="flex items-center gap-1">
              {href && (
                <Link
                  href={href}
                  aria-label="Open as a Page"
                  title="Open as a Page"
                  className="grid h-8 w-8 place-items-center rounded-md text-icon-subtle hover:bg-surface-hover"
                >
                  <OpenInNewOutlined sx={{ fontSize: 18 }} />
                </Link>
              )}
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-md text-icon-subtle hover:bg-surface-hover"
              >
                <CloseOutlined sx={{ fontSize: 18 }} />
              </button>
            </div>
          </div>
          <div ref={paneRef} className="ds-scroll min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[760px] px-8 py-10">
              {Page && href && (
                <PageBoundary key={href} href={href}>
                  <React.Suspense
                    fallback={<div className="h-10 w-48 animate-pulse rounded-md bg-sunken" aria-label="Loading" />}
                  >
                    <Page />
                  </React.Suspense>
                </PageBoundary>
              )}
            </div>
          </div>
        </div>
      </Dialog>
    </Ctx.Provider>
  );
}

/** An index link that opens the browse dialog; middle-click and ⌘-click still open the page. */
export function BrowseLink({ scope, item }: { scope: Scope; item: NavItem }) {
  const open = useBrowse();
  return (
    <Link
      href={item.href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        open(scope, item.href);
      }}
      className="group -mx-2 flex items-center justify-between rounded-md px-2 py-1.5 text-body-sm text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
    >
      {item.label}
      <span className="text-text-tertiary opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true">
        →
      </span>
    </Link>
  );
}
