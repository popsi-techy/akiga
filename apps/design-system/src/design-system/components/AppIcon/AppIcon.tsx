'use client';

import * as React from 'react';
import WidgetsOutlined from '@mui/icons-material/WidgetsOutlined';

/**
 * AppIcon — compact application mark.
 *
 * Brand logos are the vendor’s current site icon, fetched live (Google’s public
 * favicon service crawls the domain). Unknown names fall back to a first-letter
 * tile so a list stays scannable without every app needing an asset.
 */

export interface AppLogo {
  title: string;
  domain: string;
  /**
   * A logo shipped with the app (under `public/logos`) instead of a fetched site icon —
   * for a standard rather than a vendor (SCIM), whose site has no usable icon. Shown as
   * a wordmark: small and centred in the tile.
   */
  src?: string;
}

export interface AppIconProps {
  /** Application display name (e.g. "SAP S/4HANA Finance"). */
  app?: string;
  /**
   * Extra catalog key when `app` is a custom instance name — typically the
   * app type ("SAP", "Adobe"). Tried before `app`.
   */
  logoFrom?: string;
  size?: number;
  /**
   * Tile fill. `subtle` on canvas, `surface` inside a tinted chip, `wash` the
   * same grey tile with a smaller mark so the logo has air, `outlined` a white
   * tile with a hairline — the treatment when a vendor mark sits on a tinted
   * strip and needs a clear edge. `plain` is the bare mark — no tile, outline or fill —
   * for an application named in a secondary table column (ApplicationCell); an unknown
   * app gets a neutral app glyph rather than a letter floating on nothing.
   */
  variant?: 'subtle' | 'surface' | 'wash' | 'outlined' | 'plain';
}

/**
 * Matched in order, so a longer product name wins over a looser pattern.
 * `domain` is the vendor site whose live icon we load.
 */
const CATALOG: { match: RegExp; logo: AppLogo }[] = [
  // The SCIM standard's wordmark — the face in the "I" — before any vendor pattern.
  { match: /\bscim\b/i, logo: { title: 'SCIM', domain: '', src: '/logos/scim.png' } },
  { match: /google\s*workspace/i, logo: { title: 'Google Workspace', domain: 'workspace.google.com' } },
  { match: /microsoft\s*entra|\bentra\b/i, logo: { title: 'Microsoft Entra', domain: 'entra.microsoft.com' } },
  { match: /active\s*directory/i, logo: { title: 'Active Directory', domain: 'microsoft.com' } },
  { match: /hashicorp/i, logo: { title: 'HashiCorp', domain: 'hashicorp.com' } },
  { match: /cyberark/i, logo: { title: 'CyberArk', domain: 'cyberark.com' } },
  { match: /servicenow/i, logo: { title: 'ServiceNow', domain: 'servicenow.com' } },
  { match: /adobe/i, logo: { title: 'Adobe', domain: 'adobe.com' } },
  { match: /salesforce/i, logo: { title: 'Salesforce', domain: 'salesforce.com' } },
  { match: /zoho/i, logo: { title: 'Zoho CRM', domain: 'zoho.com' } },
  { match: /\baws\b|amazon\s*web\s*services/i, logo: { title: 'AWS', domain: 'aws.amazon.com' } },
  { match: /github/i, logo: { title: 'GitHub', domain: 'github.com' } },
  { match: /slack/i, logo: { title: 'Slack', domain: 'slack.com' } },
  { match: /okta/i, logo: { title: 'Okta', domain: 'okta.com' } },
  { match: /jira|atlassian/i, logo: { title: 'Jira', domain: 'atlassian.com' } },
  { match: /snowflake/i, logo: { title: 'Snowflake', domain: 'snowflake.com' } },
  { match: /workday/i, logo: { title: 'Workday', domain: 'workday.com' } },
  { match: /netsuite/i, logo: { title: 'NetSuite', domain: 'netsuite.com' } },
  { match: /freshdesk/i, logo: { title: 'Freshdesk', domain: 'freshdesk.com' } },
  { match: /sap/i, logo: { title: 'SAP', domain: 'sap.com' } },
  { match: /google/i, logo: { title: 'Google', domain: 'google.com' } },
];

/** Live vendor icon — 128px so a 40px tile stays sharp. */
export function liveAppLogoUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

/**
 * The second source, tried when the first fails. Google's favicon service drops requests
 * now and then, which turned a known app (AWS, Salesforce) into its letter tile at random.
 */
