'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Popover from '@mui/material/Popover';
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined';
import NotificationsNoneOutlined from '@mui/icons-material/NotificationsNoneOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import DoneAllOutlined from '@mui/icons-material/DoneAllOutlined';
import DoneOutlined from '@mui/icons-material/DoneOutlined';
import MarkEmailUnreadOutlined from '@mui/icons-material/MarkEmailUnreadOutlined';
import Close from '@mui/icons-material/Close';
import { EmptyState, IconTile, SegmentedControl, TextAction } from '@ds/components';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import { IMPORTS_HREF, IMPORT_SPECS, listImportJobs } from '@/data/import-jobs';
import { listApplications } from '@/data/directory';
import { listOobChanges, supportsOutOfBand } from '@/data/out-of-band';

type Tone = 'danger' | 'warning' | 'info' | 'success' | 'brand';

interface Notification {
  id: string;
  title: string;
  body: string;
  /** Already relative: the prototype has a fixed "now". */
  when: string;
  group: 'Today' | 'Earlier';
  icon: React.ReactNode;
  tone: Tone;
  href: string;
}

/** The admin's recent alerts: each one opens the page where it is dealt with. */
const NOTIFICATIONS: Notification[] = [
  {
    id: 'n-sod',
    title: 'SoD Policy Violation Detected',
    body: 'Jane Smith holds conflicting access: Create Vendor and Approve Payment.',
    when: '12 min ago',
    group: 'Today',
    icon: <GppMaybeOutlined />,
    tone: 'danger',
    href: '/iga/sod-policy-violations',
  },
  {
    id: 'n-provisioning',
    title: 'Provisioning Failed',
    body: 'Sofia Rossi\'s joiner run could not provision 3 roles.',
    when: '1 hr ago',
    group: 'Today',
    icon: <ErrorOutlineOutlined />,
    tone: 'danger',
    href: '/iga/automation/workflows',
  },
  {
    id: 'n-request',
    title: 'Access Request Awaiting Approval',
    body: 'Priya Sharma requested Salesforce Admin for the Q4 pipeline review.',
    when: '3 hr ago',
    group: 'Today',
    icon: <HowToRegOutlined />,
    tone: 'brand',
    href: '/iga/request-governance',
  },
  {
    id: 'n-review',
    title: 'Access Review Due in 2 Days',
    body: 'Q1 2026 Access Certification has 14 items without a decision.',
    when: '5 hr ago',
    group: 'Today',
    icon: <EventOutlined />,
    tone: 'warning',
    href: '/iga/certifications',
  },
  {
    id: 'n-orphans',
    title: 'Orphan Accounts Found',
    body: 'The Okta sync found 6 app accounts not linked to any user identity.',
    when: 'Yesterday',
    group: 'Earlier',
    icon: <LinkOffOutlined />,
    tone: 'warning',
    href: '/iga/directory/app-accounts?tab=orphans',
  },
  {
    id: 'n-external',
    title: 'External Access Ended',
    body: 'Viktor Sorel\'s access ended on Jul 31, 2026 and still needs to be revoked.',
    when: '2 days ago',
    group: 'Earlier',
    icon: <EventBusyOutlined />,
    tone: 'warning',
    href: '/iga/directory/external-identities/x-viktor',
  },
  {
    id: 'n-import',
    title: 'CSV Import Completed',
    body: '10 user identities imported; 2 rows were skipped.',
    when: '3 days ago',
    group: 'Earlier',
    icon: <UploadFileOutlined />,
    tone: 'success',
    href: '/iga/imports',
  },
];

const READ_KEY = 'akiga.notifications.read';

const ago = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  return hr < 24 ? `${hr} hr ago` : `${Math.round(hr / 24)} days ago`;
};

/**
 * Live alerts from CSV imports: one per import that has finished its background check and is
 * waiting for an administrator. Imports run in the background, so the uploader may have left
 * the page by the time one is ready.
 */
function importNotifications(): Notification[] {
  return listImportJobs()
    .filter((j) => j.status === 'review')
    .map((j) => ({
      id: `n-import-${j.id}`,
      title: 'Import Awaiting Review',
      body: `${j.fileName}: ${j.rowCount} row${j.rowCount === 1 ? '' : 's'} of ${IMPORT_SPECS[j.type].label} checked and waiting for your approval.`,
      when: ago(j.checkedAt),
      group: Date.now() - Date.parse(j.checkedAt) < 86_400_000 ? ('Today' as const) : ('Earlier' as const),
      icon: <UploadFileOutlined />,
      tone: 'warning' as const,
      href: `${IMPORTS_HREF}/${j.id}`,
    }));
}

