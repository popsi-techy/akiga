/**
 * Application resources — the things inside an application that access is granted on
 * (a Jira project, a GitHub repository, an AWS account), mirroring the real product's
 * Application Resources › Resources view.
 *
 * - A **resource type** belongs to an application *type*, not to one application. Built-in
 *   types come with the integration and are locked; an admin can add custom ones.
 * - A type may name an **allowed parent type**, which is what builds the resource tree.
 * - A type marked **grantable** carries **privileges**: what can be granted on a resource of
 *   that type in this application (Read, Write, Admin on a repository).
 *
 * In-memory for the demo session: edits live until reload, like the other stores.
 */

export interface ResourcePrivilege {
  key: string;
  name: string;
}

export interface ResourceType {
  id: string;
  /** The application type this resource type belongs to, e.g. "GitHub". */
  appType: string;
  name: string;
  key: string;
  parentTypeId: string | null;
  grantable: boolean;
  builtIn: boolean;
  privileges: ResourcePrivilege[];
}

export interface AppResource {
  id: string;
  applicationId: string;
  typeId: string;
  name: string;
  /** The id the application itself uses. */
  externalId: string;
  parentId: string | null;
  description?: string;
  /** Imported by a sync, or added by hand. */
  source: 'Sync' | 'Manual';
  modifiedAt: string;
}

const p = (...names: string[]): ResourcePrivilege[] =>
  names.map((name) => ({ name, key: name.toUpperCase().replace(/[^A-Z0-9]+/g, '_') }));

const types: ResourceType[] = [
  // Jira — three project kinds, all top level.
  { id: 'rt-jira-software', appType: 'Jira', name: 'Software Project', key: 'JIRA_SOFTWARE_PROJECT', parentTypeId: null, grantable: true, builtIn: true, privileges: p('Browse Projects', 'Create Issues', 'Edit Issues', 'Administer Project') },
  { id: 'rt-jira-service', appType: 'Jira', name: 'Service Project', key: 'JIRA_SERVICE_PROJECT', parentTypeId: null, grantable: true, builtIn: true, privileges: p('Browse Projects', 'Service Desk Agent', 'Administer Project') },
  { id: 'rt-jira-business', appType: 'Jira', name: 'Business Project', key: 'JIRA_BUSINESS_PROJECT', parentTypeId: null, grantable: true, builtIn: true, privileges: p('Browse Projects', 'Create Issues', 'Administer Project') },
  // GitHub — organisation, with teams and repositories inside it.
  { id: 'rt-gh-org', appType: 'GitHub', name: 'Organization', key: 'GITHUB_ORGANIZATION', parentTypeId: null, grantable: true, builtIn: true, privileges: p('Member', 'Owner') },
  { id: 'rt-gh-team', appType: 'GitHub', name: 'Team', key: 'GITHUB_TEAM', parentTypeId: 'rt-gh-org', grantable: true, builtIn: true, privileges: p('Member', 'Maintainer') },
  { id: 'rt-gh-repo', appType: 'GitHub', name: 'Repository', key: 'GITHUB_REPOSITORY', parentTypeId: 'rt-gh-org', grantable: true, builtIn: true, privileges: p('Read', 'Triage', 'Write', 'Maintain', 'Admin') },
  // Folders nest in folders, any depth; access is granted on the files inside them.
  { id: 'rt-gh-folder', appType: 'GitHub', name: 'Folder', key: 'GITHUB_FOLDER', parentTypeId: 'rt-gh-folder', grantable: false, builtIn: true, privileges: [] },
  { id: 'rt-gh-file', appType: 'GitHub', name: 'File', key: 'GITHUB_FILE', parentTypeId: 'rt-gh-folder', grantable: true, builtIn: true, privileges: p('Read', 'Write') },
  // AWS — accounts, with S3 buckets inside.
  { id: 'rt-aws-account', appType: 'AWS', name: 'Account', key: 'AWS_ACCOUNT', parentTypeId: null, grantable: true, builtIn: true, privileges: p('Read Only', 'Power User', 'Administrator') },
  { id: 'rt-aws-bucket', appType: 'AWS', name: 'S3 Bucket', key: 'AWS_S3_BUCKET', parentTypeId: 'rt-aws-account', grantable: true, builtIn: true, privileges: p('Read', 'Write') },
  // Snowflake — databases hold schemas; warehouses stand alone.
  { id: 'rt-sf-db', appType: 'Snowflake', name: 'Database', key: 'SNOWFLAKE_DATABASE', parentTypeId: null, grantable: true, builtIn: true, privileges: p('Usage', 'Ownership') },
  { id: 'rt-sf-schema', appType: 'Snowflake', name: 'Schema', key: 'SNOWFLAKE_SCHEMA', parentTypeId: 'rt-sf-db', grantable: true, builtIn: true, privileges: p('Usage', 'Select', 'Ownership') },
  { id: 'rt-sf-wh', appType: 'Snowflake', name: 'Warehouse', key: 'SNOWFLAKE_WAREHOUSE', parentTypeId: null, grantable: true, builtIn: true, privileges: p('Usage', 'Operate') },
];

