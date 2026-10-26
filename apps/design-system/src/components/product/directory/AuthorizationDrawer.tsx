'use client';

import * as React from 'react';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import LoginOutlined from '@mui/icons-material/LoginOutlined';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import { Button, Drawer, FormSection, Input, ModeBar, SegmentedControl, Select, Tooltip, useToast } from '@ds/components';
import {
  GRANT_TYPES,
  METHOD_LABEL,
  emptyOAuth,
  grantUsesUserAgent,
  saveAuthorization,
  setAuthorized,
  suggestedAuthorizationName,
  type AppAuthorization,
  type AuthMethod,
  type CredentialsIn,
  type GrantType,
  type OAuthConfig,
} from '@/data/provisioning-auth';

/** Every method a REST connector meets in practice. None is "coming soon": a disabled
    tab that looks clickable reads as a broken one. */
const METHODS: AuthMethod[] = ['basic', 'bearer', 'oauth2', 'custom'];

const METHOD_ICON: Record<AuthMethod, React.ReactNode> = {
  basic: <PersonOutline sx={{ fontSize: 18 }} />,
  bearer: <VpnKeyOutlined sx={{ fontSize: 18 }} />,
  oauth2: <LoginOutlined sx={{ fontSize: 18 }} />,
  custom: <TuneOutlined sx={{ fontSize: 18 }} />,
};

/**
 * How IGA signs in to an application.
 *
 * Basic and OAuth 2.0 ask for entirely different things, so the form below the
 * method switcher is replaced rather than extended — and OAuth's own split is
 * request (what we send the provider) versus response (what we read back),
 * which is the order you fill them in and the order they fail in.
 *
 * The request is four jobs, not a field list: how the handshake starts, who
 * IGA is, which URLs it calls, and how the token request is shaped. FormSection
 * is the group — heading and a hairline, not a card (ADR-0013). The method
 * itself is a ModeBar in the drawer subheader, because it chooses which form
 * you are filling and must stay visible while that form scrolls (ADR-0014).
 * OAuth's Request / Response tabs pin in the toolbar for the same reason.
 *
 * Secrets are write-only. An existing password is never loaded back into the
 * field; leaving it untouched keeps the stored one.
 */
