'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavigateNextOutlined from '@mui/icons-material/NavigateNextOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import ContrastOutlined from '@mui/icons-material/ContrastOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import { navForPersona, isNavParent, type IgaPersonaNav, type IgaNavLeaf, type IgaNavParent } from '@/lib/iga-navigation';
import { usePersona } from '@/lib/persona';
import { useBreadcrumbOverride } from '@/lib/breadcrumb';
import { Avatar, useToast } from '@ds/components';
import { CURRENT_ACCOUNT as ACCOUNT } from '@/data/current-account';
import { ConsoleSwitcher } from './ConsoleSwitcher';
import { NotificationsBell } from './NotificationsPanel';
import { AccountSettingsModal, type SettingsSection } from './AccountSettingsModal';

const titleCase = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

type Crumb = { label: string; href?: string };

/** What a crumb can stand for: a page in the sidebar, or a group that has its own page. */
type NavPage = Pick<IgaNavLeaf, 'label' | 'href' | 'icon'>;

/** Longest-prefix match of the path against every page, remembering the owning group. */
function matchNav(pathname: string, navigation: IgaPersonaNav): { parent?: IgaNavParent; item: NavPage } | null {
  let best: { parent?: IgaNavParent; item: NavPage } | null = null;
  const consider = (item: NavPage, parent?: IgaNavParent) => {
    if (pathname === item.href || pathname.startsWith(item.href + '/')) {
      if (!best || item.href.length > best.item.href.length) best = { parent, item };
    }
  };
  for (const section of navigation.sections) {
    for (const entry of section.items) {
      if (isNavParent(entry)) {
        if (entry.href) consider({ label: entry.label, href: entry.href, icon: entry.icon });
        entry.children.forEach((child) => consider(child, entry));
      }
      else consider(entry);
    }
  }
  navigation.footer.forEach((leaf) => consider(leaf));
  return best;
}

function useCrumbs(pathname: string, navigation: IgaPersonaNav): Crumb[] {
  const match = matchNav(pathname, navigation);
  if (!match) {
    const parts = pathname.split('/').filter(Boolean);
    const moduleId = parts[1] ?? 'dashboard';
    const label = titleCase(moduleId);
    const hasDetail = parts.length > 2;
    const crumbs: Crumb[] = [{ label, href: hasDetail ? `/iga/${moduleId}` : undefined }];
    if (hasDetail) crumbs.push({ label: 'Details' });
    return crumbs;
  }
  const { parent, item } = match;
  const rest = pathname.slice(item.href.length).split('/').filter(Boolean);
  const hasDetail = rest.length > 0;
  const crumbs: Crumb[] = [];
  if (parent) crumbs.push({ label: parent.label, href: parent.href });
  crumbs.push({ label: item.label, href: hasDetail ? item.href : undefined });
  if (hasDetail) crumbs.push({ label: 'Details' });
  return crumbs;
}

/** The sidebar icon of the section or page the breadcrumb starts with. */
function sectionIcon(pathname: string, navigation: IgaPersonaNav, firstLabel?: string) {
  const match = matchNav(pathname, navigation);
  if (!match) return null;
  // A page can set its own trail that starts at the page instead of its group.
  return match.parent && match.item.label !== firstLabel ? match.parent.icon : match.item.icon;
}

