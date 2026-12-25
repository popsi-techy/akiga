'use client';

import AppsOutlined from '@mui/icons-material/AppsOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import FolderOffOutlined from '@mui/icons-material/FolderOffOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import MailOutlineOutlined from '@mui/icons-material/MailOutlineOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import ArrowForward from '@mui/icons-material/ArrowForward';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import TimerOutlined from '@mui/icons-material/TimerOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import TagOutlined from '@mui/icons-material/TagOutlined';
import AddLinkOutlined from '@mui/icons-material/AddLinkOutlined';
import DnsOutlined from '@mui/icons-material/DnsOutlined';
import SettingsEthernetOutlined from '@mui/icons-material/SettingsEthernetOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button, IconTile, type StatusIntent } from '@ds/components';
import type {
  AccessDeprovisionedBody,
  ApplicationLogin,
  CampaignReviewNewBody,
  ProvisioningActionRequiredBody,
  ProvisioningOutcomeBody,
  ReviewDurationExtendedBody,
  ReviewInactivityReminderBody,
  ReviewOverdueBody,
  ReviewerAttentionRequiredBody,
  PlatformNoticeBody,
  PlatformNoticeRow,
  RoleMiningResultsBody,
  ScheduledMaintenanceBody,
  WelcomeApplicationBody,
  WelcomeOrganizationBody,
} from '@/data/email-templates';
import {
  CtaWithFallback,
  DetailField,
  EmailBodyStack,
  EmailDetailCard,
  FALLBACK_LINK_LABEL,
  FitList,
  NoticeAction,
  NoticeImpact,
  ResourceListCard,
  TempPasswordCard,
} from './emailTemplateParts';

const ACCESS_GROUP_ICON: Record<string, ReactNode> = {
  Application: <AppsOutlined sx={{ fontSize: 16 }} />,
  'Technical Role': <LaptopOutlined sx={{ fontSize: 16 }} />,
  'Business Role': <BusinessOutlined sx={{ fontSize: 16 }} />,
};

function ProvisioningTaskCard({
  details,
  ariaLabel,
  status,
}: {
  details: ProvisioningActionRequiredBody | ProvisioningOutcomeBody;
  ariaLabel: string;
  status?: { intent: StatusIntent; label: string };
}) {
  return (
    <EmailDetailCard
      title="Request Details"
      icon={<AssignmentOutlined sx={{ fontSize: 18 }} />}
      status={status}
      ariaLabel={ariaLabel}
    >
      <DetailField icon={<LabelOutlined sx={{ fontSize: 16 }} />} label="Operation" value={details.operation} />
      <DetailField
        icon={<PersonOutlineOutlined sx={{ fontSize: 16 }} />}
        label="Account"
        value={details.accountEmail}
        valueClassName="break-all text-brand"
      />
      <DetailField
        icon={<VpnKeyOutlined sx={{ fontSize: 16 }} />}
        label="Entitlement"
        value={details.entitlementName}
      />
      <DetailField icon={<FolderOutlined sx={{ fontSize: 16 }} />} label="Source" value={details.sourceName} />
      <DetailField icon={<LabelOutlined sx={{ fontSize: 16 }} />} label="Request Type" value={details.requestType} />
    </EmailDetailCard>
  );
}

export function ReviewInactivityReminderBody({ details }: { details: ReviewInactivityReminderBody }) {
  const dayWord = details.daysInactive === 1 ? 'day' : 'days';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        Your assigned resources have not been reviewed or updated recently. Complete your reviews before the
        access certification deadline.
      </p>
      {/* Every access certification email carries the same "Review Details" card, led by
          the certification it is about: a reviewer can sit in several at once. */}
      <EmailDetailCard
        title="Review Details"
        icon={<CampaignOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Review details"
      >
        <DetailField
          icon={<CampaignOutlined sx={{ fontSize: 16 }} />}
          label="Access Certification"
          value={details.campaignName}
        />
        {/* One row, not two. "Period: 3 days" and "Status: no activity for 3 days" were
            the same fact twice — the second row spent a whole line restating the first
            and naming what the paragraph above already named. The label carries what the
            duration is a duration *of*, so the number needs no sentence around it. */}
        <DetailField
          icon={<HourglassEmptyOutlined sx={{ fontSize: 16 }} />}
          label="Inactivity Period"
          value={`${details.daysInactive} ${dayWord}`}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <CtaWithFallback buttonLabel="Open Review Dashboard" url={details.dashboardUrl} />
    </EmailBodyStack>
  );
}

/*
 * The welcome email's steps. Each step keeps a header above its card; each card holds its own
 * title, a one-line purpose, the action, and a quiet fallback — in the product's theme: white
 * surface, grey outline, orange primary.
 */
