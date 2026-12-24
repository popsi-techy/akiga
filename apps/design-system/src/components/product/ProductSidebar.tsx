'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { navForPersona, flattenLeaves, isNavParent, type IgaNavLeaf, type IgaNavParent } from '@/lib/iga-navigation';
import { usePersona } from '@/lib/persona';
import { useSidebar } from '@/lib/sidebar';
import { Tooltip } from '@ds/components';
import { BrandMark, useBranding } from './BrandMark';
import { applyFavicon, faviconSrc } from '@/data/branding';
import { EmailTemplateNav } from './email-templates/EmailTemplateNav';

const RAIL_COLLAPSED_PX = 72;

/**
 * ProductSidebar — the IGA product's dark navigation rail (#1E2C38). White-on-dark
 * is high-contrast (AA); the active item gets a subtle lighter fill. Nav is chosen
 * by persona. Groups are accordions when the rail is expanded. A group with its own page is a link
 * with a separate arrow for its list (PDR-0019). When the rail is
 * collapsed to icons, groups reveal their children in a hover flyout instead.
 */
export default function ProductSidebar() {
  const pathname = usePathname();
  const { persona } = usePersona();
  const { collapsed, toggle } = useSidebar();
  // `[` toggles the navigation, as in Linear, except while typing in a field.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);
  const branding = useBranding();
  // The tab icon follows branding, like the logo does.
  const tabIcon = faviconSrc(branding);
  React.useEffect(() => applyFavicon(tabIcon), [tabIcon]);
  const navigation = navForPersona[persona];

  const groupHrefs = navigation.sections.flatMap((s) => s.items.flatMap((e) => (isNavParent(e) && e.href ? [e.href] : [])));
  const activeHref = [...flattenLeaves(navigation).map((l) => l.href), ...groupHrefs]
    .filter((href) => pathname === href || pathname.startsWith(href + '/'))
    .sort((a, b) => b.length - a.length)[0];

  // Single-open accordion: the group holding the active route is open by default;
  // opening another collapses the previous. Resets to the active group on navigation
  // so deep links / child clicks land with the right group open.
  const activeParentId = React.useMemo(() => {
    for (const section of navigation.sections)
      for (const entry of section.items)
        if (isNavParent(entry) && activeHref && (entry.href === activeHref || entry.children.some((c) => c.href === activeHref))) return entry.id;
    return null;
  }, [navigation, activeHref]);
  const [openId, setOpenId] = React.useState<string | null | undefined>(undefined);
  React.useEffect(() => setOpenId(undefined), [activeHref]);
  const resolvedOpenId = openId === undefined ? activeParentId : openId;
  const groupOpen = (p: IgaNavParent) => resolvedOpenId === p.id;
  const toggleGroup = (id: string) => setOpenId((prev) => ((prev === undefined ? activeParentId : prev) === id ? null : id));

  // Collapsed-rail flyout (child submenu), positioned relative to the hovered icon.
  const [flyout, setFlyout] = React.useState<{ id: string; top: number } | null>(null);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout>>();
  const openFlyout = (id: string, top: number) => {
    clearTimeout(closeTimer.current);
    setFlyout({ id, top });
  };
  const scheduleClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setFlyout(null), 120);
  };

  // Every nav label is the 13px medium role — one weight, active or not; the active row is told
  // apart by its fill and full-white ink, not by getting bolder.
  const railBase = 'flex items-center gap-3 rounded-md text-body-sm-medium transition-colors';
  const activeCls = 'bg-white/10 text-white';
  const inactiveCls = 'text-white/70 hover:bg-white/5 hover:text-white';

  /** A leaf link on the dark rail. `sub` indents it beneath an expanded group. */
  const LeafLink = ({ leaf, sub = false, compact = false }: { leaf: IgaNavLeaf; sub?: boolean; compact?: boolean }) => {
    const Icon = leaf.icon;
    const active = leaf.href === activeHref;
    const py = collapsed ? 'py-2' : sub ? 'py-2' : compact ? 'py-1.5' : 'py-2';
    return (
      <Link
        href={leaf.href}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? leaf.label : undefined}
        className={[railBase, py, collapsed ? 'justify-center px-0' : sub ? 'pl-11 pr-2' : 'px-3', active ? activeCls : inactiveCls].join(' ')}
      >
        <span className="relative flex shrink-0">
          <Icon sx={{ fontSize: collapsed ? 19 : sub ? 16 : 18 }} />
          {collapsed && leaf.badge != null && (
            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-brand ring-2 ring-[color:var(--ds-color-background-sidebar)]" />
          )}
        </span>
        {!collapsed && (
          <>
            <span className="flex-1 truncate">{leaf.label}</span>
            {leaf.badge != null && (
              <span className="rounded-pill bg-brand px-1.5 py-0.5 text-micro text-brand-on">{leaf.badge}</span>
            )}
          </>
        )}
      </Link>
    );
  };

  /** A collapsible group. Accordion when expanded; icon + hover flyout when collapsed. */
  const GroupBlock = ({ parent }: { parent: IgaNavParent }) => {
    const Icon = parent.icon;
    const onOwnPage = parent.href != null && parent.href === activeHref;
    const hasActive = onOwnPage || parent.children.some((c) => c.href === activeHref);

    if (collapsed) {
      const rail = {
        'aria-label': parent.label,
        title: parent.label,
        onFocus: (e: React.FocusEvent<HTMLElement>) => openFlyout(parent.id, e.currentTarget.getBoundingClientRect().top),
        onBlur: scheduleClose,
        className: [railBase, 'w-full justify-center px-0 py-2', hasActive ? activeCls : inactiveCls].join(' '),
      };
      return (
        <li className="relative" onMouseEnter={(e) => openFlyout(parent.id, e.currentTarget.getBoundingClientRect().top)} onMouseLeave={scheduleClose}>
          {parent.href ? (
            <Link href={parent.href} aria-current={onOwnPage ? 'page' : undefined} onClick={() => setFlyout(null)} {...rail}>
              <Icon sx={{ fontSize: 19 }} />
            </Link>
          ) : (
            <button type="button" {...rail}>
              <Icon sx={{ fontSize: 19 }} />
            </button>
          )}
          {flyout?.id === parent.id && (
            <div
              // The sidebar's own navy: the flyout is the rail's group shown sideways, not a menu on the page.
              style={{ top: flyout.top, left: RAIL_COLLAPSED_PX, zIndex: 60, background: 'var(--ds-color-background-sidebar)' }}
              onMouseEnter={() => openFlyout(parent.id, flyout.top)}
              onMouseLeave={scheduleClose}
              className="fixed ml-1 w-[212px] rounded-lg border border-white/10 p-1.5 shadow-lg"
            >
              <div className="px-2 pb-1 pt-1 text-micro uppercase tracking-[0.08em] text-white/50">{parent.label}</div>
              <ul className="flex flex-col">
                {parent.children.map((child) => {
                  const ChildIcon = child.icon;
                  const active = child.href === activeHref;
                  return (
                    <li key={child.id}>
                      <Link
                        href={child.href}
                        onClick={() => setFlyout(null)}
                        className={[
                          'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-body-sm-medium transition-colors',
                          active ? activeCls : inactiveCls,
                        ].join(' ')}
                      >
                        <ChildIcon sx={{ fontSize: 16 }} />
                        <span className="truncate">{child.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </li>
      );
    }

    const isOpen = groupOpen(parent);
    const name = (
      <>
        <span className="flex shrink-0">
          <Icon sx={{ fontSize: 18 }} />
        </span>
        <span className="flex-1 truncate text-left">{parent.label}</span>
      </>
    );
    const arrow = <ExpandMore sx={{ fontSize: 16 }} className={['shrink-0 transition-transform duration-150', isOpen ? 'rotate-180' : ''].join(' ')} />;
    return (
      <li>
        {parent.href ? (
          // One row, two targets: the name opens the group's page, the arrow its list.
          <div className={['flex items-center rounded-md transition-colors', onOwnPage ? activeCls : hasActive ? 'text-white hover:bg-white/5' : inactiveCls].join(' ')}>
            <Link href={parent.href} aria-current={onOwnPage ? 'page' : undefined} className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1.5 pl-3 text-body-sm-medium">
              {name}
            </Link>
            <button
              type="button"
              onClick={() => toggleGroup(parent.id)}
              aria-expanded={isOpen}
              aria-label={`${isOpen ? 'Hide' : 'Show'} ${parent.label} Pages`}
              className="mr-1 grid h-6 w-7 shrink-0 place-items-center rounded-md p-0 text-inherit transition-colors hover:bg-white/10"
            >
              {arrow}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => toggleGroup(parent.id)}
            aria-expanded={isOpen}
            className={['flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-body-sm-medium transition-colors', hasActive ? 'text-white' : inactiveCls].join(' ')}
          >
            {name}
            {arrow}
          </button>
        )}
        {isOpen && (
          <ul className="mt-0.5 flex flex-col gap-0.5">
            {parent.children.map((child) => (
              <li key={child.id}>
                <LeafLink leaf={child} sub />
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <aside
      className={['group fixed left-0 top-0 z-raised flex h-screen flex-col transition-[width] duration-300 ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none', collapsed ? 'w-[72px]' : 'w-[240px]'].join(' ')}
      style={{ background: 'var(--ds-color-background-sidebar)' }}
      aria-label="IGA Navigation"
    >
      {/* Brand */}
      <Link href="/" className={['flex h-[var(--ds-layout-topbarHeight)] shrink-0 items-center gap-2.5', collapsed ? 'justify-center px-0' : 'px-5'].join(' ')}>
        {/* The tenant's own logo and monogram, from System Settings → Branding. */}
        <BrandMark branding={branding} collapsed={collapsed} />
      </Link>

      {/* Collapse / expand toggle: a small chevron straddling the right edge, just below the top bar.
          Revealed on hover, open or collapsed (always shown on a touch screen); the chevron turns rather than swapping.
          `[` toggles it from anywhere outside a field. */}
      <Tooltip
        placement="right"
        title={
          <span className="flex items-center gap-2">
            {collapsed ? 'Expand Navigation' : 'Collapse Navigation'}
            <kbd className="rounded-sm border border-white/20 bg-white/10 px-1.5 font-sans text-micro leading-4 text-white/80">[</kbd>
          </span>
        }
      >
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Expand Navigation' : 'Collapse Navigation'}
          aria-keyshortcuts="["
          className={[
            'absolute right-0 top-[60px] z-raised grid h-7 w-7 translate-x-1/2 place-items-center rounded-full p-0',
            // Half on the navy, half on the page: a defined outline keeps the white disc legible over the page.
            'border border-border-strong bg-surface text-text-secondary shadow-[0_1px_2px_rgba(9,30,66,0.12),0_2px_6px_rgba(9,30,66,0.10)]',
            'transition-[opacity,transform,box-shadow,color] duration-200 ease-out',
            'hover:scale-110 hover:text-text-primary hover:shadow-md active:scale-95',
            'focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
            'scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100',
          ].join(' ')}
        >
          <ChevronLeft
            sx={{ fontSize: 18 }}
            className={['transition-transform duration-300 ease-[cubic-bezier(.32,.72,0,1)]', collapsed ? 'rotate-180' : ''].join(' ')}
          />
        </button>
      </Tooltip>

      {/* The scrollbar starts below the collapse toggle, which sits on the same edge. */}
      <nav data-scrollbar="inverse" data-scrollbar-top="36" className="ds-scroll flex-1 overflow-y-auto px-2 pb-6">
        {/* The email console's one destination is the template list, so the list is the nav.
            Collapsed to icons, the rail keeps the single Email Templates link instead. */}
        {persona === 'emailTemplate' && !collapsed ? (
          <div>
            <React.Suspense fallback={null}>
              <EmailTemplateNav />
            </React.Suspense>
          </div>
        ) : navigation.sections.map((section, si) => (
          <div key={section.title ?? `s${si}`} className={['mb-2', section.title ? 'mt-3' : ''].join(' ')}>
            {section.divider && <div className="mx-3 mb-3 mt-1 border-t border-white/10" />}
            {section.title && (
              <div className={['pb-1 pt-1 text-micro uppercase tracking-[0.08em] text-white/50', collapsed ? 'sr-only' : 'px-3'].join(' ')}>
                {section.title}
              </div>
            )}
            <ul className="flex flex-col gap-0.5">
              {section.items.map((entry) =>
                isNavParent(entry) ? <GroupBlock key={entry.id} parent={entry} /> : (
                  <li key={entry.id}>
                    <LeafLink leaf={entry} compact />
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </nav>

      {/* Pinned footer — light divider, always at the bottom of the rail. */}
      {navigation.footer.length > 0 && (
        <div className="shrink-0 border-t border-white/10 px-2 py-3">
          <ul className="flex flex-col gap-0.5">
            {navigation.footer.map((leaf) => (
              <li key={leaf.id}>
                <LeafLink leaf={leaf} compact />
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