/**
 * One alert for every change made directly in an application and still undecided: how many,
 * where most of them are, and a link to Out-of-Band Changes. Read once —
 * changes only arrive with a sync.
 */
function outOfBandNotifications(): Notification[] {
  const apps = listApplications()
    .filter((a) => a.externalProvisioning === 'enabled' && supportsOutOfBand(a.id))
    .map((a) => {
      const open = listOobChanges(a.id).filter((c) => c.status === 'open');
      return { id: a.id, name: a.name, open: open.length, latest: open[0]?.detectedAt };
    })
    .filter((a) => a.open > 0)
    .sort((x, y) => y.open - x.open);
  if (apps.length === 0) return [];
  const total = apps.reduce((n, a) => n + a.open, 0);
  const top = apps[0];
  const latest = apps.map((a) => a.latest!).sort().reverse()[0];
  const others = apps.length - 1;
  return [
    {
      id: `n-oob-${total}`,
      title: 'Out-of-Band Changes Detected',
      body: `${total} change${total === 1 ? ' was' : 's were'} made directly in ${top.name}${
        others ? ` and ${others} other application${others === 1 ? '' : 's'}` : ''
      }, outside IGA.`,
      when: ago(latest),
      group: Date.now() - Date.parse(latest) < 86_400_000 ? 'Today' : 'Earlier',
      icon: <DifferenceOutlined />,
      tone: 'warning',
      href: '/iga/provisioning-tasks?tab=out-of-band',
    },
  ];
}

