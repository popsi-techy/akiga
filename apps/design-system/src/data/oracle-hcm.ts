/**
 * Oracle Fusion HCM — how IGA signs in to an Oracle Fusion pod, and the optional Initial Load
 * that reads HCM Extract files from an SFTP server.
 *
 * Two sign-in methods. Certificate (recommended): IGA makes a key pair, keeps the private key,
 * and the administrator uploads the public certificate in Oracle's Security Console; IGA then
 * signs each request with it, so no password is stored. Username and Password: Basic sign-in
 * as the integration user.
 *
 * A new certificate starts Pending and only replaces the Active one after a test succeeds, so
 * replacing a certificate never cuts off a connection that works.
 *
 * Initial Load: HCM Extract stages worker files (active, terminated, future) on an SFTP server,
 * encrypted with IGA's PGP public key. On the first sync the server reads them instead of paging
 * every worker through the REST API; with no file there it falls back to the REST API. Later
 * syncs always use the REST API. It is a server setting: nothing changes on Reconciliation.
 *
 * Secrets are write-only: a stored password is a flag, never read back.
 */
import { getOnboardedApplication } from './applications-store';
import { listAuthorizations, saveAuthorization } from './provisioning-auth';

export const ORACLE_HCM_TYPE_ID = 'at-oracle-hcm';

export type OracleAuthMethod = 'certificate' | 'basic';

export interface OracleCertificate {
  id: string;
  status: 'pending' | 'active';
  /** SHA-256, the value Oracle shows next to an uploaded certificate. */
  fingerprint: string;
  pem: string;
  createdAt: string;
  expiresAt: string;
}

export interface OracleTestResult {
  ok: boolean;
  at: string;
  message: string;
}

export interface OracleInitialLoad {
  enabled: boolean;
  host: string;
  port: string;
  username: string;
  hasPassword: boolean;
  folder: string;
  hostKeyFingerprint: string;
  prefixes: { active: string; terminated: string; future: string };
  /** IGA's PGP key: only the public half is ever shown. */
  pgp: { publicKey: string; fingerprint: string; createdAt: string } | null;
  /** Optional: checks each file is signed by Oracle. */
  oraclePublicKey: string;
  lastTest?: OracleTestResult;
}

export interface OracleHcmConfig {
  applicationId: string;
  method: OracleAuthMethod;
  podUrl: string;
  username: string;
  hasPassword: boolean;
  certificates: OracleCertificate[];
  lastTest?: OracleTestResult;
  initialLoad: OracleInitialLoad;
  updatedAt: string;
}

const STORE_KEY = 'iga.oracleHcm.v1';
const hasWindow = () => typeof window !== 'undefined';

const emptyInitialLoad = (): OracleInitialLoad => ({
  enabled: false,
  host: '',
  port: '22',
  username: '',
  hasPassword: false,
  folder: '/outbound',
  hostKeyFingerprint: '',
  prefixes: { active: 'ActiveWorkers_', terminated: 'TerminatedWorkers_', future: 'FutureWorkers_' },
  pgp: null,
  oraclePublicKey: '',
});

const emptyConfig = (applicationId: string): OracleHcmConfig => ({
  applicationId,
  method: 'certificate',
  podUrl: '',
  username: '',
  hasPassword: false,
  certificates: [],
  initialLoad: emptyInitialLoad(),
  updatedAt: new Date().toISOString(),
});

function read(): Record<string, OracleHcmConfig> {
  if (!hasWindow()) return {};
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '{}') as Record<string, OracleHcmConfig>;
  } catch {
    return {};
  }
}
function write(s: Record<string, OracleHcmConfig>) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

/** True for an application onboarded from the Oracle Fusion HCM type. */
export function isOracleHcmApplication(applicationId: string): boolean {
  return getOnboardedApplication(applicationId)?.appTypeId === ORACLE_HCM_TYPE_ID;
}

export function getOracleConfig(applicationId: string): OracleHcmConfig {
  return read()[applicationId] ?? emptyConfig(applicationId);
}

function put(config: OracleHcmConfig): OracleHcmConfig {
  const s = read();
  const next = { ...config, updatedAt: new Date().toISOString() };
  s[config.applicationId] = next;
  write(s);
  return next;
}

/* ------------------------------------------------------------------ sign-in */

export interface OracleConnectionInput {
  method: OracleAuthMethod;
  podUrl: string;
  username: string;
  /** Typed this time; empty keeps the stored one. */
  password: string;
}

/** Saving what IGA signs in with invalidates the last test: it has to pass again. */
export function saveOracleConnection(applicationId: string, input: OracleConnectionInput): OracleHcmConfig {
  const cur = getOracleConfig(applicationId);
  return put({
    ...cur,
    method: input.method,
    podUrl: input.podUrl.trim().replace(/\/+$/, ''),
    username: input.username.trim(),
    hasPassword: input.method === 'basic' && (cur.hasPassword || input.password.length > 0),
    lastTest: undefined,
  });
}

/** Why the sign-in cannot be tested yet, or null. */
export function connectionProblem(c: OracleHcmConfig): string | null {
  if (!/^https:\/\/[^\s/]+\.oraclecloud\.com$/i.test(c.podUrl)) return 'Enter the Fusion pod URL first';
  if (!c.username) return 'Enter the integration user first';
  if (c.method === 'basic' && !c.hasPassword) return 'Enter the password first';
  if (c.method === 'certificate' && !c.certificates.length) return 'Generate a certificate first';
  return null;
}

const hex = (n: number) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0'))
    .join(':')
    .toUpperCase();