const STEP_CARD = 'rounded-md border border-border bg-subtle p-4';

/** A card's title row. Owns the gap to the description under it, so every card spaces alike. */
function CardHead({ title, pill }: { title: string; pill?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-4">
      <h2 className="text-body-strong text-text-primary">{title}</h2>
      {pill}
    </div>
  );
}

function OutlinePill({ icon, tone, children }: { icon?: ReactNode; tone?: 'warning'; children: ReactNode }) {
  // A deadline reads as a warning; anything else stays a neutral outline.
  const look =
    tone === 'warning'
      ? 'bg-[var(--ds-color-status-warning-subtle)] text-[var(--ds-color-status-warning-fg)] ring-[var(--ds-color-status-warning-border)]'
      : 'bg-surface text-text-secondary ring-border';
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-caption ring-1 ${look}`}>
      {icon}
      {children}
    </span>
  );
}

function CardButton({ variant, children }: { variant: 'primary' | 'secondary'; children: ReactNode }) {
  return (
    <div className="mt-4">
      <Button
        variant={variant}
        size="sm"
        endIcon={<ArrowForward sx={{ fontSize: 16 }} />}
        tabIndex={-1}
        onClick={(e) => e.preventDefault()}
      >
        {children}
      </Button>
    </div>
  );
}

/**
 * A password, shown so it can be read and copied without mistakes: monospace, spaced letters,
 * on a dashed chip that marks it as a value to copy. Selecting it takes the whole password.
 */
function PasswordValue({ password }: { password: string }) {
  return (
    <span className="inline-block select-all rounded-md border border-dashed border-border-strong bg-subtle px-3 py-1.5 font-mono text-body-strong tracking-[0.08em] text-text-primary">
      {password}
    </span>
  );
}

function UrlLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="break-all text-text-link underline-offset-2 hover:underline"
      tabIndex={-1}
      onClick={(e) => e.preventDefault()}
    >
      {href}
    </a>
  );
}

/**
 * Login URL (when given), username and password stacked, labels in a narrow column and values on
 * the right. Without a password the value says to use the existing one.
 */
function CredentialRows({ url, username, password }: { url?: string; username: string; password?: string }) {
  const row = 'grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-3';
  return (
    <dl className="flex flex-col gap-1.5">
      {url ? (
        <div className={row}>
          <dt className="text-caption text-text-secondary">Login URL</dt>
          <dd className="text-body-sm-medium">
            <UrlLink href={url} />
          </dd>
        </div>
      ) : null}
      <div className={row}>
        <dt className="text-caption text-text-secondary">Username</dt>
        <dd className="break-all text-body-sm-medium text-text-primary">{username}</dd>
      </div>
      <div className={row}>
        <dt className="text-caption text-text-secondary">Password</dt>
        <dd className="min-w-0">
          {password ? (
            <span className="select-all break-all font-mono text-body-sm-medium tracking-[0.06em] text-text-primary">
              {password}
            </span>
          ) : (
            <span className="text-body-sm text-text-tertiary">Use your existing password</span>
          )}
        </dd>
      </div>
    </dl>
  );
}

/** The IGA Platform password an administrator set for the user: what it is for, the credentials, a privacy note. */
function PlatformPasswordCard({ details, password }: { details: WelcomeOrganizationBody; password: string }) {
  return (
    <section aria-label="miniOrange Platform Login Details" className="overflow-hidden rounded-lg border border-border bg-surface">
      <header className="border-b border-border bg-subtle px-4 py-3">
        <h2 className="text-body-strong text-text-primary">miniOrange Platform Login Details</h2>
      </header>
      <div className="px-4 py-4">
        <CredentialRows url={details.portalUrl} username={details.username} password={password} />
        <p
          className="mt-4 flex items-start gap-2 rounded-md px-3 py-2 text-caption text-text-primary ring-1 ring-[var(--ds-color-status-info-border)]"
          style={{ backgroundColor: 'var(--ds-color-status-info-subtle)' }}
        >
          <LockOutlined
            sx={{ fontSize: 14, flexShrink: 0, mt: '1px', color: 'var(--ds-color-status-info-fg)' }}
            aria-hidden
          />
          Set by your administrator. Keep it private; you can change it anytime from your profile.
        </p>
      </div>
    </section>
  );
}

/** One row per application account: the application, whether the account is new, and its credentials. */
function ApplicationLoginsCard({ logins }: { logins: ApplicationLogin[] }) {
  return (
    <section aria-label="Application Login Details" className="overflow-hidden rounded-lg border border-border bg-surface">
      <header className="border-b border-border bg-subtle px-4 py-3">
        <h2 className="text-body-strong text-text-primary">Application Login Details</h2>
      </header>
      <div className="px-4 py-4">
        <ul className="flex flex-col gap-2.5">
          {logins.map((login) => (
            <li key={login.application} className="rounded-md bg-subtle px-3.5 py-3">
              <div className="mb-2.5 flex items-center justify-between gap-3 border-b border-border pb-2.5">
                <h3 className="flex min-w-0 items-center gap-1.5 text-body-sm-strong text-text-primary">
                  <span aria-hidden className="grid shrink-0 place-items-center text-icon-subtle">
                    <AppsOutlined sx={{ fontSize: 16 }} />
                  </span>
                  <span className="truncate">{login.application}</span>
                </h3>
                <OutlinePill>{login.password ? 'New account' : 'Existing account'}</OutlinePill>
              </div>
              <CredentialRows url={login.loginUrl} username={login.username} password={login.password} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const ACTIVATION_COPY = {
  activate: {
    title: 'Activate Your Account',
    body: 'Set a password, then sign in to the dashboard to view all access, track your requests and manage your profile.',
    button: 'Set Password',
    footer: 'Already set your password? Sign in at',
    footerSuffix: '',
  },
  reset: {
    title: 'Reset Your Password',
    body: 'Prefer a password of your own? Reset the one set by your administrator, then sign in to the dashboard.',
    button: 'Reset Password',
    footer: 'After resetting your password, you can sign in at',
    footerSuffix: ' to view your access, request new access and track your requests.',
  },
};

/** The welcome email's activation card: grey header with the expiry, white body with the
 * step and the button, grey footer for sign-in. Shared by both welcome layouts. `reset` is for
 * a user whose administrator already set a password: the link replaces it instead of creating one. */
function ActivationCard({ details, mode = 'activate' }: { details: WelcomeOrganizationBody; mode?: 'activate' | 'reset' }) {
  const link = (href: string) => <UrlLink href={href} />;
  const copy = ACTIVATION_COPY[mode];

  return (
    <section aria-label={copy.title} className="overflow-hidden rounded-lg border border-border bg-surface">
      <header className="flex items-center justify-between gap-4 border-b border-border bg-subtle px-4 py-3">
        <h2 className="text-body-strong text-text-primary">{copy.title}</h2>
        <OutlinePill tone="warning" icon={<AccessTimeOutlined sx={{ fontSize: 14 }} aria-hidden />}>
          Expires in {details.linkExpiresInLabel}
        </OutlinePill>
      </header>
      <div className="px-4 py-4">
        <p className="text-body-sm text-text-secondary">{copy.body}</p>
        <CardButton variant="secondary">{copy.button}</CardButton>
        <p className="mt-3 text-caption text-text-secondary">{FALLBACK_LINK_LABEL}</p>
        <p className="mt-1 text-caption">
          {link(mode === 'reset' ? details.resetPasswordUrl ?? details.setPasswordUrl : details.setPasswordUrl)}
        </p>
      </div>
      <footer className="border-t border-border bg-subtle px-4 py-3 text-caption text-text-secondary">
        {copy.footer} {link(details.portalUrl)}
        {copy.footerSuffix}
      </footer>
    </section>
  );
}

export function WelcomeOrganizationBody({ details }: { details: WelcomeOrganizationBody }) {
  // What they have been given first, then one card to activate the account: a grey header with
  // the expiry, a white body with what to do and the button, and a grey footer for sign-in.

  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        Your account on the miniOrange platform has been created. Below is a summary of the access assigned to you, followed by
        the steps to activate your account.
      </p>

      <EmailDetailCard
        title="Access Summary"
        icon={<FolderOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Access Summary"
      >
        {details.resourceGroups.map((group) => (
          <DetailField
            key={group.label}
            icon={ACCESS_GROUP_ICON[group.label]}
            label={group.label}
            value={<FitList items={group.items} />}
          />
        ))}
      </EmailDetailCard>

      <ActivationCard details={details} />
    </EmailBodyStack>
  );
}

/**
 * Welcome to the Organization V2: the same email, with the access laid out as tiles. Applications
 * as name pills across the top, the roles as two checklists side by side under it.
 */
export function WelcomeOrganizationV2Body({ details }: { details: WelcomeOrganizationBody }) {
  const apps = details.resourceGroups.find((g) => g.label === 'Application');
  const rest = details.resourceGroups.filter((g) => g.label !== 'Application');
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        Your account on the miniOrange platform has been created. Below is a summary of the access assigned to you, followed by
        {details.temporaryPassword ? ' your login details.' : ' the steps to activate your account.'}
      </p>

      {/* The same frame as the activation card under it (grey header, white body), so the two
          read as a pair: what you have, then how to get in. */}
      <section aria-label="Access Summary" className="overflow-hidden rounded-lg border border-border bg-surface">
        <header className="border-b border-border bg-subtle px-4 py-3">
          <h2 className="text-body-strong text-text-primary">Access Summary</h2>
        </header>
        <div className="flex flex-col gap-5 px-4 py-4">
          {apps && apps.items.length > 0 && (
            <AccessGroup label={TILE_LABEL[apps.label] ?? apps.label} count={apps.items.length} icon={ACCESS_GROUP_ICON[apps.label]}>
              <ClampedPills items={apps.items} lines={2} />
            </AccessGroup>
          )}
          {rest.length > 0 && (
            <div className="flex flex-col divide-y divide-border-subtle border-t border-border-subtle [&>*:last-child]:pb-0 [&>*]:py-5">
              {rest.map((group) => (
                <AccessGroup
                  key={group.label}
                  label={TILE_LABEL[group.label] ?? group.label}
                  count={group.items.length}
                  icon={ACCESS_GROUP_ICON[group.label]}
                >
                  {/* The same pills as the applications: two named, then the rest as a count. */}
                  <ul className="flex flex-wrap gap-2">
                    {group.items.slice(0, ROLES_SHOWN).map((item) => (
                      <li key={item} className={PILL}>
                        {item}
                      </li>
                    ))}
                    {group.items.length > ROLES_SHOWN ? (
                      <li className="self-center px-1 text-body-sm-medium text-text-secondary" title={group.items.slice(ROLES_SHOWN).join(', ')}>
                        +{group.items.length - ROLES_SHOWN} more
                      </li>
                    ) : null}
                  </ul>
                </AccessGroup>
              ))}
            </div>
          )}
        </div>
      </section>

      {details.temporaryPassword ? (
        <PlatformPasswordCard details={details} password={details.temporaryPassword} />
      ) : null}

      {details.applicationLogins && details.applicationLogins.length > 0 ? (
        <ApplicationLoginsCard logins={details.applicationLogins} />
      ) : null}

      <ActivationCard details={details} mode={details.temporaryPassword ? 'reset' : 'activate'} />
    </EmailBodyStack>
  );
}

/**
 * Welcome to the Organization V4: what the reader needs first comes first. One card holds the
 * sign-in details and the single action; the access granted is a short list under it, one line
 * per kind with its count.
 */
export function WelcomeOrganizationV4Body({ details }: { details: WelcomeOrganizationBody }) {
  const groups = details.resourceGroups.filter((g) => g.items.length > 0);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const NAMED = 3;
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        Your account on the miniOrange platform is ready. Sign in with the details below to get started.
      </p>

      <section aria-label="Sign-In Details" className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-body-strong text-text-primary">Sign-In Details</h2>
            <OutlinePill tone="warning" icon={<AccessTimeOutlined sx={{ fontSize: 14 }} aria-hidden />}>
              Expires in {details.linkExpiresInLabel}
            </OutlinePill>
          </div>
          <dl className="mt-4 flex flex-col gap-4">
            <div>
              <dt className="text-caption-medium text-text-secondary">Username</dt>
              <dd className="mt-1 break-all text-body-sm-medium text-text-primary">{details.username}</dd>
            </div>
            {details.temporaryPassword ? (
              <div>
                <dt className="text-caption-medium text-text-secondary">Password</dt>
                <dd className="mt-1.5">
                  <PasswordValue password={details.temporaryPassword} />
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
        {/* The one action, on its own band, with the fallback link beside it. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border bg-subtle px-4 py-3.5">
          <Button size="sm" endIcon={<ArrowForward sx={{ fontSize: 16 }} />} tabIndex={-1} onClick={(e) => e.preventDefault()}>
            Sign In to Dashboard
          </Button>
          <span className="min-w-0 text-caption text-text-secondary">
            Button not working? Open{' '}
            <a
              href={details.portalUrl}
              className="break-all text-text-link underline-offset-2 hover:underline"
              tabIndex={-1}
              onClick={(e) => e.preventDefault()}
            >
              {details.portalUrl}
            </a>
          </span>
        </div>
      </section>

      <section aria-label="Your Access">
        <h2 className="mb-3 text-body-strong text-text-primary">Your Access ({total})</h2>
        <ul className="divide-y divide-border-subtle rounded-lg border border-border bg-surface">
          {groups.map((group) => {
            const more = group.items.length - NAMED;
            return (
              <li key={group.label} className="flex items-center gap-3 px-4 py-3">
                <IconTile icon={ACCESS_GROUP_ICON[group.label] ?? <FolderOutlined />} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm-medium text-text-primary">{TILE_LABEL[group.label] ?? group.label}</p>
                  <p className="truncate text-caption text-text-secondary" title={group.items.join(', ')}>
                    {group.items.slice(0, NAMED).join(', ')}
                    {more > 0 ? ` and ${more} more` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-h5 tabular-nums text-text-primary">{group.items.length}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </EmailBodyStack>
  );
}

/**
 * Welcome to the Organization V3: the access summary as sections stacked one under another,
 * Applications, then Technical Roles, then Business Roles, each a two-column grid of small
 * cards (an icon and the name). Long sections end in "+n more".
 */
export function WelcomeOrganizationV3Body({ details }: { details: WelcomeOrganizationBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        Your account on the miniOrange platform has been created. Below is a summary of the access assigned to you, followed by
        the steps to activate your account.
      </p>

      {/* No frame and no heading: the sections sit straight on the email body. */}
      <section aria-label="Access Summary">
        <div className="flex flex-col gap-5">
          {details.resourceGroups
            .filter((g) => g.items.length > 0)
            .map((group) => {
              const limit = group.label === 'Application' ? 4 : 2;
              const hidden = group.items.length - limit;
              return (
                <div key={group.label} className="min-w-0">
                  {/* A real section heading: primary ink at body size, so each group reads as its own part. */}
                  <h3 className="mb-3 text-body-strong text-text-primary">
                    {TILE_LABEL[group.label] ?? group.label} ({group.items.length})
                  </h3>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {group.items.slice(0, limit).map((item) => (
                      <li key={item} className="flex min-w-0 items-center gap-2.5 rounded-md border border-border px-3 py-2">
                        <IconTile icon={ACCESS_GROUP_ICON[group.label] ?? <FolderOutlined />} size="sm" />
                        <span className="truncate text-body-sm-medium text-text-primary" title={item}>
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {hidden > 0 ? (
                    <p className="mt-2 text-body-sm-medium text-text-secondary" title={group.items.slice(limit).join(', ')}>
                      +{hidden} more
                    </p>
                  ) : null}
                </div>
              );
            })}
        </div>
      </section>

      <ActivationCard details={details} />
    </EmailBodyStack>
  );
}

/** Roles named per group before the rest collapse into +n. */
const ROLES_SHOWN = 2;

const PILL = 'rounded-pill bg-subtle px-3 py-1 text-body-sm text-text-primary';

/**
 * Name pills that wrap to at most `lines` rows; whatever does not fit collapses into a final
 * "+n more" in plain text (its names on hover). Measured after layout, and again when the width changes.
 */
function ClampedPills({ items, lines }: { items: string[]; lines: number }) {
  const ref = useRef<HTMLUListElement>(null);
  const [shown, setShown] = useState(items.length);
  useLayoutEffect(() => {
    const ul = ref.current;
    if (!ul || typeof ResizeObserver === 'undefined') return undefined;
    let width = ul.clientWidth;
    const ro = new ResizeObserver(() => {
      if (ul.clientWidth !== width) {
        width = ul.clientWidth;
        setShown(items.length);
      }
    });
    ro.observe(ul);
    return () => ro.disconnect();
  }, [items.length]);
  useLayoutEffect(() => {
    const ul = ref.current;
    if (!ul) return;
    const rows = new Set(Array.from(ul.children).map((li) => (li as HTMLElement).offsetTop));
    // One fewer name each pass (the +n pill counts too) until everything sits in `lines` rows.
    if (rows.size > lines && shown > 0) setShown((n) => n - 1);
  }, [shown, lines, items]);
  const hidden = items.length - shown;
  return (
    <ul ref={ref} className="flex flex-wrap gap-2">
      {items.slice(0, shown).map((item) => (
        <li key={item} className={PILL}>
          {item}
        </li>
      ))}
      {hidden > 0 ? (
        // Plain text, not another pill: a count, not an application.
        <li className="self-center px-1 text-body-sm-medium text-text-secondary" title={items.slice(shown).join(', ')}>
          +{hidden} more
        </li>
      ) : null}
    </ul>
  );
}

/** Plural tile labels for the access groups. */
const TILE_LABEL: Record<string, string> = {
  Application: 'Applications',
  Entitlement: 'Entitlements',
  'Technical Role': 'Technical Roles',
  'Business Role': 'Business Roles',
};

/** One group in the V2 access summary: a quiet label with its count, then the items. */
function AccessGroup({ label, count, icon, children }: { label: string; count: number; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-2.5 flex items-center gap-1.5 text-body-sm-strong text-text-secondary">
        <span aria-hidden className="grid place-items-center text-icon-subtle">
          {icon}
        </span>
        {label} ({count})
      </p>
      {children}
    </div>
  );
}

export function AccessDeprovisionedBody({ details }: { details: AccessDeprovisionedBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        The following employee has been offboarded and their access has been revoked on the miniOrange
        platform.
      </p>
      <EmailDetailCard
        title="Offboarded Employee"
        icon={<PersonOffOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Offboarded employee"
      >
        <DetailField
          icon={<PersonOutlineOutlined sx={{ fontSize: 16 }} />}
          label="Name"
          value={details.employeeName}
        />
        <DetailField
          icon={<MailOutlineOutlined sx={{ fontSize: 16 }} />}
          label="Email"
          value={details.employeeEmail}
          valueClassName="break-all text-brand"
        />
      </EmailDetailCard>
      <ResourceListCard
        title="Deprovisioned Resources"
        icon={<FolderOffOutlined sx={{ fontSize: 18 }} />}
        items={details.deprovisionedResources}
        ariaLabel="Deprovisioned resources"
      />
      <p className="text-body-sm text-text-secondary">
        This action was performed as part of the standard offboarding process. All access has been revoked per your
        organization&apos;s security policies. If you believe this was done in error, contact your administrator immediately.
      </p>
    </EmailBodyStack>
  );
}

export function ProvisioningActionRequiredBody({ details }: { details: ProvisioningActionRequiredBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        A provisioning request related to{' '}
        <span className="font-emphasis text-text-primary">{details.sourceName}</span> requires your action. Review it
        and take the appropriate next step.
      </p>
      <ProvisioningTaskCard details={details} ariaLabel="Provisioning request details" />
      <CtaWithFallback buttonLabel="Review Request" url={details.actionUrl} />
    </EmailBodyStack>
  );
}

export function ReviewerAttentionRequiredBody({ details }: { details: ReviewerAttentionRequiredBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        One or more reviewers on your team have unreviewed resources in the access certification{' '}
        <span className="font-emphasis text-text-primary">{details.campaignName}</span>. Follow up with them so the
        access certification stays on schedule.
      </p>
      <CtaWithFallback buttonLabel="View Access Certification" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function ReviewOverdueBody({ details }: { details: ReviewOverdueBody }) {
  const dayWord = details.daysOverdue === 1 ? 'day' : 'days';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        You have missed the deadline for completing your assigned review in the access certification.
      </p>
      {/* The shared "Review Details" card; the Overdue chip carries the status, so the
          title does not repeat it. */}
      <EmailDetailCard
        title="Review Details"
        icon={<CampaignOutlined sx={{ fontSize: 18 }} />}
        status={{ intent: 'warning', label: 'Overdue' }}
        ariaLabel="Review details"
      >
        <DetailField
          icon={<CampaignOutlined sx={{ fontSize: 16 }} />}
          label="Access Certification"
          value={details.campaignName}
        />
        <DetailField
          icon={<HourglassEmptyOutlined sx={{ fontSize: 16 }} />}
          label="Overdue By"
          value={`${details.daysOverdue} ${dayWord}`}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        The review period has ended. If you need help or have questions, contact your manager or administrator.
      </p>
    </EmailBodyStack>
  );
}

export function ProvisioningOutcomeBody({ details }: { details: ProvisioningOutcomeBody }) {
  const actionLabel = details.reviewerAction === 'approved' ? 'Approved' : 'Rejected';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        Your request related to <span className="font-emphasis text-text-primary">{details.sourceName}</span> has been{' '}
        <span className="font-emphasis text-text-primary">{actionLabel.toLowerCase()}</span>.
      </p>
      <ProvisioningTaskCard
        details={details}
        ariaLabel="Provisioning request outcome"
        status={
          details.reviewerAction === 'approved'
            ? { intent: 'success', label: 'Approved' }
            : { intent: 'danger', label: 'Rejected' }
        }
      />
      <p className="text-body-sm text-text-secondary">
        If you have any questions, contact your administrator.
      </p>
    </EmailBodyStack>
  );
}

export function ReviewDurationExtendedBody({ details }: { details: ReviewDurationExtendedBody }) {
  const dayWord = details.extendedByDays === 1 ? 'day' : 'days';
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        The review duration for your assigned access certification has been extended. You can continue working through your
        assigned resources.
      </p>
      <EmailDetailCard
        title="Review Details"
        icon={<CampaignOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Review details"
      >
        <DetailField
          icon={<CampaignOutlined sx={{ fontSize: 16 }} />}
          label="Access Certification"
          value={details.campaignName}
        />
        <DetailField
          icon={<EventOutlined sx={{ fontSize: 16 }} />}
          label="Extended By"
          value={`${details.extendedByDays} ${dayWord}`}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">You can continue the review using the button below.</p>
      <CtaWithFallback buttonLabel="Continue Review" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function CampaignReviewNewBody({ details }: { details: CampaignReviewNewBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        A new review request has been generated for your access certification. Your decision is required before it
        can proceed.
      </p>
      <EmailDetailCard
        title="Review Details"
        icon={<CampaignOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Review details"
      >
        <DetailField
          icon={<CampaignOutlined sx={{ fontSize: 16 }} />}
          label="Access Certification"
          value={details.campaignName}
        />
        <DetailField
          icon={<EventOutlined sx={{ fontSize: 16 }} />}
          label="Due Date"
          value={details.dueDate}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        Submit your decision before the due date.
      </p>
      <CtaWithFallback buttonLabel="Review Now" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function RoleMiningResultsBody({ details }: { details: RoleMiningResultsBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        A role mining session has completed for{' '}
        <span className="font-emphasis text-text-primary">{details.sourceName}</span>. The results are ready for your
        review. You can accept or reject the proposed roles.
      </p>
      {/* The product's own role-mining icon (`settingsIcons`), not a second bar chart:
          the header was wearing the same glyph as the Mined roles row directly beneath
          it, so the card's identity and its first field were indistinguishable. */}
      {/* "Outliers found" as a chip on the header, not amber on a metric.
          The count and its icon used to turn amber above zero, which spent a status
          color on a plain value in a definition list — §5.2 reserves status color for
          status objects, and the card has a slot for exactly one. The number stays a
          number; the card says whether it needs attention. */}
      <EmailDetailCard
        title="Role Mining Summary"
        icon={<InsightsOutlined sx={{ fontSize: 18 }} />}
        status={
          details.outlierAccountsCount > 0
            ? { intent: 'warning', label: 'Outliers Found' }
            : undefined
        }
        ariaLabel="Role mining summary"
      >
        <DetailField
          icon={<BarChartOutlined sx={{ fontSize: 16 }} />}
          label="Mined Roles"
          value={String(details.minedRolesCount)}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<WarningAmberOutlined sx={{ fontSize: 16 }} />}
          label="Outlier Accounts"
          value={String(details.outlierAccountsCount)}
          valueClassName="tabular-nums"
        />
      </EmailDetailCard>
      <p className="text-body-sm text-text-secondary">
        Review the discovered roles and outlier accounts. Accepted roles can be added to your organization&apos;s
        roles.
      </p>
      <CtaWithFallback buttonLabel="View Results" url={details.reviewUrl} />
    </EmailBodyStack>
  );
}

export function WelcomeApplicationBody({ details }: { details: WelcomeApplicationBody }) {
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        Your account has been created and you have been granted access to <span className="font-emphasis text-text-primary">{details.applicationName}</span>.
        Use the credentials below to sign in for the first time.
      </p>
      <TempPasswordCard password={details.tempPassword} applicationName={details.applicationName} />
      <div
        className="rounded-md px-3 py-3 ring-1 ring-[var(--ds-color-status-warning-border)] sm:px-4"
        style={{ backgroundColor: 'var(--ds-color-status-warning-subtle)' }}
      >
        <p className="text-body-sm text-text-primary">
          <span className="font-emphasis">Important:</span> This is a one-time generated password. Change it
          immediately after your first sign-in to keep your account secure.
        </p>
      </div>
    </EmailBodyStack>
  );
}

export function ScheduledMaintenanceBody({ details }: { details: ScheduledMaintenanceBody }) {
  // The reference notice, reordered for a skim: what is happening, then the window as facts,
  // then the IP change as its own card so it is not lost under the outage. Starts / Ends use the
  // product's started / completed row icons (clock, calendar), the same as run details.
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">
        A scheduled patch update will be performed on the miniOrange platform. It will be unavailable during the
        maintenance window below.
      </p>
      <EmailDetailCard
        title="Maintenance Window"
        icon={<BuildOutlined sx={{ fontSize: 18 }} />}
        ariaLabel="Maintenance window"
      >
        <DetailField
          icon={<ScheduleOutlined sx={{ fontSize: 16 }} />}
          label="Starts"
          value={details.startsAt}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<EventOutlined sx={{ fontSize: 16 }} />}
          label="Ends"
          value={details.endsAt}
          valueClassName="tabular-nums"
        />
        <DetailField
          icon={<TimerOutlined sx={{ fontSize: 16 }} />}
          label="Expected Downtime"
          value={details.downtimeLabel}
        />
      </EmailDetailCard>

      <section aria-label="IP address update" className={STEP_CARD}>
        <CardHead
          title="IP Address Update"
          pill={
            <OutlinePill tone="warning" icon={<WarningAmberOutlined sx={{ fontSize: 14 }} aria-hidden />}>
              Important
            </OutlinePill>
          }
        />
        <p className="text-body-sm text-text-secondary">
          As part of an infrastructure IP rotation, the IP address of the miniOrange platform will also change. If your
          organization has IP allowlisting or firewall rules based on the current IP address, inform us so the
          necessary updates can be coordinated.
        </p>
        <p className="mt-2 text-body-sm text-text-secondary">
          The new IP address will be shared separately with the relevant customers.
        </p>
      </section>

      <p className="text-body-sm text-text-secondary">
        We appreciate your understanding and apologize for any inconvenience caused.
      </p>
    </EmailBodyStack>
  );
}

/**
 * The two things a reader acts on in a closing line, the time of the next update and the
 * incident reference they quote to support, set in strong ink and kept on one line (a reference
 * split as "INC-" / "2026-0415" cannot be copied or read back).
 */
const CLOSING_FACT = /(\d{1,2}:\d{2} [AP]M [A-Z]{2,4}|INC-\d{4}-\d{4})/;
function emphasizeFacts(text: string): ReactNode {
  return text.split(CLOSING_FACT).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="whitespace-nowrap text-body-sm-strong text-text-primary">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** One courtesy line closes every platform notice, the same as the Scheduled Maintenance email. */
const NOTICE_COURTESY = 'We appreciate your understanding and apologize for any inconvenience caused.';

/** Row icons by meaning, the same in every notice: start, end, how long, where, what, when next. */
const NOTICE_ICON: Record<PlatformNoticeRow['icon'], ReactNode> = {
  start: <ScheduleOutlined sx={{ fontSize: 16 }} />,
  end: <EventOutlined sx={{ fontSize: 16 }} />,
  duration: <TimerOutlined sx={{ fontSize: 16 }} />,
  region: <PublicOutlined sx={{ fontSize: 16 }} />,
  service: <AppsOutlined sx={{ fontSize: 16 }} />,
  update: <UpdateOutlined sx={{ fontSize: 16 }} />,
  reference: <TagOutlined sx={{ fontSize: 16 }} />,
  current: <SettingsEthernetOutlined sx={{ fontSize: 16 }} />,
  new: <AddLinkOutlined sx={{ fontSize: 16 }} />,
};

/**
 * One layout for every platform notice, in the order an admin scanning a vendor notice asks:
 * what is happening (the opening line), when and where (the facts card), will my users notice
 * (NoticeImpact, toned by severity), and do I have to do anything (NoticeAction, a quiet row
 * when nothing, a checklist card with its deadline when something).
 */
export function PlatformNoticeBody({ details }: { details: PlatformNoticeBody }) {
  const { card, action } = details;
  // The card's mark follows the kind of notice, not a live status (which goes stale in an inbox).
  const CardIcon = { maintenance: BuildOutlined, incident: ReportProblemOutlined, resolved: CheckCircleOutlineOutlined, change: DnsOutlined }[card.kind];
  // The reference is shown above the heading (by the email shell), so not again in the card.
  const rows = card.rows.filter((r) => r.icon !== 'reference');
  return (
    <EmailBodyStack>
      <p className="text-body text-text-primary">{details.lead}</p>
      <EmailDetailCard
        title={card.title}
        icon={<CardIcon sx={{ fontSize: 18 }} />}
        ariaLabel={card.title}
      >
        {rows.map((r) => (
          <DetailField key={r.label} icon={NOTICE_ICON[r.icon]} label={r.label} value={r.value} valueClassName="tabular-nums" />
        ))}
      </EmailDetailCard>

      <NoticeImpact
        title={details.impact.title}
        level={details.impact.level}
        headline={details.impact.headline}
        affected={details.impact.affected}
        available={details.impact.available}
      >
        {details.impact.text}
      </NoticeImpact>

      {action ? <NoticeAction headline={action.headline} text={action.text} steps={action.steps} due={action.due} caution={action.caution} /> : null}

      {/* One closing paragraph: the practical line (time and reference in strong ink), then the courtesy. */}
      <p className="text-body-sm text-text-secondary">
        {details.closing ? <>{emphasizeFacts(details.closing)} </> : null}
        {NOTICE_COURTESY}
      </p>
    </EmailBodyStack>
  );
}
