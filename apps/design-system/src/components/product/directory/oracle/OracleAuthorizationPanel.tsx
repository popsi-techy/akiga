'use client';

import * as React from 'react';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import VpnKey from '@mui/icons-material/VpnKey';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import VerifiedUser from '@mui/icons-material/VerifiedUser';
import PlayCircle from '@mui/icons-material/PlayCircle';
import { Button, Card, CopyButton, Dialog, Input, RadioCardGroup, StatusChip, TextAction, Tooltip, useToast } from '@ds/components';
import { formatDateShort } from '@ds/components';
import {
  connectionProblem,
  discardPendingCertificate,
  generateOracleCertificate,
  getOracleConfig,
  saveOracleConnection,
  testOracleConnection,
  type OracleAuthMethod,
  type OracleCertificate,
  type OracleHcmConfig,
} from '@/data/oracle-hcm';
import { download, SecretInput, Steps, TestResult } from './OracleParts';

const METHODS = [
  {
    value: 'certificate',
    label: 'Certificate',
    description: 'Recommended. The product signs each request with a certificate, so no password is stored.',
  },
  {
    value: 'basic',
    label: 'Username and Password',
    description: 'Quicker to set up. The password is sent with every request.',
  },
];

const gated = (block: string | null, button: React.ReactElement) =>
  block ? (
    <Tooltip title={block}>
      <span>{button}</span>
    </Tooltip>
  ) : (
    button
  );

/**
 * Configure › Authorization for Oracle Fusion HCM: where the Fusion pod is, how IGA signs in to it,
 * and a test. Sign-in is one setup, not a list of methods, so it reads as cards in one column:
 * Sign-In, then Certificate when that method is chosen, then Test Connection.
 *
 * Certificate: IGA makes the key pair and keeps the private key. The administrator downloads the
 * certificate and uploads it in Oracle. A new certificate stays Pending and only replaces the
 * Active one when a test passes, so replacing it never cuts off a working connection.
 */