const AT = '2026-08-11T09:20:00.000Z';

/** The GitHub folder tree. Each file is granted Read or Write; see {@link GITHUB_FILE_ENTITLEMENTS}. */
const GITHUB_FOLDER_TREE: { id: string; typeId: string; name: string; externalId: string; parentId: string | null }[] = (() => {
  const out: { id: string; typeId: string; name: string; externalId: string; parentId: string | null }[] = [
    { id: 'res-gh-f-1', typeId: 'rt-gh-folder', name: 'Folder 1', externalId: '/Folder 1', parentId: null },
  ];
  for (const mid of ['A', 'B']) {
    const midId = `res-gh-f-1${mid.toLowerCase()}`;
    out.push({ id: midId, typeId: 'rt-gh-folder', name: `Folder ${mid}`, externalId: `/Folder 1/Folder ${mid}`, parentId: 'res-gh-f-1' });
    for (const n of ['1', '2']) {
      const leaf = `${mid}${n}`;
      const leafId = `${midId}${n}`;
      const path = `/Folder 1/Folder ${mid}/Folder ${leaf}`;
      out.push({ id: leafId, typeId: 'rt-gh-folder', name: `Folder ${leaf}`, externalId: path, parentId: midId });
      out.push({ id: `${leafId}-file`, typeId: 'rt-gh-file', name: 'file.pdf', externalId: `${path}/file.pdf`, parentId: leafId });
    }
  }
  return out;
})();

/**
 * One entitlement per file and privilege, named by its full path so the grant says exactly what it
 * opens: "GitHub/Folder 1/Folder A/Folder A1/file.pdf : Read".
 */
export const GITHUB_FILE_ENTITLEMENTS = GITHUB_FOLDER_TREE.filter((x) => x.typeId === 'rt-gh-file').flatMap((f) =>
  (['Read', 'Write'] as const).map((priv) => ({
    id: `ent-gh-${f.id.replace(/^res-gh-/, '')}-${priv.toLowerCase()}`,
    name: `GitHub${f.externalId} : ${priv}`,
    description: priv === 'Read' ? `Open and download ${f.externalId.slice(1)}.` : `Edit, replace or delete ${f.externalId.slice(1)}.`,
    risk: priv === 'Read' ? 22 : 48,
    ownerIds: ['o-frank'],
  })),
);
const r = (
  applicationId: string,
  id: string,
  typeId: string,
  name: string,
  externalId: string,
  parentId: string | null = null,
  description?: string,
): AppResource => ({ id, applicationId, typeId, name, externalId, parentId, description, source: 'Sync', modifiedAt: AT });

