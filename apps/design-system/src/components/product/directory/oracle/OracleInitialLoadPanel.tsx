'use client';

import * as React from 'react';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import Dns from '@mui/icons-material/Dns';
import EnhancedEncryption from '@mui/icons-material/EnhancedEncryption';
import FolderZip from '@mui/icons-material/FolderZip';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import CloudDownload from '@mui/icons-material/CloudDownload';
import PlayCircle from '@mui/icons-material/PlayCircle';
import { Button, Card, CopyButton, Input, Switch, Tooltip, useToast } from '@ds/components';
import {
  generatePgpKey,
  getOracleConfig,
  initialLoadProblem,
  saveInitialLoad,
  testInitialLoad,
  type OracleHcmConfig,
  type OracleInitialLoadInput,
} from '@/data/oracle-hcm';
import { download, SecretInput, Steps, TestResult } from './OracleParts';

const fromConfig = (c: OracleHcmConfig): OracleInitialLoadInput => ({
  enabled: c.initialLoad.enabled,
  host: c.initialLoad.host,
  port: c.initialLoad.port,
  username: c.initialLoad.username,
  password: '',
  folder: c.initialLoad.folder,
  hostKeyFingerprint: c.initialLoad.hostKeyFingerprint,
  prefixes: { ...c.initialLoad.prefixes },
  oraclePublicKey: c.initialLoad.oraclePublicKey,
});

const gated = (block: string | null, button: React.ReactElement) =>
  block ? (
    <Tooltip title={block}>
      <span>{button}</span>
    </Tooltip>
  ) : (
    button
  );

/**
 * Configure › Initial Load for Oracle Fusion HCM: on the first sync the server reads a staged HCM
 * Extract file from an SFTP server instead of paging every worker through the REST API, and falls
 * back to the REST API when no file is there. Nothing changes on Reconciliation: the server picks. Its own
 * section, apart from Authorization: it is optional, it signs in to a different server, and it
 * only changes how data is read. Off, nothing below the switch shows.
 *
 * Encryption: IGA makes its PGP key pair and shows only the public key, which the administrator
 * adds to the extract's delivery so Oracle encrypts the files for IGA. The private key never
 * leaves IGA.
 */
