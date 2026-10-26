'use client';

import * as React from 'react';
import MuiDialog from '@mui/material/Dialog';
import CloseIcon from '@mui/icons-material/Close';
import PersonOutline from '@mui/icons-material/PersonOutline';
import ContrastOutlined from '@mui/icons-material/ContrastOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import { Avatar, Button, InfoBanner, Input, NavList, Radio } from '@ds/components';
import { DEFAULT_BRANDING, getBranding, type Branding } from '@/data/branding';
import { DashboardScreen } from './settings/BrandingSettingsPage';

/** The signed-in user's editable profile. */
export interface AccountUser {
  name: string;
  email: string;
  firstName: string;
  lastName: string;
  username: string;
  jobTitle: string;
  department: string;
  location?: string;
}

export type SettingsSection = 'profile' | 'appearance';

const NAV: { id: SettingsSection; label: string; icon: React.ReactNode }[] = [
  { id: 'profile', label: 'Profile', icon: <PersonOutline sx={{ fontSize: 18 }} /> },
  { id: 'appearance', label: 'Theme', icon: <ContrastOutlined sx={{ fontSize: 18 }} /> },
];

export function AccountSettingsModal({
  open,
  onClose,
  user,
  initialSection = 'profile',
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  user: AccountUser;
  initialSection?: SettingsSection;
  onSave?: (user: AccountUser) => void;
}) {
  const [section, setSection] = React.useState<SettingsSection>(initialSection);
  const [form, setForm] = React.useState<AccountUser>(user);
  const [theme, setTheme] = React.useState<'light' | 'dark' | 'system'>('system');

  React.useEffect(() => {
    if (open) {
      setSection(initialSection);
      setForm(user);
    }
  }, [open, initialSection, user]);

  const dirty = JSON.stringify(form) !== JSON.stringify(user);
  const set = (k: keyof AccountUser) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  // A light shadow under the header once the content has scrolled under it — none at rest.
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => setScrolled(false), [section, open]);

  return (
    <MuiDialog
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { width: 1080, maxWidth: '94vw', height: 640, maxHeight: '90vh', borderRadius: 'var(--ds-radius-xl)', overflow: 'hidden' } }}
    >
      <div className="flex h-full min-h-0">
        {/* nav pane */}
        <aside className="flex w-[224px] shrink-0 flex-col border-r border-border bg-subtle/50 p-3">
          <NavList
            ariaLabel="Settings sections"
            items={NAV.map((n) => ({ id: n.id, label: n.label, icon: n.icon }))}
            value={section}
            onChange={(id) => setSection(id as SettingsSection)}
          />
        </aside>

        {/* main pane */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Fixed header: the section's title and the close; only the content below scrolls.
              No rule under it — the settings pane reads as one surface with the rail; a light
              shadow appears only while content sits beneath it. */}
          <header
            className={`relative z-10 flex shrink-0 items-center justify-between gap-4 bg-surface px-8 pb-2 pt-5 transition-shadow duration-150 ${
              scrolled ? 'shadow-sm' : ''
            }`}
          >
            <h2 className="text-h5 text-text-primary">{NAV.find((n) => n.id === section)?.label}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 grid h-8 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover"
            >
              <CloseIcon sx={{ fontSize: 20 }} />
            </button>
          </header>

          <div
            className="ds-scroll min-h-0 flex-1 overflow-y-auto px-8 pb-6 pt-3"
            onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
          >
            {section === 'profile' ? (
              <ProfileSection user={user} form={form} set={set} dirty={dirty} onReset={() => setForm(user)} onSave={() => onSave?.(form)} />
            ) : (
              <AppearanceSection theme={theme} onTheme={setTheme} />
            )}
          </div>
        </div>
      </div>
    </MuiDialog>
  );
}