export function fallbackAppLogoUrl(domain: string): string {
  return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`;
}

export function resolveAppIcon(...candidates: Array<string | null | undefined>): AppLogo | null {
  for (const app of candidates) {
    const name = app?.trim();
    if (!name) continue;
    for (const entry of CATALOG) {
      if (entry.match.test(name)) return entry.logo;
    }
  }
  return null;
}

/**
 * The Custom app mark: three filled tiles and a dashed one being added. The type has no vendor
 * logo, so it carries this mark everywhere (catalog, list, detail) instead of a letter.
 */
export function CustomAppGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="2" y="2" width="9" height="9" rx="2" fill="currentColor" opacity="0.35" />
      <rect x="13" y="2" width="9" height="9" rx="2" fill="currentColor" opacity="0.18" />
      <rect x="2" y="13" width="9" height="9" rx="2" fill="currentColor" opacity="0.18" />
      <rect x="13" y="13" width="9" height="9" rx="2" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" />
      <path d="M17.5 15.5v5M15 18h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const isCustomApp = (...names: Array<string | null | undefined>) => names.some((n) => /^\s*custom app\s*$/i.test(n ?? ''));

export function AppIcon({ app, logoFrom, size = 24, variant = 'subtle' }: AppIconProps) {
  const logo = resolveAppIcon(logoFrom, app);
  const custom = !logo && isCustomApp(logoFrom, app);
  // 0: Google's favicon, 1: DuckDuckGo's, 2: both failed — show the letter tile.
  const [attempt, setAttempt] = React.useState(0);
  React.useEffect(() => setAttempt(0), [logo?.domain]);
  const failed = attempt >= 2;
  const liveSrc = logo ? (attempt === 0 ? liveAppLogoUrl(logo.domain) : fallbackAppLogoUrl(logo.domain)) : '';
  const onLogoError = () => setAttempt((a) => a + 1);

  const wash = variant === 'wash';
  const outlined = variant === 'outlined';
  const tile = [
    'inline-flex shrink-0 items-center justify-center',
    wash ? 'rounded-sm' : 'rounded-md',
    outlined
      ? 'border border-border-subtle bg-surface'
      : variant === 'surface'
        ? 'bg-surface'
        : 'bg-subtle',
  ]
    .filter(Boolean)
    .join(' ');
  const letter = app?.trim().charAt(0).toUpperCase() || '?';
  // Outlined keeps a medium (24px) mark in a 32–40 tile so the logo has air
  // inside the hairline; wash is tighter; everything else fills most of the tile.
  const mark = outlined
    ? size >= 32
      ? 24
      : Math.round(size * 0.6)
    : Math.round(size * (wash ? 0.5 : 0.72));
  const tileStyle: React.CSSProperties = { width: size, height: size };

  if (variant === 'plain') {
    const box = 'inline-flex shrink-0 items-center justify-center';
    if (logo && !failed) {
      return (
        <span className={box} style={tileStyle} title={app}>
          {/* eslint-disable-next-line @next/next/no-img-element -- vendor icon; not a layout image */}
          <img
            src={logo.src ?? liveSrc}
            alt=""
            width={size}
            height={size}
            draggable={false}
            referrerPolicy="no-referrer"
            className="object-contain"
            onError={onLogoError}
          />
        </span>
      );
    }
    return (
      <span className={`${box} ${custom ? 'text-icon' : 'text-text-tertiary'}`} style={tileStyle} title={app}>
        {custom ? <CustomAppGlyph size={size} /> : <WidgetsOutlined sx={{ fontSize: size }} />}
      </span>
    );
  }

  if (logo?.src) {
    // A wordmark, not a square glyph: kept small and centred so it sits inside the tile.
    // `multiply` drops the image's white ground onto the tile's grey.
    return (
      <span className={tile} style={tileStyle} title={app}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static logo asset; not a layout image */}
        <img
          src={logo.src}
          alt=""
          width={Math.round(size * 0.66)}
          draggable={false}
          className="h-auto object-contain mix-blend-multiply"
        />
      </span>
    );
  }

  if (custom) {
    return (
      <span className={`${tile} text-icon`} style={tileStyle} title={app}>
        <CustomAppGlyph size={Math.round(size * (wash ? 0.5 : outlined ? 0.6 : 0.64))} />
      </span>
    );
  }

  if (!logo || failed) {
    return (
      <span className={`${tile} text-caption-strong text-text-secondary`} style={tileStyle} title={app}>
        {letter}
      </span>
    );
  }

  return (
    <span className={tile} style={tileStyle} title={app}>
      {/* eslint-disable-next-line @next/next/no-img-element -- live vendor icon; not a layout image */}
      <img
        src={liveSrc}
        alt=""
        width={mark}
        height={mark}
        draggable={false}
        referrerPolicy="no-referrer"
        className="object-contain"
        onError={onLogoError}
      />
    </span>
  );
}

export default AppIcon;