function loadRead(): string[] {
  try {
    const raw = window.localStorage.getItem(READ_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveRead(ids: string[]) {
  try {
    window.localStorage.setItem(READ_KEY, JSON.stringify(ids));
  } catch {
    // Storage blocked: read state lasts for this page only.
  }
}

/**
 * The top bar's bell and its panel: recent alerts, newest first, grouped Today and Earlier.
 * The panel opens on Unread, with All beside it. Each unread one has a Mark as Read button;
 * opening one also marks it read and goes to the page that resolves it.
 * The bell's own dot shows only while something is unread.
 */
export function NotificationsBell() {
  const router = useRouter();
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const [read, setRead] = React.useState<string[]>([]);
  React.useEffect(() => setRead(loadRead()), []);
  const [live, setLive] = React.useState<Notification[]>([]);
  React.useEffect(() => {
    const tick = () => setLive(importNotifications());
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, []);
  const [outOfBand, setOutOfBand] = React.useState<Notification[]>([]);
  React.useEffect(() => setOutOfBand(outOfBandNotifications()), []);
  const NOTES = [...live, ...outOfBand, ...NOTIFICATIONS];

  const unread = NOTES.filter((n) => !read.includes(n.id)).length;
  // Unread is the default view: the panel opens on what still needs a look.
  const [view, setView] = React.useState<'unread' | 'all'>('unread');
  const shown = view === 'all' ? NOTES : NOTES.filter((n) => !read.includes(n.id));
  const close = () => setAnchor(null);
  const markRead = (ids: string[]) => {
    const next = Array.from(new Set([...read, ...ids]));
    setRead(next);
    saveRead(next);
  };
  const markUnread = (id: string) => {
    const next = read.filter((r) => r !== id);
    setRead(next);
    saveRead(next);
  };
  const open = (n: Notification) => {
    markRead([n.id]);
    close();
    router.push(n.href);
  };

  return (
    <>
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
        className={[
          'relative grid h-9 w-9 place-items-center rounded-md focus-visible:rounded-md transition-colors',
          anchor ? 'bg-surface-hover text-text-primary' : 'text-icon hover:bg-surface-hover',
        ].join(' ')}
      >
        <NotificationsOutlined sx={{ fontSize: 20 }} />
        {unread > 0 ? (
          <span
            aria-hidden
            className="absolute right-1 top-0 grid h-4 min-w-4 place-items-center rounded-pill bg-brand px-1 text-caption-strong tabular-nums text-text-inverse ring-2 ring-canvas"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              width: 400,
              maxHeight: 'min(560px, calc(100vh - 96px))',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 'var(--ds-radius-lg)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-lg)',
            },
          },
        }}
      >
        <div role="dialog" aria-label="Notifications" className="flex min-h-0 flex-col">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="text-body-sm-strong text-text-primary">Notifications</h2>
            <button
              type="button"
              aria-label="Close notifications"
              onClick={close}
              className="-mr-1 grid h-7 w-7 place-items-center rounded-sm text-icon-subtle transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <Close sx={{ fontSize: 18 }} />
            </button>
          </header>
          <div className="shrink-0 px-4 pt-3">
            <SegmentedControl
              variant="compact"
              ariaLabel="Show notifications"
              value={view}
              onChange={setView}
              options={[
                { value: 'all', label: 'All', count: NOTES.length },
                { value: 'unread', label: 'Unread', count: unread },
              ]}
            />
          </div>

          {shown.length === 0 ? (
            <div className="py-8">
              {view === 'unread' && NOTES.length > 0 ? (
                <EmptyState icon={<DoneAllOutlined />} title="No Unread Notifications" description="Every notification has been read. Read notifications are under All." />
              ) : (
                <EmptyState icon={<NotificationsNoneOutlined />} title="No Notifications" description="Alerts about access, reviews and runs appear here." />
              )}
            </div>
          ) : (
            <div className="ds-scroll min-h-0 flex-1 overflow-y-auto py-1">
              {(['Today', 'Earlier'] as const).map((group) => {
                const items = shown.filter((n) => n.group === group);
                if (!items.length) return null;
                return (
                  <section key={group} aria-label={group}>
                    <h3 className="px-4 pb-1 pt-2 text-overline uppercase text-text-tertiary">{group}</h3>
                    <ul>
                      {items.map((n) => {
                        const isUnread = !read.includes(n.id);
                        return (
                          <li key={n.id} className="group relative transition-colors focus-within:bg-surface-hover hover:bg-surface-hover">
                            <button
                              type="button"
                              onClick={() => open(n)}
                              className="flex w-full items-start gap-3 px-4 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                            >
                              {/* Unread carries an orange dot on the tile's corner; read carries nothing.
                                  A mark on every read row would be noise, and green would read as resolved. */}
                              <span className="relative shrink-0">
                                <IconTile icon={n.icon} tone={n.tone} size="sm" />
                                {isUnread && (
                                  <span
                                    aria-hidden
                                    className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-pill bg-brand ring-2 ring-surface group-focus-within:ring-surface-hover group-hover:ring-surface-hover"
                                  />
                                )}
                              </span>
                              <span className="min-w-0 flex-1">
                                {/* Title and body in their own column; the time has a column of its own on
                                    the right, so the text never runs under it. */}
                                <span
                                  className={[
                                    'block truncate text-text-primary',
                                    isUnread ? 'text-body-sm-strong' : 'text-body-sm-medium',
                                  ].join(' ')}
                                >
                                  {n.title}
                                </span>
                                <span className="mt-0.5 line-clamp-2 block text-caption text-text-secondary">{n.body}</span>
                              </span>
                              {/* The time sits on the title's line: a row as tall as the title's line height
                                  (body-sm, 18px), centered, so both share one middle.
                                  On an unread row, hover or focus swaps it for the Mark as Read button,
                                  which sits outside this button (a button cannot hold a button). */}
                              <span
                                className="flex h-[1.125rem] shrink-0 items-center group-focus-within:invisible group-hover:invisible"
                              >
                                <span className="whitespace-nowrap text-caption text-text-tertiary">{n.when}</span>
                                <span className="sr-only">{isUnread ? 'Unread' : 'Read'}</span>
                              </span>
                            </button>
                            {/* On hover or focus the time gives way to the row's read action, in words:
                                a lone check could mean done, approved or resolved. Read rows offer the
                                way back, so a slip is one click to undo. It sits outside the row's
                                button (a button cannot hold a button), on the hover fill so it masks
                                the end of a long title cleanly. */}
                            <span className="absolute right-4 top-2.5 flex h-[1.125rem] items-center bg-surface-hover pl-2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                              {isUnread ? (
                                <TextAction icon={<DoneOutlined />} ariaLabel={`Mark ${n.title} as read`} onClick={() => markRead([n.id])}>
                                  Mark as Read
                                </TextAction>
                              ) : (
                                <TextAction icon={<MarkEmailUnreadOutlined />} ariaLabel={`Mark ${n.title} as unread`} onClick={() => markUnread(n.id)}>
                                  Mark as Unread
                                </TextAction>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
          {unread > 0 && (
            <footer className="flex shrink-0 justify-end border-t border-border px-4 py-2.5">
              <TextAction icon={<DoneAllOutlined />} onClick={() => markRead(NOTES.map((n) => n.id))}>
                Mark All as Read
              </TextAction>
            </footer>
          )}
        </div>
      </Popover>
    </>
  );
}

export default NotificationsBell;