const pemBody = () =>
  Array.from({ length: 12 }, () =>
    Array.from({ length: 64 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[Math.floor(Math.random() * 64)]).join(''),
  ).join('\n');

/** A new key pair. The certificate waits as Pending until a test succeeds with it. */
export function generateOracleCertificate(applicationId: string): OracleHcmConfig {
  const cur = getOracleConfig(applicationId);
  const now = new Date();
  const cert: OracleCertificate = {
    id: `cert-${Math.random().toString(36).slice(2, 8)}`,
    status: 'pending',
    fingerprint: hex(32),
    pem: `-----BEGIN CERTIFICATE-----\n${pemBody()}\n-----END CERTIFICATE-----\n`,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 2 * 365 * 86_400_000).toISOString(),
  };
  // One Pending at a time: a new one replaces a pending one that was never tested.
  const certificates = [...cur.certificates.filter((c) => c.status === 'active'), cert];
  return put({ ...cur, certificates });
}

/** Drop a Pending certificate that was never put to use. */
export function discardPendingCertificate(applicationId: string): OracleHcmConfig {
  const cur = getOracleConfig(applicationId);
  return put({ ...cur, certificates: cur.certificates.filter((c) => c.status === 'active') });
}

/**
 * Prototype test: passes when everything needed is there. On success a Pending certificate
 * becomes the Active one, and the application counts as authorized.
 */
export function testOracleConnection(applicationId: string): OracleHcmConfig {
  const cur = getOracleConfig(applicationId);
  const problem = connectionProblem(cur);
  const at = new Date().toISOString();
  if (problem) return put({ ...cur, lastTest: { ok: false, at, message: problem } });

  const pending = cur.certificates.find((c) => c.status === 'pending');
  const certificates =
    cur.method === 'certificate' && pending
      ? [{ ...pending, status: 'active' as const }]
      : cur.certificates;
  const next = put({
    ...cur,
    certificates,
    lastTest: {
      ok: true,
      at,
      message:
        cur.method === 'certificate' && pending
          ? 'Signed in with the new certificate and read workers. It is now the active one.'
          : 'Signed in and read workers from the Fusion pod.',
    },
  });
  markAuthorized(applicationId, next);
  return next;
}

/** The connection surface and the Authorized chip read the shared authorizations list. */
function markAuthorized(applicationId: string, c: OracleHcmConfig) {
  const existing = listAuthorizations(applicationId).find((a) => a.id === `auth-oracle-${applicationId}`);
  saveAuthorization({
    id: existing?.id ?? `auth-oracle-${applicationId}`,
    applicationId,
    name: c.method === 'certificate' ? 'Oracle Certificate' : 'Oracle Basic',
    method: c.method === 'certificate' ? 'custom' : 'basic',
    basic: c.method === 'basic' ? { username: c.username, hasPassword: true } : undefined,
    authorized: true,
  });
}

/* ------------------------------------------------------------------ initial load */

export interface OracleInitialLoadInput {
  enabled: boolean;
  host: string;
  port: string;
  username: string;
  password: string;
  folder: string;
  hostKeyFingerprint: string;
  prefixes: { active: string; terminated: string; future: string };
  oraclePublicKey: string;
}

export function saveInitialLoad(applicationId: string, input: OracleInitialLoadInput): OracleHcmConfig {
  const cur = getOracleConfig(applicationId);
  return put({
    ...cur,
    initialLoad: {
      ...cur.initialLoad,
      enabled: input.enabled,
      host: input.host.trim(),
      port: input.port.trim() || '22',
      username: input.username.trim(),
      hasPassword: cur.initialLoad.hasPassword || input.password.length > 0,
      folder: input.folder.trim() || '/',
      hostKeyFingerprint: input.hostKeyFingerprint.trim(),
      prefixes: {
        active: input.prefixes.active.trim(),
        terminated: input.prefixes.terminated.trim(),
        future: input.prefixes.future.trim(),
      },
      oraclePublicKey: input.oraclePublicKey.trim(),
      lastTest: undefined,
    },
  });
}

export function generatePgpKey(applicationId: string): OracleHcmConfig {
  const cur = getOracleConfig(applicationId);
  return put({
    ...cur,
    initialLoad: {
      ...cur.initialLoad,
      pgp: {
        publicKey: `-----BEGIN PGP PUBLIC KEY BLOCK-----\n\n${pemBody()}\n-----END PGP PUBLIC KEY BLOCK-----\n`,
        fingerprint: hex(20).replace(/:/g, ' '),
        createdAt: new Date().toISOString(),
      },
      lastTest: undefined,
    },
  });
}

export function initialLoadProblem(l: OracleInitialLoad): string | null {
  if (!l.host) return 'Enter the SFTP host first';
  if (!/^\d+$/.test(l.port)) return 'Enter a port number';
  if (!l.username || !l.hasPassword) return 'Enter the SFTP sign-in first';
  if (!l.prefixes.active) return 'Enter the active workers file prefix';
  if (!l.pgp) return 'Generate the encryption key first';
  return null;
}

export function testInitialLoad(applicationId: string): OracleHcmConfig {
  const cur = getOracleConfig(applicationId);
  const problem = initialLoadProblem(cur.initialLoad);
  const at = new Date().toISOString();
  return put({
    ...cur,
    initialLoad: {
      ...cur.initialLoad,
      lastTest: problem
        ? { ok: false, at, message: problem }
        : { ok: true, at, message: `Signed in to ${cur.initialLoad.host} and found worker files in ${cur.initialLoad.folder}.` },
    },
  });
}