const resources: AppResource[] = [
  r('app-jira', 'res-jira-iga', 'rt-jira-software', 'Identity Platform', 'IDPLAT', null, 'Core identity governance engineering.'),
  r('app-jira', 'res-jira-web', 'rt-jira-software', 'Web Console', 'WEB'),
  r('app-jira', 'res-jira-mob', 'rt-jira-software', 'Mobile App', 'MOB'),
  r('app-jira', 'res-jira-help', 'rt-jira-service', 'IT Help Desk', 'ITHD', null, 'Employee IT requests.'),
  r('app-jira', 'res-jira-sec', 'rt-jira-service', 'Security Incidents', 'SECI'),
  r('app-jira', 'res-jira-legal', 'rt-jira-business', 'Legal Contracts', 'LGL'),
  r('app-jira', 'res-jira-mkt', 'rt-jira-business', 'Marketing Launches', 'MKT'),

  r('app-github', 'res-gh-org', 'rt-gh-org', 'acme-corp', '1029384'),
  r('app-github', 'res-gh-t-plat', 'rt-gh-team', 'platform', '55102', 'res-gh-org'),
  r('app-github', 'res-gh-t-sec', 'rt-gh-team', 'security', '55103', 'res-gh-org'),
  r('app-github', 'res-gh-t-web', 'rt-gh-team', 'frontend', '55104', 'res-gh-org'),
  r('app-github', 'res-gh-r-api', 'rt-gh-repo', 'iga-api', '700221', 'res-gh-org', 'Governance API service.'),
  r('app-github', 'res-gh-r-web', 'rt-gh-repo', 'iga-web', '700222', 'res-gh-org'),
  r('app-github', 'res-gh-r-infra', 'rt-gh-repo', 'infra-terraform', '700223', 'res-gh-org', 'Production infrastructure as code.'),
  r('app-github', 'res-gh-r-docs', 'rt-gh-repo', 'docs', '700224', 'res-gh-org'),
  r('app-github', 'res-gh-r-conn', 'rt-gh-repo', 'connectors', '700225', 'res-gh-org'),
  // A folder tree four levels deep: Folder 1 › Folder A, B › A1, A2, B1, B2 › file.pdf.
  ...GITHUB_FOLDER_TREE.map((x) => r('app-github', x.id, x.typeId, x.name, x.externalId, x.parentId)),

  r('app-aws', 'res-aws-prod', 'rt-aws-account', 'Production', '4821-0093-1170', null, 'Customer-facing workloads.'),
  r('app-aws', 'res-aws-stg', 'rt-aws-account', 'Staging', '4821-0093-2281'),
  r('app-aws', 'res-aws-sec', 'rt-aws-account', 'Security Tooling', '4821-0093-3392'),
  r('app-aws', 'res-aws-b-logs', 'rt-aws-bucket', 'acme-prod-audit-logs', 'arn:aws:s3:::acme-prod-audit-logs', 'res-aws-prod'),
  r('app-aws', 'res-aws-b-data', 'rt-aws-bucket', 'acme-prod-customer-data', 'arn:aws:s3:::acme-prod-customer-data', 'res-aws-prod'),
  r('app-aws', 'res-aws-b-stg', 'rt-aws-bucket', 'acme-staging-assets', 'arn:aws:s3:::acme-staging-assets', 'res-aws-stg'),

  r('app-snowflake', 'res-sf-db-an', 'rt-sf-db', 'ANALYTICS', 'ANALYTICS'),
  r('app-snowflake', 'res-sf-db-fin', 'rt-sf-db', 'FINANCE', 'FINANCE', null, 'Ledger and revenue data.'),
  r('app-snowflake', 'res-sf-s-raw', 'rt-sf-schema', 'RAW', 'ANALYTICS.RAW', 'res-sf-db-an'),
  r('app-snowflake', 'res-sf-s-mart', 'rt-sf-schema', 'MARTS', 'ANALYTICS.MARTS', 'res-sf-db-an'),
  r('app-snowflake', 'res-sf-s-gl', 'rt-sf-schema', 'GENERAL_LEDGER', 'FINANCE.GENERAL_LEDGER', 'res-sf-db-fin'),
  r('app-snowflake', 'res-sf-wh-bi', 'rt-sf-wh', 'BI_WH', 'BI_WH'),
  r('app-snowflake', 'res-sf-wh-etl', 'rt-sf-wh', 'ETL_WH', 'ETL_WH'),
];

export function listResourceTypes(appType: string): ResourceType[] {
  return types.filter((t) => t.appType === appType);
}

export function getResourceType(id: string): ResourceType | undefined {
  return types.find((t) => t.id === id);
}

export function listAppResources(applicationId: string): AppResource[] {
  return resources.filter((x) => x.applicationId === applicationId);
}

export function addResourceType(input: Omit<ResourceType, 'id' | 'builtIn' | 'privileges'>): ResourceType {
  const t: ResourceType = { ...input, id: `rt-${Date.now().toString(36)}`, builtIn: false, privileges: [] };
  types.push(t);
  return t;
}

export function addPrivilege(typeId: string, privilege: ResourcePrivilege): void {
  getResourceType(typeId)?.privileges.push(privilege);
}

export function addAppResource(input: Omit<AppResource, 'id' | 'source' | 'modifiedAt'>): AppResource {
  const res: AppResource = { ...input, id: `res-${Date.now().toString(36)}`, source: 'Manual', modifiedAt: new Date().toISOString() };
  resources.push(res);
  return res;
}

/** A resource and every resource beneath it. */
export function subtreeIds(all: AppResource[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const x of all) {
      if (x.parentId && ids.has(x.parentId) && !ids.has(x.id)) {
        ids.add(x.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** Turns a name into a key: "Code Review" → "CODE_REVIEW". */
export function toKey(name: string): string {
  return name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}