export function OracleAuthorizationPanel({ applicationId, onChanged }: { applicationId: string; onChanged?: () => void }) {
  const toast = useToast();
  const [config, setConfig] = React.useState<OracleHcmConfig | null>(null);
  const [method, setMethod] = React.useState<OracleAuthMethod>('certificate');
  const [podUrl, setPodUrl] = React.useState('');
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [discardOpen, setDiscardOpen] = React.useState(false);

  const load = React.useCallback(() => {
    const c = getOracleConfig(applicationId);
    setConfig(c);
    setMethod(c.method);
    setPodUrl(c.podUrl);
    setUsername(c.username);
    setPassword('');
  }, [applicationId]);
  React.useEffect(() => load(), [load]);

  if (!config) return null;

  const dirty =
    method !== config.method || podUrl.trim().replace(/\/+$/, '') !== config.podUrl || username.trim() !== config.username || password.length > 0;
  const podError = podUrl.trim() && !/^https:\/\/[^\s/]+\.oraclecloud\.com\/?$/i.test(podUrl.trim()) ? 'Enter an address like https://acme.fa.us2.oraclecloud.com' : undefined;
  const saveBlock = !dirty ? 'No changes to save' : podError ? 'Fix the Fusion pod URL first' : null;
  const testBlock = dirty ? 'Save your changes first' : connectionProblem(config);

  const save = () => {
    setConfig(saveOracleConnection(applicationId, { method, podUrl, username, password }));
    setPassword('');
    toast.success('Sign-in saved. Test the connection to use it.');
  };
  const test = () => {
    const next = testOracleConnection(applicationId);
    setConfig(next);
    onChanged?.();
    if (next.lastTest?.ok) toast.success('Connection successful.');
    else toast.error(next.lastTest?.message ?? 'Connection failed.');
  };
  const generate = () => {
    setConfig(generateOracleCertificate(applicationId));
    toast.success('Certificate generated. Download it and upload it in Oracle.');
  };

  const active = config.certificates.find((c) => c.status === 'active');
  const pending = config.certificates.find((c) => c.status === 'pending');
  const savedMethod = config.method;

  return (
    <div className="ds-scroll min-h-0 flex-1 overflow-y-auto pb-6">
      <div className="flex max-w-3xl flex-col gap-4">
        <Card
          title="Sign-In"
          subtitle="Where your Fusion pod is and how the product signs in."
          icon={<VpnKey />}
          padding="md"
          footer={
            <div className="flex justify-end">
              {gated(
                saveBlock,
                <Button disabled={Boolean(saveBlock)} onClick={save}>
                  Save Changes
                </Button>,
              )}
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <Input
              label="Fusion Pod URL"
              required
              placeholder="Enter the pod URL e.g. https://acme.fa.us2.oraclecloud.com"
              hint="The address you sign in to Oracle Fusion at, without a path."
              value={podUrl}
              onChange={(e) => setPodUrl(e.target.value)}
              error={podError}
            />
            <div className="flex flex-col gap-1.5">
              <p className="text-body-sm-medium text-text-primary">Sign-In Method</p>
              <RadioCardGroup
                ariaLabel="Sign-in method"
                columns={2}
                options={METHODS}
                value={method}
                onChange={(v) => setMethod(v as OracleAuthMethod)}
              />
            </div>
            <Input
              label="Integration User"
              required
              placeholder="Enter the Oracle user e.g. iga.integration@acme.com"
              hint="The Oracle user the product acts as. It needs roles to read workers and manage users."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            {method === 'basic' ? (
              <SecretInput
                label="Password"
                required
                stored={config.hasPassword && savedMethod === 'basic'}
                value={password}
                onChange={setPassword}
                hint="Stored encrypted and never shown again."
              />
            ) : null}
          </div>
        </Card>

        {method === 'certificate' ? (
          <Card
            title="Certificate"
            subtitle="Oracle trusts it. The product keeps the private key."
            icon={<VerifiedUser />}
            padding="md"
            action={
              active && !pending ? (
                <Button variant="secondary" size="sm" onClick={generate}>
                  Replace Certificate
                </Button>
              ) : undefined
            }
          >
            {config.certificates.length ? (
              <div className="flex flex-col gap-4">
                <ul className="flex flex-col gap-2">
                  {[...(active ? [active] : []), ...(pending ? [pending] : [])].map((c) => (
                    <CertificateRow
                      key={c.id}
                      cert={c}
                      onDownload={() => download(`iga-oracle-${c.status}.cer`, c.pem)}
                      onDiscard={c.status === 'pending' ? () => setDiscardOpen(true) : undefined}
                    />
                  ))}
                </ul>
                {pending ? (
                  <Steps
                    items={[
                      'Download the new certificate.',
                      <>
                        In Oracle, open <strong className="text-text-primary">Security Console › API Authentication</strong> and add it as an
                        inbound public certificate for the product.
                      </>,
                      active
                        ? 'Test the connection. The new certificate then replaces the active one, which keeps working until then.'
                        : 'Test the connection. The certificate then becomes active.',
                    ]}
                  />
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col items-start gap-4">
                <Steps
                  items={[
                    'Generate a certificate. The product keeps its private key.',
                    <>
                      Download it, then in Oracle open <strong className="text-text-primary">Security Console › API Authentication</strong> and add it
                      as an inbound public certificate for the product.
                    </>,
                    'Test the connection below.',
                  ]}
                />
                <Button startIcon={<VerifiedUser />} onClick={generate}>
                  Generate Certificate
                </Button>
              </div>
            )}
          </Card>
        ) : null}

        <Card
          title="Test Connection"
          subtitle="Signs in and reads a worker."
          icon={<PlayCircle />}
          padding="md"
          action={gated(
            testBlock,
            <Button variant="secondary" size="sm" startIcon={<PlayArrowOutlined />} disabled={Boolean(testBlock)} onClick={test}>
              Test Connection
            </Button>,
          )}
        >
          <TestResult result={config.lastTest} />
        </Card>
      </div>

      <Dialog
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title="Discard the Pending Certificate?"
        confirmLabel="Discard"
        tone="danger"
        onConfirm={() => {
          setConfig(discardPendingCertificate(applicationId));
          setDiscardOpen(false);
          toast.success('Pending certificate discarded.');
        }}
      >
        {active
          ? 'The active certificate keeps working. If you already uploaded the pending one in Oracle, remove it there too.'
          : 'The product cannot sign in until you generate a new certificate.'}
      </Dialog>
    </div>
  );
}

function CertificateRow({ cert, onDownload, onDiscard }: { cert: OracleCertificate; onDownload: () => void; onDiscard?: () => void }) {
  return (
    <li>
      <Card padding="none" variant="flat">
        <div className="flex items-center gap-4 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-body-sm-medium text-text-primary">{cert.status === 'active' ? 'Active Certificate' : 'New Certificate'}</span>
              <StatusChip intent={cert.status === 'active' ? 'success' : 'warning'} label={cert.status === 'active' ? 'Active' : 'Pending'} />
            </div>
            <div className="mt-0.5 flex min-w-0 items-center gap-1 text-caption text-text-secondary">
              <span className="shrink-0 text-text-tertiary">SHA-256</span>
              <span className="truncate font-mono" title={cert.fingerprint}>
                {cert.fingerprint}
              </span>
              <CopyButton value={cert.fingerprint} label="fingerprint" />
            </div>
            <p className="text-caption text-text-secondary">
              {cert.status === 'pending' ? 'Becomes active when a test passes. ' : ''}Expires {formatDateShort(cert.expiresAt)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {onDiscard ? (
              <TextAction size="caption" onClick={onDiscard}>
                Discard
              </TextAction>
            ) : null}
            <Button variant="secondary" size="sm" startIcon={<DownloadOutlined />} onClick={onDownload}>
              Download
            </Button>
          </div>
        </div>
      </Card>
    </li>
  );
}
