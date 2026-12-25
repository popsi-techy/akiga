'use client';

import * as React from 'react';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import {
  Input,
  Select,
  SettingsPage,
  SettingsRow,
  SettingsSection,
  SettingsStack,
  useToast,
  IconButton,
} from '@ds/components';
import {
  SSO_OAUTH_PROVIDERS,
  getSystemSettings,
  saveSsoOauthSettings,
  type SsoOauthProvider,
  type SsoOauthSettings,
} from '@/data/system-settings';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import {
  SettingsDenied,
  same,
  useAdminSettings,
  useSettingsCrumbs,
} from './SettingsChrome';

const SECTION = getSystemSettingsSection('sso-oauth')!;

function Control({ children }: { children: React.ReactNode }) {
  return <div className="w-[320px]">{children}</div>;
}

function CopyableControl({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <Control>
      <Input size="sm" withCopy aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </Control>
  );
}

export function SsoOauthSettingsPage({
  hub,
}: {
  hub?: { label: string; href: string };
} = {}) {
  useSettingsCrumbs(SECTION.title, hub);
  const allowed = useAdminSettings();
  const toast = useToast();
  const [value, setValue] = React.useState<SsoOauthSettings | null>(null);
  const [saved, setSaved] = React.useState<SsoOauthSettings | null>(null);
  const [showSecret, setShowSecret] = React.useState(false);

  React.useEffect(() => {
    const next = getSystemSettings().ssoOauth;
    setValue(next);
    setSaved(next);
  }, []);

  if (!allowed) return <SettingsDenied />;
  if (!value || !saved) {
    return (
      <SettingsPage title={SECTION.title} description={SECTION.pageDescription}>
        <p className="text-body-sm text-text-secondary">Loading settings…</p>
      </SettingsPage>
    );
  }

  const dirty = !same(value, saved);
  const set =
    <K extends keyof SsoOauthSettings>(key: K) =>
    (next: SsoOauthSettings[K]) =>
      setValue({ ...value, [key]: next });

  const nameOk = value.configurationName.trim() !== '';

  const save = () => {
    if (!nameOk) return;
    setSaved(saveSsoOauthSettings(value));
    toast.success('SSO OAuth settings saved.');
  };

  const reset = () => setValue(saved);

  return (
    <SettingsPage title={SECTION.title} description={SECTION.pageDescription}>
      <SettingsSection
        id="sso-oauth-heading"
        title="OAuth Configuration"
        onReset={reset}
        resetDisabled={!dirty}
        onSave={save}
        saveDisabled={!dirty || !nameOk}
      >
        <SettingsStack>
          <SettingsRow
            surface="subtle"
            title="Configuration Name"
            description="A label so admins can tell this IdP registration apart."
          >
            <Control>
              <Input
                size="sm"
                required
                value={value.configurationName}
                error={value.configurationName.trim() ? undefined : 'Enter a configuration name.'}
                onChange={(e) => set('configurationName')(e.target.value)}
                inputProps={{ 'aria-label': 'Configuration Name' }}
              />
            </Control>
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="Provider"
            description="The identity provider this configuration talks to."
          >
            <Control>
              <Select
                size="sm"
                options={SSO_OAUTH_PROVIDERS}
                value={value.provider}
                onChange={(provider) => set('provider')(provider as SsoOauthProvider)}
                ariaLabel="Provider"
              />
            </Control>
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="Client ID"
            description="The OAuth client identifier issued by the IdP."
          >
            <Control>
              <Input
                size="sm"
                value={value.clientId}
                onChange={(e) => set('clientId')(e.target.value)}
                inputProps={{ 'aria-label': 'Client ID' }}
              />
            </Control>
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="Client Secret"
            description="The OAuth client secret issued by the IdP."
          >
            <Control>
              <Input
                size="sm"
                type={showSecret ? 'text' : 'password'}
                value={value.clientSecret}
                onChange={(e) => set('clientSecret')(e.target.value)}
                autoComplete="new-password"
                inputProps={{ 'aria-label': 'Client Secret' }}
                endAdornment={
                  <IconButton
                    size="xs"
                    label={showSecret ? 'Hide Client Secret' : 'Show Client Secret'}
                    icon={showSecret ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
                    onClick={() => setShowSecret((v) => !v)}
                  />
                }
              />
            </Control>
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="Authorization URL"
            description="Where users are sent to authenticate."
          >
            <CopyableControl
              label="Authorization URL"
              value={value.authorizationUrl}
              onChange={set('authorizationUrl')}
            />
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="Token URL"
            description="Where the product exchanges the authorization code for tokens."
          >
            <CopyableControl
              label="Token URL"
              value={value.tokenUrl}
              onChange={set('tokenUrl')}
            />
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="User Info URL"
            description="Where the product fetches the authenticated user's profile."
          >
            <CopyableControl
              label="User Info URL"
              value={value.userInfoUrl}
              onChange={set('userInfoUrl')}
            />
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="Redirect URI"
            description="Must match the redirect URI registered in the IdP exactly."
          >
            <CopyableControl
              label="Redirect URI"
              value={value.redirectUri}
              onChange={set('redirectUri')}
            />
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            title="Grant Type"
            description="The OAuth grant this login flow uses."
          >
            <Control>
              <Input
                size="sm"
                value={value.grantType}
                onChange={(e) => set('grantType')(e.target.value)}
                inputProps={{ 'aria-label': 'Grant Type' }}
              />
            </Control>
          </SettingsRow>
          <SettingsRow
            surface="subtle"
            align="start"
            title="IdP RSA Public Key (PEM)"
            description="Used to validate id_token signatures from the IdP."
          >
            <Control>
              <Input
                size="sm"
                multiline
                minRows={4}
                value={value.idpRsaPublicKey}
                onChange={(e) => set('idpRsaPublicKey')(e.target.value)}
                inputProps={{ 'aria-label': 'IdP RSA Public Key (PEM)' }}
              />
            </Control>
          </SettingsRow>
        </SettingsStack>
      </SettingsSection>
    </SettingsPage>
  );
}
