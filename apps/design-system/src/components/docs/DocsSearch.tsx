'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Dialog from '@mui/material/Dialog';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { navigation } from '@/lib/navigation';

type Hit = { label: string; href: string; group: string };

const ALL: Hit[] = navigation
  .flatMap((s) =>
    s.items.map((i) => ({ label: i.label === 'Overview' ? `${s.title} Overview` : i.label, href: i.href, group: s.title })),
  )
  .filter((h, i, all) => all.findIndex((x) => x.href === h.href) === i);

/** The ⌘K pill in the docs top bar and the palette it opens. */
export function DocsSearch() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const [cursor, setCursor] = React.useState(0);
  const [isMac, setIsMac] = React.useState(true);

  React.useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hits = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = s ? ALL.filter((h) => `${h.label} ${h.group}`.toLowerCase().includes(s)) : ALL;
    return list.slice(0, 40);
  }, [q]);

  React.useEffect(() => setCursor(0), [q]);

  const go = (h?: Hit) => {
    if (!h) return;
    setOpen(false);
    setQ('');
    router.push(h.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, hits.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === 'Enter') {
      go(hits[cursor]);
    }
  };

  React.useEffect(() => {
    document.getElementById(`ds-hit-${cursor}`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-[240px] items-center gap-2 rounded-md border border-border-subtle bg-subtle px-3 py-1.5 text-body-sm text-text-tertiary transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <SearchOutlined sx={{ fontSize: 16 }} />
        Search
        <kbd className="ml-auto font-mono text-caption text-text-tertiary">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth={false}
        PaperProps={{ className: '!m-0 !w-[560px] !max-w-[calc(100vw-32px)] !rounded-lg !shadow-lg' }}
        sx={{ '& .MuiDialog-container': { alignItems: 'flex-start', paddingTop: '14vh' } }}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search Components, Foundations, Patterns"
            aria-label="Search the design system"
            className="flex-1 bg-transparent text-body text-text-primary !outline-none placeholder:text-text-tertiary"
          />
          <kbd className="font-mono text-caption text-text-tertiary">Esc</kbd>
        </div>
        <ul role="listbox" className="ds-scroll max-h-[360px] overflow-y-auto p-2">
          {hits.length === 0 && <li className="px-3 py-6 text-center text-body-sm text-text-tertiary">No Matches</li>}
          {hits.map((h, i) => (
            <li
              key={h.href}
              id={`ds-hit-${i}`}
              role="option"
              aria-selected={i === cursor}
              onMouseEnter={() => setCursor(i)}
              onClick={() => go(h)}
              className={`flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-body-sm ${
                i === cursor ? 'bg-surface-hover text-text-primary' : 'text-text-secondary'
              }`}
            >
              <span>{h.label}</span>
              <span className="font-mono text-caption text-text-tertiary">{h.group}</span>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
