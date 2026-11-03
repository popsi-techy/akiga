import * as React from 'react';
import HeadsetMicOutlined from '@mui/icons-material/HeadsetMicOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { Avatar, StatusChip } from '@ds/components';
import { color } from '@ds/tokens/tokens';
import type { EmailTemplate, EmailTemplateContent } from '@/data/email-templates';
import { seedBodyHtml } from '@/data/email-types';
import { EmailTemplateBodySlot } from './EmailTemplateBodySlot';
import { EmailTextLink } from './emailTemplateParts';

/** The miniOrange wordmark for light backgrounds, served from `public/brand/logo-primary.svg`. */
export const MINIORANGE_LOGO_SRC = '/brand/logo-primary.svg';

function MiniorangeLogo({ className }: { className?: string }) {
  return (
    <img
      src={MINIORANGE_LOGO_SRC}
      alt="miniOrange"
      // The file is 504×117. Without a height the browser paints it at that size, so the
      // height stays on the component and a caller's class only adds layout.
      className={['h-8 w-auto shrink-0', className].filter(Boolean).join(' ')}
    />
  );
}

/**
 * The base template's chrome, with the middle left open.
 *
 * Extracted because two surfaces render this envelope: the read-only preview, and the
 * email-type editor, which puts a live editor where the body goes. When the editor
 * carried its own copy of the greeting, the sign-off and the legal footer, they drifted
 * within a day — the footer's help line and a sentence of the disclaimer were already
 * different. One definition is the only way "the editor shows the real email" stays true.
 *
 * The shell owns everything a tenant cannot change: greeting, logo, sign-off, disclaimer
 * and support line. `children` is the part that differs between one email and the next.
 */