export default function ProductTopbar() {
  const pathname = usePathname();
  const { persona } = usePersona();
  const toast = useToast();
  const override = useBreadcrumbOverride();
  const defaultCrumbs = useCrumbs(pathname, navForPersona[persona]);
  const crumbs = override ?? defaultCrumbs;
  const SectionIcon = sectionIcon(pathname, navForPersona[persona], crumbs[0]?.label);

  const [acctAnchor, setAcctAnchor] = React.useState<HTMLElement | null>(null);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [settingsSection, setSettingsSection] = React.useState<SettingsSection>('profile');

  // The page scrolls under the bar, in the element after it. The bar lifts off only while something is beneath it.
  const barRef = React.useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const page = barRef.current?.nextElementSibling;
    if (!page) return;
    const update = () => setScrolled(page.scrollTop > 0);
    update();
    page.addEventListener('scroll', update, { passive: true });
    return () => page.removeEventListener('scroll', update);
  }, [pathname]);

  const openSettings = (section: SettingsSection) => {
    setSettingsSection(section);
    setSettingsOpen(true);
    setAcctAnchor(null);
  };

  return (
    <header
      ref={barRef}
      className={[
        'sticky top-0 z-sticky flex h-[var(--ds-layout-topbarHeight)] shrink-0 items-center justify-between gap-6 border-b border-border bg-canvas ds-gutter-x',
        // The shadow is its own layer, so it can be softer than the token and fade in.
        "after:pointer-events-none after:absolute after:inset-0 after:shadow-md after:transition-opacity after:content-['']",
        scrolled ? 'after:opacity-75' : 'after:opacity-0',
      ].join(' ')}
    >
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-body-medium">
        {SectionIcon && <SectionIcon sx={{ fontSize: 18, color: 'var(--ds-color-icon-default)' }} />}
        {crumbs.map((c, i) => (
          <React.Fragment key={i}>
            {i > 0 && <NavigateNextOutlined sx={{ fontSize: 18, color: 'var(--ds-color-text-disabled)' }} />}
            {c.href ? (
              <Link href={c.href} className="shrink-0 text-text-secondary hover:text-text-primary hover:underline">
                {c.label}
              </Link>
            ) : i < crumbs.length - 1 ? (
              // A sidebar group without its own page: a step on the way, so it is grey like the links.
              <span className="shrink-0 text-text-secondary">{c.label}</span>
            ) : (
              <span aria-current="page" title={c.label} className="truncate text-text-primary">{c.label}</span>
            )}
          </React.Fragment>
        ))}
      </nav>

      <div className="flex shrink-0 items-center gap-4">
        <NotificationsBell />
        <ConsoleSwitcher />

        {/* Account menu */}
        <button
          type="button"
          aria-label="Account Menu"
          aria-haspopup="menu"
          aria-expanded={Boolean(acctAnchor)}
          onClick={(e) => setAcctAnchor(e.currentTarget)}
          className="grid place-items-center rounded-full p-0 focus-visible:rounded-full"
        >
          <Avatar name={ACCOUNT.name} initials={ACCOUNT.name.trim().charAt(0).toUpperCase()} size="sm" kind="person" />
        </button>
        <Menu
          anchorEl={acctAnchor}
          open={Boolean(acctAnchor)}
          onClose={() => setAcctAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          MenuListProps={{ sx: { py: 0.5 } }}
          PaperProps={{ sx: { mt: 1, width: 264, borderRadius: 'var(--ds-radius-lg)', border: '1px solid var(--ds-color-border-default)', boxShadow: 'var(--ds-elevation-lg)' } }}
        >
          {/* identity header */}
          <div className="flex items-center gap-2.5 px-3 pb-2.5 pt-1.5">
            <Avatar name={ACCOUNT.name} initials={ACCOUNT.name.trim().charAt(0).toUpperCase()} size="md" kind="person" />
            <div className="min-w-0">
              <div className="truncate text-body-sm-strong text-text-primary">{ACCOUNT.name}</div>
              <div className="truncate text-caption text-text-secondary">{ACCOUNT.email}</div>
            </div>
          </div>
          <Divider sx={{ borderColor: 'var(--ds-color-border-default)' }} />
          <MenuItem onClick={() => openSettings('profile')} sx={{ borderRadius: 'var(--ds-radius-md)', mx: 0.5, mt: 0.5, my: 0.25, py: 0.9, gap: 1.25 }}>
            <PersonOutline sx={{ fontSize: 19, color: 'var(--ds-color-icon-default)' }} />
            <span className="text-body-sm-strong text-text-primary">Profile</span>
          </MenuItem>
          <MenuItem onClick={() => openSettings('appearance')} sx={{ borderRadius: 'var(--ds-radius-md)', mx: 0.5, my: 0.25, py: 0.9, gap: 1.25 }}>
            <ContrastOutlined sx={{ fontSize: 19, color: 'var(--ds-color-icon-default)' }} />
            <span className="text-body-sm-strong text-text-primary">Theme</span>
          </MenuItem>
          <Divider sx={{ borderColor: 'var(--ds-color-border-default)', my: 0.5 }} />
          <MenuItem
            onClick={async () => {
              setAcctAnchor(null);
              // Clears the HttpOnly session cookie on the server; the gate then shows the login page.
              await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
              window.location.replace('/login');
            }}
            sx={{ borderRadius: 'var(--ds-radius-md)', mx: 0.5, mb: 0.5, my: 0.25, py: 0.9, gap: 1.25 }}
          >
            <LogoutOutlined sx={{ fontSize: 19, color: 'var(--ds-color-status-danger-fg)' }} />
            <span className="text-body-sm-strong text-[var(--ds-color-status-danger-fg)]">Log Out</span>
          </MenuItem>
        </Menu>
      </div>

      <AccountSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={ACCOUNT}
        initialSection={settingsSection}
        onSave={() => {
          setSettingsOpen(false);
          toast.success('Profile updated.');
        }}
      />
    </header>
  );
}
