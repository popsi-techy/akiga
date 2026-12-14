'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navigation } from '@/lib/navigation';
import { DocsLogo } from './line-art';
import { DocsSearch } from './DocsSearch';

function isIn(pathname: string, href: string) {
  return pathname === href || (href !== '/' && pathname.startsWith(href + '/'));
}

/**
 * The docs site's frame (ADR-0084): a quiet top bar with the mark, a centred ⌘K search
 * and the product link; a borderless side index on inner pages; content in a centred column.
 * The home page has no side index — it is a cover, not a chapter.
 */
export function DocsFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const home = pathname === '/';
  const activeHref = navigation
    .flatMap((s) => s.items.map((i) => i.href))
    // A section overview (/components) is active only on itself, not on unlisted children.
    .filter((h) => h === pathname || (h.split('/').length > 2 && isIn(pathname, h)))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-sticky grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-border-subtle bg-surface/90 px-6 backdrop-blur">
        <Link href="/" className="flex items-center gap-2 justify-self-start">
          <DocsLogo />
          <span className="text-body-strong tracking-tight text-text-primary">akiga</span>
          <span className="text-body-sm text-text-tertiary">Design</span>
        </Link>
        <DocsSearch />
        <nav className="flex items-center justify-self-end" aria-label="Product">
          <Link href="/iga/dashboard" className="text-body-sm text-text-link hover:underline">
            Product ↗
          </Link>
        </nav>
      </header>

      {home ? (
        <main>{children}</main>
      ) : (
        <div className="mx-auto flex max-w-[1180px] gap-10 px-6">
          <aside
            aria-label="Design System Navigation"
            className="ds-scroll sticky top-14 hidden h-[calc(100vh-56px)] w-[200px] shrink-0 overflow-y-auto py-8 lg:block"
          >
            {navigation.map((s) => (
              <div key={s.title} className="mb-6">
                <div className="mb-2 px-2 font-mono text-caption text-text-tertiary">{s.title}</div>
                <ul className="flex flex-col">
                  {s.items.map((i) => {
                    const active = i.href === activeHref;
                    return (
                      <li key={i.href}>
                        <Link
                          href={i.href}
                          aria-current={active ? 'page' : undefined}
                          className={`relative block rounded-md px-2 py-1 text-body-sm transition-colors ${
                            active
                              ? 'bg-sunken font-emphasis-soft text-text-primary'
                              : 'text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {i.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </aside>
          <main className="min-w-0 flex-1 py-10">
            <div className="mx-auto max-w-[760px]">{children}</div>
          </main>
        </div>
      )}
    </div>
  );
}