function SettingsGroup({ title, description, children, divider = true }: { title: string; description: string; children: React.ReactNode; divider?: boolean }) {
  return (
    <div className={['grid gap-x-16 gap-y-4 py-6 md:grid-cols-[minmax(0,200px)_minmax(0,1fr)]', divider ? 'border-b border-border' : ''].join(' ')}>
      <div>
        <h3 className="text-body-strong text-text-primary">{title}</h3>
        <p className="mt-1 text-body-sm leading-5 text-text-secondary">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ProfileSection({
  user,
  form,
  set,
  dirty,
  onReset,
  onSave,
}: {
  user: AccountUser;
  form: AccountUser;
  set: (k: keyof AccountUser) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  dirty: boolean;
  onReset: () => void;
  onSave: () => void;
}) {
  return (
    <>

      {/* identity banner */}
      <div className="mb-6 flex items-center gap-3 rounded-xl border border-border bg-subtle px-4 py-3">
        <Avatar name={user.name} initials={user.name.trim().charAt(0).toUpperCase()} size="md" kind="person" />
        <div className="min-w-0">
          <div className="truncate text-h5 text-text-primary">{user.name}</div>
          <div className="truncate text-body-sm text-text-secondary">
            {[user.email, user.jobTitle, user.department].filter(Boolean).join(' · ')}
          </div>
        </div>
      </div>

      {/* heading + actions */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h5 text-text-primary">Basic Information</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReset}
            disabled={!dirty}
            aria-label="Reset Changes"
            title="Reset Changes"
            className="grid h-8 w-8 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary disabled:pointer-events-none disabled:opacity-40"
          >
            <RestartAltOutlined sx={{ fontSize: 18 }} />
          </button>
          <Button size="xs" disabled={!dirty} onClick={onSave}>Save</Button>
        </div>
      </div>

      {/* One note for every locked field, instead of an info icon on each. */}
      <InfoBanner
        className="mt-3"
        tone="info"
        description="First and last name are editable. All other profile attributes are managed by your organization's administrator."
      />

      <SettingsGroup title="Personal Information" description="Basic identity details visible across the platform.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="First Name" required value={form.firstName} onChange={set('firstName')} />
          <Input label="Last Name" required value={form.lastName} onChange={set('lastName')} />
          {/* The rest come from the identity source; only the name is the user's own to edit. */}
          <Input label="Username" readOnly value={form.username} />
          <Input label="Email" type="email" readOnly value={form.email} />
        </div>
      </SettingsGroup>

      <SettingsGroup title="Organization" description="Placement within the company's reporting and access hierarchy.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Job Title" readOnly value={form.jobTitle} />
          <Input label="Department" readOnly value={form.department} />
        </div>
      </SettingsGroup>

      <SettingsGroup title="Location" description="Used for regional access policies and localized scheduling." divider={false}>
        <Input label="Location" readOnly placeholder="Not set" value={form.location ?? ''} />
      </SettingsGroup>
    </>
  );
}

type ThemeChoice = 'light' | 'dark' | 'system';

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

function AppearanceSection({ theme, onTheme }: { theme: ThemeChoice; onTheme: (t: ThemeChoice) => void }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {THEMES.map((opt) => {
        const selected = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onTheme(opt.id)}
            className={[
              'group flex flex-col rounded-xl border bg-surface p-2 text-left',
              'transition-[border-color,box-shadow,transform] duration-200 ease-out',
              'outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
              selected
                ? 'border-brand shadow-[0_0_0_1px_var(--ds-color-brand-primary)]'
                : 'border-border hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md',
            ].join(' ')}
          >
            <ThemePreview id={opt.id} />
            {/* The DS radio, mark then name; the card itself is the control. */}
            <span className="px-1.5 pb-1 pt-3">
              <Radio
                checked={selected}
                presentational
                label={<span className="text-body-sm-strong text-text-primary">{opt.label}</span>}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Stage inset around the dashboard window: left, right and top alike. */
const STAGE_INSET = 16;
const DASHBOARD_WIDTH = 640;
// Illustration-only stages (no theme palette in the DS for this yet). Each sits clearly apart
// from its window: a cool grey behind the white light window, a mid grey behind the near-black
// dark one, both a soft top-to-bottom gradient for depth.
const LIGHT_STAGE = 'bg-gradient-to-b from-[#E4E9F0] to-[#D3DAE4]';
const DARK_STAGE = 'bg-gradient-to-b from-[#52525B] to-[#3F3F46]';

/**
 * The chosen theme on the console itself: the Branding preview's dashboard (DashboardScreen,
 * with the tenant's own mark), drawn at full size and scaled so it sits centred on a rounded
 * stage — the same inset left, right and top — running off the bottom. System is split down
 * the middle: light on the left, dark on the right.
 */
function ThemePreview({ id }: { id: ThemeChoice }) {
  // Branding lives in this browser's storage — read after mount.
  const [branding, setBranding] = React.useState<Branding>(DEFAULT_BRANDING);
  React.useEffect(() => setBranding(getBranding()), []);
  // The stage's width sets the scale, so the window keeps an even inset at any modal width.
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(0.34);
  React.useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = () => setScale(Math.max(0.1, (el.clientWidth - 2 * STAGE_INSET) / DASHBOARD_WIDTH));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={stageRef}
      aria-hidden
      className={[
        'pointer-events-none relative h-[140px] overflow-hidden rounded-lg',
        // The dark stage is a shade below the sidebar, so the window's own rail stays visible on it.
        id === 'dark' ? DARK_STAGE : LIGHT_STAGE,
      ].join(' ')}
    >
      {id === 'system' ? (
        <>
          <ScaledDashboard branding={branding} tone="light" scale={scale} />
          {/* The dark half: its own stage and window, clipped to the right of the centre line. */}
          <div className={`absolute inset-0 [clip-path:inset(0_0_0_50%)] ${DARK_STAGE}`}>
            <ScaledDashboard branding={branding} tone="dark" scale={scale} />
          </div>
        </>
      ) : (
        <ScaledDashboard branding={branding} tone={id} scale={scale} />
      )}
    </div>
  );
}

/** The dashboard at its real size, scaled to the stage so its proportions match Branding. */
function ScaledDashboard({ branding, tone, scale }: { branding: Branding; tone: 'light' | 'dark'; scale: number }) {
  return (
    <div
      className={[
        'absolute flex origin-top-left flex-col overflow-hidden rounded-2xl border',
        tone === 'dark' ? 'border-white/10 shadow-xl' : 'border-border shadow-lg',
      ].join(' ')}
      style={{ left: STAGE_INSET, top: STAGE_INSET, width: DASHBOARD_WIDTH, height: 440, transform: `scale(${scale})` }}
    >
      {/* A window title bar with the three traffic lights, so the dashboard reads as an app window. */}
      <div
        className={`flex h-10 shrink-0 items-center gap-2.5 border-b px-4 ${
          tone === 'dark' ? 'border-white/[0.08] bg-[#1C1C1F]' : 'border-border-subtle bg-[#EEF1F5]'
        }`}
      >
        {/* Illustration-only macOS colors. */}
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
          <span key={c} className="h-3.5 w-3.5 rounded-pill" style={{ background: c }} />
        ))}
      </div>
      {/* Rail collapsed, so the small preview is mostly the page the theme paints. */}
      <DashboardScreen branding={branding} tone={tone} collapsed />
    </div>
  );
}

export default AccountSettingsModal;