export function BaseEmailTemplateShell({
  greetingName,
  greetingLine,
  signOff,
  teamName,
  ariaLabel,
  compact = false,
  children,
}: {
  greetingName: string;
  greetingLine: string;
  signOff: string;
  teamName: string;
  ariaLabel: string;
  /** Tighter canvas, for a preview sitting under a heading in a dialog. */
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={
        compact
          ? 'flex min-h-full w-full flex-col items-center px-2 py-2 sm:px-3 sm:py-3'
          : 'flex min-h-full w-full flex-col items-center px-3 py-4 sm:px-4 sm:py-10'
      }
      style={{ backgroundColor: color.background.emailPreview }}
    >
      {/* On phones the frosted frame drops away — real mail clients render edge-to-edge. */}
      <div
        className={`w-full max-w-[650px] sm:rounded-[16px] sm:border-2 sm:border-white/80 sm:bg-white/30 sm:backdrop-blur-sm ${
          compact ? 'sm:p-2' : 'sm:p-3'
        }`}
      >
        <article
          className="flex w-full min-w-0 flex-col overflow-hidden rounded-md bg-surface shadow-md sm:rounded-lg"
          aria-label={ariaLabel}
        >
          <header className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6 sm:py-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-h5 text-text-primary">{greetingName}</span>
                <span className="text-body-lg leading-none" aria-hidden>
                  👋
                </span>
              </div>
              <p className="mt-0.5 text-body-sm text-text-secondary">{greetingLine}</p>
            </div>
            <MiniorangeLogo className="self-center" />
          </header>

          <div className="flex flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
            {children}

            {/* One step down the scale. The two lines already carry their own leading —
                24px on the sign-off, 20px on the team — so a 4px gap on top of that read as
                a paragraph break between two halves of one signature. */}
            <div className="flex flex-col gap-0.5">
              <p className="text-body text-text-secondary">{signOff}</p>
              <p className="text-body-strong text-text-primary">{teamName}</p>
            </div>
          </div>

          <footer className="border-t border-border px-4 py-4 sm:px-6 sm:py-6">
            <div className="flex flex-col gap-3 rounded-md bg-subtle p-3 sm:p-4">
              <div className="flex flex-col gap-2">
                <p className="text-body-sm text-text-primary">
                  <span className="font-emphasis">Disclaimer:</span> This email and any attachments are confidential
                  and intended only for the designated recipient. If you are not the intended recipient, please do not
                  read, copy or distribute this message.
                </p>
                <p className="text-body-sm text-text-primary">
                  This is an automated email. Please do not reply to this message
                </p>
              </div>
              <div className="h-px bg-border" role="separator" />
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-center sm:text-left">
                <HeadsetMicOutlined sx={{ fontSize: 16, color: 'var(--ds-color-icon-default)' }} aria-hidden />
                <p className="text-body-sm text-text-primary">
                  <span className="font-emphasis">For Assistance,</span>{' '}
                  <EmailTextLink href="#support">contact support</EmailTextLink>
                </p>
              </div>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

/**
 * The header every Preview dialog shares: the version's avatar and name, whether it is
 * in use, and which email it is sent for.
 */
export function emailPreviewModalHeader({
  versionName,
  emailName,
  inUse,
  scope,
}: {
  versionName: string;
  emailName: string;
  inUse: boolean;
  /** Shipped Default is global. A tenant's own version is custom. */
  scope: 'global' | 'custom';
}): { leading: React.ReactNode; title: React.ReactNode; subtitle: string } {
  const global = scope === 'global';
  return {
    leading: <Avatar name={versionName} kind="entity" size="sm" />,
    title: (
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">{versionName}</span>
        <StatusChip intent={inUse ? 'success' : 'neutral'} label={inUse ? 'In Use' : 'Not in Use'} />
        <StatusChip
          intent="neutral"
          dot={false}
          icon={global ? <PublicOutlined /> : <PersonOutlineOutlined />}
          label={global ? 'Global' : 'Custom'}
        />
      </span>
    ),
    subtitle: `This email is sent for ${emailName.toLowerCase()}.`,
  };
}

/** Drop scripts before painting a draft. Markup and inline styles still render. */
const previewHtml = (html: string) => html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');

/**
 * One preview for every Preview button: the versions card, the email list, and the editor.
 *
 * No body, or a body still equal to the seed, shows the shipped email. Anything the reader
 * has written or pasted is shown as that HTML, inside the same greeting, logo and footer.
 */
export function EmailVersionPreview({
  template,
  bodyHtml,
  subject,
  ariaLabel,
}: {
  template: EmailTemplate;
  /** Omit for the shipped Default. */
  bodyHtml?: string | null;
  /** The subject line this version would send. */
  subject: string;
  ariaLabel: string;
}) {
  const shipped = bodyHtml == null || bodyHtml.trim() === seedBodyHtml(template).trim();
  const email = shipped ? (
    <BaseEmailTemplatePreview content={template.content} compact />
  ) : (
    <BaseEmailTemplateShell
      greetingName={template.content.greetingName}
      greetingLine={template.content.greetingLine}
      signOff={template.content.signOff}
      teamName={template.content.teamName}
      ariaLabel={ariaLabel}
      compact
    >
      <div
        className="text-body text-text-primary [&_a]:text-text-link [&_p+p]:mt-3"
        dangerouslySetInnerHTML={{ __html: previewHtml(bodyHtml ?? '') }}
      />
    </BaseEmailTemplateShell>
  );
  return (
    <div className="space-y-4">
      <section>
        <h3 className="mb-2 text-h5 text-text-primary">Subject</h3>
        <div className="rounded-md border border-border bg-surface px-3 py-2">
          <p className="break-words text-body-sm text-text-primary">
            {subject.trim() || <span className="text-text-tertiary">No subject</span>}
          </p>
        </div>
      </section>
      <section>
        <h3 className="mb-2 text-h5 text-text-primary">Template</h3>
        <div className="overflow-hidden rounded-xl border border-border">{email}</div>
      </section>
    </div>
  );
}

export function BaseEmailTemplatePreview({
  content,
  compact = false,
}: {
  content: EmailTemplateContent;
  compact?: boolean;
}) {
  const reference = content.platformNotice?.card.rows.find((r) => r.icon === 'reference')?.value;
  return (
    <BaseEmailTemplateShell
      greetingName={content.greetingName}
      greetingLine={content.greetingLine}
      signOff={content.signOff}
      teamName={content.teamName}
      ariaLabel="Email template preview"
      compact={compact}
    >
      {/* A notice's reference sits above the heading as an eyebrow: the first thing read, and
          what the reader quotes to support. */}
      <div className="flex flex-col gap-1.5">
        {reference ? (
          <p className="text-overline uppercase text-text-tertiary">
            Incident ID: <span className="whitespace-nowrap text-text-primary">{reference}</span>
          </p>
        ) : null}
        <h1 className="break-words text-h5 text-text-primary sm:text-h4">{content.heading}</h1>
      </div>
      <EmailTemplateBodySlot content={content} />
    </BaseEmailTemplateShell>
  );
}