export function AuthorizationDrawer({
  open,
  applicationId,
  existing,
  onClose,
  onSaved,
}: {
  open: boolean;
  applicationId: string;
  /** Null when adding. */
  existing: AppAuthorization | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [method, setMethod] = React.useState<AuthMethod>('basic');
  const [name, setName] = React.useState('');
  const [nameEdited, setNameEdited] = React.useState(false);
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [oauth, setOAuth] = React.useState<OAuthConfig>(() => emptyOAuth(applicationId));
  const [clientSecret, setClientSecret] = React.useState('');
  const [showSecret, setShowSecret] = React.useState(false);
  const [token, setToken] = React.useState('');
  const [showToken, setShowToken] = React.useState(false);
  const [headerPrefix, setHeaderPrefix] = React.useState('Bearer');
  const [keyLocation, setKeyLocation] = React.useState<'header' | 'query'>('header');
  const [keyName, setKeyName] = React.useState('');
  const [keyValue, setKeyValue] = React.useState('');
  const [showKey, setShowKey] = React.useState(false);
  const [section, setSection] = React.useState('request');
  const [touched, setTouched] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const initialMethod = existing?.method ?? 'basic';
    setMethod(initialMethod);
    setName(existing?.name ?? suggestedAuthorizationName(applicationId, initialMethod, { excludeId: existing?.id }));
    setNameEdited(false);
    setUsername(existing?.basic?.username ?? '');
    setPassword('');
    setShowPassword(false);
    setOAuth(existing?.oauth ? { ...emptyOAuth(applicationId), ...existing.oauth } : emptyOAuth(applicationId));
    setClientSecret('');
    setShowSecret(false);
    setToken('');
    setShowToken(false);
    setHeaderPrefix(existing?.bearer?.headerPrefix ?? 'Bearer');
    setKeyLocation(existing?.custom?.location ?? 'header');
    setKeyName(existing?.custom?.key ?? '');
    setKeyValue('');
    setShowKey(false);
    setSection('request');
    setTouched(false);
  }, [open, existing, applicationId]);

  React.useEffect(() => {
    if (!open || existing || nameEdited) return;
    setName(suggestedAuthorizationName(applicationId, method));
  }, [open, existing, nameEdited, method, applicationId]);

  const set = <K extends keyof OAuthConfig>(key: K, value: OAuthConfig[K]) =>
    setOAuth((o) => ({ ...o, [key]: value }));

  const keptPassword = Boolean(existing?.basic?.hasPassword);
  const keptSecret = Boolean(existing?.oauth?.hasClientSecret);
  const keptToken = Boolean(existing?.bearer?.hasToken);
  const keptKey = Boolean(existing?.custom?.hasValue);
  const usesUserAgent = grantUsesUserAgent(oauth.grantType);

  const required = (value: string, kept = false) => (touched && !value.trim() && !kept ? 'Required.' : undefined);

  const oauthRequestDone =
    name.trim() !== '' &&
    oauth.clientId.trim() !== '' &&
    (clientSecret.trim() !== '' || keptSecret) &&
    oauth.tokenEndpoint.trim() !== '' &&
    oauth.scope.trim() !== '' &&
    (!usesUserAgent || oauth.authorizationEndpoint.trim() !== '');

  const oauthResponseDone =
    oauth.accessTokenKey.trim() !== '' && oauth.expiresInKey.trim() !== '';

  const valid =
    name.trim() !== '' &&
    (method === 'basic'
      ? username.trim() !== '' && (password.trim() !== '' || keptPassword)
      : method === 'bearer'
        ? token.trim() !== '' || keptToken
        : method === 'custom'
          ? keyName.trim() !== '' && (keyValue.trim() !== '' || keptKey)
          : oauthRequestDone && oauthResponseDone);

  const persist = (authorizeAfter: boolean) => {
    setTouched(true);
    if (!valid) {
      // OAuth hides half its fields behind a tab, so an invalid save has to say
      // where the problem is rather than leaving the user staring at a valid form.
      if (method === 'oauth2') {
        if (!oauthRequestDone) setSection('request');
        else if (!oauthResponseDone) setSection('response');
      }
      return;
    }
    const record = saveAuthorization({
      id: existing?.id,
      applicationId,
      name: name.trim(),
      method,
      basic: method === 'basic' ? { username: username.trim(), hasPassword: password.trim() !== '' || keptPassword } : undefined,
      bearer:
        method === 'bearer'
          ? { hasToken: token.trim() !== '' || keptToken, headerPrefix: headerPrefix.trim() || 'Bearer' }
          : undefined,
      custom:
        method === 'custom'
          ? { location: keyLocation, key: keyName.trim(), hasValue: keyValue.trim() !== '' || keptKey }
          : undefined,
      oauth: method === 'oauth2' ? { ...oauth, hasClientSecret: clientSecret.trim() !== '' || keptSecret } : undefined,
    });
    if (authorizeAfter) {
      setAuthorized(record.id, true);
      toast.success(`Authorized with ${METHOD_LABEL[method]}.`);
    } else {
      toast.success(
        existing ? 'Authorization updated. Authorize again to reconnect.' : 'Authorization saved. Authorize it to connect.',
      );
    }
    onSaved();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<ShieldOutlined sx={{ fontSize: 22 }} />}
      title={existing ? 'Edit Authorization' : 'Add Authorization'}
      subtitle="Credentials IGA uses to authenticate when calling this application."
      width={560}
      subheader={
        <ModeBar
          ariaLabel="Authentication method"
          value={method}
          onChange={(v) => setMethod(v as AuthMethod)}
          options={METHODS.map((m) => ({ value: m, label: METHOD_LABEL[m], icon: METHOD_ICON[m] }))}
        />
      }
      toolbar={
        method === 'oauth2' ? (
          <>
            <div className="pb-3">
              <Input
                label="Authorization Name"
                required
                hint="How this authorization appears in lists and when you pick one for an event."
                placeholder={suggestedAuthorizationName(applicationId, method, { excludeId: existing?.id })}
                value={name}
                onChange={(e) => {
                  setNameEdited(true);
                  setName(e.target.value);
                }}
                error={required(name)}
              />
            </div>
            {/* A view switch inside a drawer: SegmentedControl, as in the API call drawer. */}
            <div className="pb-3">
              <SegmentedControl
                variant="view"
                ariaLabel="OAuth configuration"
                options={[
                  { value: 'request', label: 'Request' },
                  { value: 'response', label: 'Response' },
                ]}
                value={section}
                onChange={setSection}
              />
            </div>
          </>
        ) : undefined
      }
      footer={
        <>
          {/* Three actions: Cancel drops to tertiary so the two saves are the only outlined and
              filled buttons, and the one that does nothing reads as the quietest. */}
          <Button variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="secondary" onClick={() => persist(false)}>
            Save
          </Button>
          <Button onClick={() => persist(true)}>Save and Authorize</Button>
        </>
      }
    >
      {method === 'basic' && (
        <div className="space-y-4">
          <Input
            label="Authorization Name"
            required
            hint="How this authorization appears in lists and when you pick one for an event."
            placeholder={suggestedAuthorizationName(applicationId, method, { excludeId: existing?.id })}
            value={name}
            onChange={(e) => {
              setNameEdited(true);
              setName(e.target.value);
            }}
            error={required(name)}
          />
          <Input
            label="Username"
            required
            placeholder="Enter the username e.g. svc-iga@acme.com"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            error={required(username)}
          />
          <Input
            label="Password"
            required={!keptPassword}
            hint="Stored encrypted and never shown again. To change it, type a new one."
            type={showPassword ? 'text' : 'password'}
            placeholder={keptPassword ? 'Unchanged — type to replace' : 'Enter password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={required(password, keptPassword)}
            endAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide Password' : 'Show Password'}
                className="rounded-md p-0.5 text-icon hover:bg-surface-hover"
              >
                {showPassword ? (
                  <VisibilityOffOutlined sx={{ fontSize: 18 }} />
                ) : (
                  <VisibilityOutlined sx={{ fontSize: 18 }} />
                )}
              </button>
            }
          />
        </div>
      )}

      {method === 'bearer' && (
        <div className="space-y-4">
          <Input
            label="Authorization Name"
            required
            hint="How this authorization appears in lists and when you pick one for an event."
            placeholder={suggestedAuthorizationName(applicationId, method, { excludeId: existing?.id })}
            value={name}
            onChange={(e) => {
              setNameEdited(true);
              setName(e.target.value);
            }}
            error={required(name)}
          />
          <Input
            label="Token"
            required={!keptToken}
            hint="Stored encrypted and never shown again. To change it, type a new one."
            type={showToken ? 'text' : 'password'}
            placeholder={keptToken ? 'Unchanged — type to replace' : 'Paste the token'}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            error={required(token, keptToken)}
            endAdornment={<RevealButton shown={showToken} onToggle={() => setShowToken((v) => !v)} what="token" />}
          />
          <Input
            label="Header Prefix"
            hint="The word before the token in the Authorization header. Change it only when the application documents another, such as Token or SSWS."
            value={headerPrefix}
            onChange={(e) => setHeaderPrefix(e.target.value)}
            helperText={`Sent as: Authorization: ${headerPrefix.trim() || 'Bearer'} ••••••`}
          />
        </div>
      )}

      {method === 'custom' && (
        <div className="space-y-4">
          <Input
            label="Authorization Name"
            required
            hint="How this authorization appears in lists and when you pick one for an event."
            placeholder={suggestedAuthorizationName(applicationId, method, { excludeId: existing?.id })}
            value={name}
            onChange={(e) => {
              setNameEdited(true);
              setName(e.target.value);
            }}
            error={required(name)}
          />
          <Select
            label="Send the Key In"
            options={[
              { value: 'header', label: 'Request Header' },
              { value: 'query', label: 'Query Parameter' },
            ]}
            value={keyLocation}
            onChange={(v) => setKeyLocation(v as 'header' | 'query')}
            helperText="A header keeps the key out of server and proxy logs. Use a query parameter only when the application requires it."
          />
          <Input
            label={keyLocation === 'header' ? 'Header Name' : 'Parameter Name'}
            required
            placeholder={keyLocation === 'header' ? 'Enter the header e.g. X-API-Key' : 'Enter the parameter e.g. api_key'}
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            error={required(keyName)}
          />
          <Input
            label="API Key"
            required={!keptKey}
            hint="Stored encrypted and never shown again. To change it, type a new one."
            type={showKey ? 'text' : 'password'}
            placeholder={keptKey ? 'Unchanged — type to replace' : 'Paste the API key'}
            value={keyValue}
            onChange={(e) => setKeyValue(e.target.value)}
            error={required(keyValue, keptKey)}
            endAdornment={<RevealButton shown={showKey} onToggle={() => setShowKey((v) => !v)} what="API key" />}
          />
        </div>
      )}

      {method === 'oauth2' && section === 'request' && (
        <>
              <FormSection title="Authorization Flow" icon={<LoginOutlined sx={{ fontSize: 18 }} />}>
                <Select
                  label="Grant Type"
                  options={GRANT_TYPES.map((g) => ({ value: g.value, label: g.label }))}
                  value={oauth.grantType}
                  onChange={(v) => set('grantType', v as GrantType)}
                />
                {usesUserAgent ? (
                  // IGA owns this URL — it is here to be copied, not edited.
                  <Input
                    copyable
                    label="Redirect URL"
                    hint="IGA's callback. Register this exact URL with the provider — a mismatch is rejected before any error you can read."
                    value={oauth.redirectUrl}
                  />
                ) : null}
              </FormSection>

              <FormSection spaced title="Client Credentials" icon={<VpnKeyOutlined sx={{ fontSize: 18 }} />}>
                <Input
                  label="Client ID"
                  required
                  placeholder="Paste the client ID e.g. 0oa8f2k1x9QzLm4d7"
                  value={oauth.clientId}
                  onChange={(e) => set('clientId', e.target.value)}
                  error={required(oauth.clientId)}
                />
                <Input
                  label="Client Secret"
                  required={!keptSecret}
                  hint="Stored encrypted and never shown again. To change it, type a new one."
                  type={showSecret ? 'text' : 'password'}
                  placeholder={keptSecret ? 'Unchanged — type to replace' : 'Paste the client secret'}
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  error={required(clientSecret, keptSecret)}
                  endAdornment={
                    <button
                      type="button"
                      onClick={() => setShowSecret((v) => !v)}
                      aria-label={showSecret ? 'Hide Client Secret' : 'Show Client Secret'}
                      className="rounded-md p-0.5 text-icon hover:bg-surface-hover"
                    >
                      {showSecret ? (
                        <VisibilityOffOutlined sx={{ fontSize: 18 }} />
                      ) : (
                        <VisibilityOutlined sx={{ fontSize: 18 }} />
                      )}
                    </button>
                  }
                />
              </FormSection>

              <FormSection spaced title="Endpoints" icon={<LinkOutlined sx={{ fontSize: 18 }} />}>
                {usesUserAgent ? (
                  <Input
                    label="Authorization Endpoint"
                    required
                    hint="Where the user is sent to approve access."
                    placeholder="Enter the URL e.g. https://login.acme.com/oauth2/authorize"
                    value={oauth.authorizationEndpoint}
                    onChange={(e) => set('authorizationEndpoint', e.target.value)}
                    error={required(oauth.authorizationEndpoint)}
                  />
                ) : null}
                <Input
                  label="Token Endpoint"
                  required
                  hint="Where IGA exchanges the code for a token, and refreshes it later."
                  placeholder="Enter the URL e.g. https://login.acme.com/oauth2/token"
                  value={oauth.tokenEndpoint}
                  onChange={(e) => set('tokenEndpoint', e.target.value)}
                  error={required(oauth.tokenEndpoint)}
                />
                <Input
                  label="User Information Endpoint"
                  hint="OIDC userinfo. Leave blank if the provider does not publish one."
                  placeholder="Enter the URL e.g. https://login.acme.com/oauth2/userinfo"
                  value={oauth.userInfoEndpoint}
                  onChange={(e) => set('userInfoEndpoint', e.target.value)}
                />
              </FormSection>

              <FormSection spaced
                title="Authentication Configuration"
                icon={<TuneOutlined sx={{ fontSize: 18 }} />}
              >
                <Select
                  label="Client Authentication Method"
                  options={[
                    { value: 'body', label: 'Request Body' },
                    { value: 'header', label: 'Authorization Header' },
                  ]}
                  value={oauth.credentialsIn}
                  onChange={(v) => set('credentialsIn', v as CredentialsIn)}
                />
                <Input
                  label="Scope"
                  required
                  hint="Space-separated. Ask for the least the connector needs — every extra scope is access IGA holds but does not use."
                  placeholder="Enter scopes separated by spaces e.g. users:read groups:write"
                  value={oauth.scope}
                  onChange={(e) => set('scope', e.target.value)}
                  error={required(oauth.scope)}
                />
              </FormSection>
        </>
      )}

      {method === 'oauth2' && section === 'response' && (
        <>
              <FormSection title="Access Token" icon={<LockOpenOutlined sx={{ fontSize: 18 }} />}>
                <Input
                  label="Access Token Key"
                  required
                  value={oauth.accessTokenKey}
                  onChange={(e) => set('accessTokenKey', e.target.value)}
                  error={required(oauth.accessTokenKey)}
                />
                <Input
                  label="Access Token Expiry Key"
                  required
                  value={oauth.expiresInKey}
                  onChange={(e) => set('expiresInKey', e.target.value)}
                  error={required(oauth.expiresInKey)}
                />
              </FormSection>
              <FormSection spaced title="Refresh Token" icon={<RefreshOutlined sx={{ fontSize: 18 }} />}>
                <Input
                  label="Refresh Token Key"
                  value={oauth.refreshTokenKey}
                  onChange={(e) => set('refreshTokenKey', e.target.value)}
                />
                <Input
                  label="Refresh Token Expiry Key"
                  value={oauth.refreshExpiresInKey}
                  onChange={(e) => set('refreshExpiresInKey', e.target.value)}
                />
              </FormSection>
              <FormSection spaced title="Token Type" icon={<LabelOutlined sx={{ fontSize: 18 }} />}>
                <Input
                  label="Token Type"
                  hint="Almost always Bearer. Change only when the provider’s token_type is something else."
                  value={oauth.tokenType}
                  onChange={(e) => set('tokenType', e.target.value)}
                />
              </FormSection>
        </>
      )}
    </Drawer>
  );
}

function RevealButton({ shown, onToggle, what }: { shown: boolean; onToggle: () => void; what: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? `Hide ${what}` : `Show ${what}`}
      className="rounded-md p-0.5 text-icon hover:bg-surface-hover"
    >
      {shown ? <VisibilityOffOutlined sx={{ fontSize: 18 }} /> : <VisibilityOutlined sx={{ fontSize: 18 }} />}
    </button>
  );
}