export function OracleInitialLoadPanel({ applicationId }: { applicationId: string }) {
  const toast = useToast();
  const [config, setConfig] = React.useState<OracleHcmConfig | null>(null);
  const [draft, setDraft] = React.useState<OracleInitialLoadInput | null>(null);

  React.useEffect(() => {
    const c = getOracleConfig(applicationId);
    setConfig(c);
    setDraft(fromConfig(c));
  }, [applicationId]);

  if (!config || !draft) return null;
  const l = config.initialLoad;
  const set = (p: Partial<OracleInitialLoadInput>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const setPrefix = (k: keyof OracleInitialLoadInput['prefixes'], v: string) =>
    setDraft((d) => (d ? { ...d, prefixes: { ...d.prefixes, [k]: v } } : d));

  const dirty = JSON.stringify({ ...draft, password: '' }) !== JSON.stringify(fromConfig(config)) || draft.password.length > 0;
  const portError = draft.port && !/^\d+$/.test(draft.port) ? 'Enter a number e.g. 22' : undefined;
  const saveBlock = !dirty ? 'No changes to save' : portError ? 'Fix the port first' : null;
  const testBlock = dirty ? 'Save your changes first' : initialLoadProblem(l);

  const save = () => {
    const next = saveInitialLoad(applicationId, draft);
    setConfig(next);
    setDraft(fromConfig(next));
    toast.success(draft.enabled ? 'Initial Load saved. Test it to make sure the product can read the file.' : 'Initial Load turned off. The first sync uses the REST API.');
  };
  const toggle = (on: boolean) => {
    // Turning it off needs no other fields: save it straight away.
    if (!on && l.enabled) {
      const next = saveInitialLoad(applicationId, { ...fromConfig(config), enabled: false });
      setConfig(next);
      setDraft(fromConfig(next));
      toast.success('Initial Load turned off. The first sync uses the REST API.');
      return;
    }
    set({ enabled: on });
  };
  const test = () => {
    const next = testInitialLoad(applicationId);
    setConfig(next);
    if (next.initialLoad.lastTest?.ok) toast.success('Initial Load test successful.');
    else toast.error(next.initialLoad.lastTest?.message ?? 'Initial Load test failed.');
  };
  const generate = () => {
    const next = generatePgpKey(applicationId);
    setConfig(next);
    toast.success('Encryption key generated. Add its public key to the extract delivery.');
  };

  const saveButton = gated(
    saveBlock,
    <Button disabled={Boolean(saveBlock)} onClick={save}>
      Save Changes
    </Button>,
  );

  return (
    <div className="ds-scroll min-h-0 flex-1 overflow-y-auto pb-6">
      <div className="flex max-w-3xl flex-col gap-4">
        <Card
          title="Initial Load from HCM Extract"
          subtitle="Optional. Speeds up the first sync on a large tenant."
          icon={<CloudDownload />}
          padding="md"
          action={<Switch checked={draft.enabled} onChange={(e) => toggle(e.target.checked)} inputProps={{ 'aria-label': 'Read full loads from HCM Extract' }} />}
        >
          <p className="mb-4 text-body-sm text-text-secondary">
            On the first sync, the product reads the worker file HCM Extract left on your SFTP server instead of fetching every worker through the
            REST API, which can be slow or hit limits on a large tenant. With no file there, it uses the REST API as usual. Later syncs always
            use the REST API.
          </p>
          {draft.enabled ? (
            <Steps
              items={[
                'In Oracle, schedule an HCM Extract of workers that delivers to your SFTP server.',
                'Enter the server, the folder and the file names below.',
                'Generate the encryption key and add its public key to the extract delivery.',
                'Save, then test.',
              ]}
            />
          ) : (
            <p className="text-body-sm text-text-secondary">Off: the first sync reads every worker through the REST API.</p>
          )}
        </Card>

        {draft.enabled ? (
          <>
            <Card title="SFTP Server" subtitle="Where HCM Extract delivers the worker files." icon={<Dns />} padding="md">
              <div className="flex flex-col gap-4">
              <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-4">
                <Input label="Host" required placeholder="Enter the host e.g. sftp.acme.com" value={draft.host} onChange={(e) => set({ host: e.target.value })} />
                <Input label="Port" required placeholder="22" value={draft.port} onChange={(e) => set({ port: e.target.value })} error={portError} />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Input label="Username" required placeholder="Enter the SFTP user e.g. hcm-extract" value={draft.username} onChange={(e) => set({ username: e.target.value })} />
                <SecretInput label="Password" required stored={l.hasPassword} value={draft.password} onChange={(v) => set({ password: v })} />
              </div>
                  <Input
                    label="Host Key Fingerprint"
                    placeholder="Enter the fingerprint e.g. SHA256:x3Fq..."
                    hint="Optional. When set, the product only connects if the server presents this key."
                    value={draft.hostKeyFingerprint}
                    onChange={(e) => set({ hostKeyFingerprint: e.target.value })}
                  />
              </div>
            </Card>

            <Card title="Files" subtitle="The folder and the start of each file name." icon={<FolderZip />} padding="md">
              <div className="flex flex-col gap-4">
                <Input label="Folder" required placeholder="/outbound" value={draft.folder} onChange={(e) => set({ folder: e.target.value })} />
                <div className="grid gap-4 md:grid-cols-3">
                  <Input label="Active Workers" required placeholder="ActiveWorkers_" value={draft.prefixes.active} onChange={(e) => setPrefix('active', e.target.value)} />
                  <Input label="Terminated Workers" placeholder="TerminatedWorkers_" value={draft.prefixes.terminated} onChange={(e) => setPrefix('terminated', e.target.value)} />
                  <Input label="Future Hires" placeholder="FutureWorkers_" value={draft.prefixes.future} onChange={(e) => setPrefix('future', e.target.value)} />
                </div>
                <p className="text-caption text-text-secondary">The product reads the newest file for each. Leave Terminated or Future empty when the extract does not deliver them.</p>
              </div>
            </Card>

            <Card
              title="Encryption"
              subtitle="Oracle encrypts the files for the product. The product keeps its private key."
              icon={<EnhancedEncryption />}
              padding="md"
              action={
                l.pgp ? (
                  <Button variant="secondary" size="sm" onClick={generate}>
                    Replace Key
                  </Button>
                ) : undefined
              }
            >
              <div className="flex flex-col gap-4">
                {l.pgp ? (
                  <Card padding="none" variant="flat">
                    <div className="flex items-center gap-4 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-body-sm-medium text-text-primary">miniOrange Public Key</p>
                        <div className="mt-0.5 flex min-w-0 items-center gap-1 text-caption text-text-secondary">
                          <span className="shrink-0 text-text-tertiary">Fingerprint</span>
                          <span className="truncate font-mono" title={l.pgp.fingerprint}>
                            {l.pgp.fingerprint}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <CopyButton value={l.pgp.publicKey} label="public key" />
                        <Button variant="secondary" size="sm" startIcon={<DownloadOutlined />} onClick={() => download('iga-public-key.asc', l.pgp!.publicKey)}>
                          Download
                        </Button>
                      </div>
                    </div>
                  </Card>
                ) : (
                  <div className="flex flex-col items-start gap-3">
                    <p className="text-body-sm text-text-secondary">Generate a key, then add its public key to the extract delivery in Oracle.</p>
                    <Button startIcon={<EnhancedEncryption />} onClick={generate}>
                      Generate Key
                    </Button>
                  </div>
                )}
                <Input
                  label="Oracle Public Key"
                  multiline
                  minRows={3}
                  placeholder="Paste the key e.g. -----BEGIN PGP PUBLIC KEY BLOCK-----"
                  hint="Optional. When set, the product only reads files signed by Oracle."
                  value={draft.oraclePublicKey}
                  onChange={(e) => set({ oraclePublicKey: e.target.value })}
                />
              </div>
            </Card>

            <Card
              title="Test Initial Load"
              subtitle="Signs in to the server, finds the newest file and decrypts it."
              icon={<PlayCircle />}
              padding="md"
              action={gated(
                testBlock,
                <Button variant="secondary" size="sm" startIcon={<PlayArrowOutlined />} disabled={Boolean(testBlock)} onClick={test}>
                  Test
                </Button>,
              )}
            >
              <TestResult result={l.lastTest} />
            </Card>
          </>
        ) : null}

        {dirty ? <div className="flex justify-end">{saveButton}</div> : null}
      </div>
    </div>
  );
}
