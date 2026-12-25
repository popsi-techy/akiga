/**
 * Directory service — the canonical read model for the seven core IGA entities
 * (User Identity, App Account, Application, Entitlement, Technical Role, Business
 * Role, Governance Team). Reads the seed (source of truth for prototype data);
 * screens depend on these functions, resolving relationships by id with
 * denormalized display fields. One module (not one per entity) so the many
 * cross-references between entities never form an import cycle.
 */
import { listCreatedRoles } from './created-roles';
import { minedPerson, type MinedPerson } from './role-mining-population';
import { demoToday } from './demo-dates';
import {
  userIdentities,
  appAccounts,
  catalogApps,
  LISTED_FIXTURE_APP_IDS,
  appProfileFor,
  type AppDiscoverySource,
  type AppAuthorizationStatus,
  type AppExternalProvisioning,
  type AppProvisioningType,
  technicalRoles,
  businessRoles,
  governanceTeams,
  ownerDirectory,
  type SeedUserIdentity,
  type SeedAppAccount,
  type RiskLevel,
  type IdentityKind,
  type IdentityStatus,
  type ExternalType,
} from './seed';
import {
  listOnboardedApplications,
  getOnboardedApplication,
  getCatalogBasics,
  deleteOnboardedApplication,
  hideCatalogApplication,
  isCatalogHidden,
  listHiddenCatalogIds,
  activateOnboardedApplication,
  deactivateOnboardedApplication,
  setCatalogApplicationLifecycle,
  applicationLifecycle,
  type ApplicationLifecycle,
  type OnboardedApplication,
} from './applications-store';
import { appTypes } from './app-types';
import { DIRECTORY_LIST_ID_SET } from './application-directory-list';
import { getOwners, type OwnedEntityType } from './entity-owners';
import { getTeamCharter, setTeamCharter, type TeamCharterField } from './team-charter';
import { listAuthorizations } from './provisioning-auth';
import { getExternalOverlay } from './external-lifecycle';
import { fullName, getIdentityType, latestEndDate, onboardedPeople, type OnboardingRequest } from './external-onboarding';
import { getEntitlementEdit, listStoredEntitlements } from './entitlements-store';
import { getCreatedIdentity, listCreatedIdentities, type CreatedIdentity } from './identity-create';
import { getAccountGrants, getAccountLink, getAccountRevocations, getAppAccountEdit, getStoredAppAccount, listStoredAppAccounts, type StoredAppAccount } from './app-accounts-store';
import { assignedRoleIds, removedRoleIds } from './identity-role-assignments';

// ---- back-compat (consumed by automation approver pickers) ------------
export interface DirUser {
  id: string;
  name: string;
  email: string;
}
export interface GovTeam {
  id: string;
  name: string;
  members: number;
}
export function listUsers(): DirUser[] {
  return ownerDirectory;
}
export function getUser(id: string): DirUser | undefined {
  return ownerDirectory.find((u) => u.id === id);
}
export function listGovernanceTeams(): GovTeam[] {
  return governanceTeams.map((g) => ({ id: g.id, name: g.name, members: g.members }));
}
export function getGovernanceTeam(id: string): GovTeam | undefined {
  const g = governanceTeams.find((x) => x.id === id);
  return g ? { id: g.id, name: g.name, members: g.members } : undefined;
}

// ---- id → entity lookups ---------------------------------------------
const identityById = new Map(userIdentities.map((u) => [u.id, u]));
const accountById = new Map(appAccounts.map((a) => [a.id, a]));
const appById = new Map(catalogApps.map((a) => [a.id, a]));
/** Seeded technical roles and the ones created here, e.g. from Role Mining. */
const allTechnicalRoles = () => [...technicalRoles, ...listCreatedRoles()];
const techRole = (id: string) => allTechnicalRoles().find((r) => r.id === id);
const bizRoleById = new Map(businessRoles.map((r) => [r.id, r]));
const govTeamById = new Map(governanceTeams.map((g) => [g.id, g]));

/** Flattened entitlement catalog with its owning application denormalized. */
interface FlatEntitlement {
  id: string;
  name: string;
  description: string;
  risk: number;
  ownerIds: string[];
  applicationId: string;
  applicationName: string;
}
const flatEntitlements: FlatEntitlement[] = catalogApps.flatMap((app) =>
  app.entitlements.map((e) => ({ ...e, applicationId: app.id, applicationName: app.name })),
);

export function applicationNameFor(id: string): string {
  const onboarded = getOnboardedApplication(id);
  if (onboarded) return onboarded.name;
  const overlay = getCatalogBasics(id);
  if (overlay?.name) return overlay.name;
  return appById.get(id)?.name ?? id;
}

function allFlatEntitlements(): FlatEntitlement[] {
  const custom: FlatEntitlement[] = listStoredEntitlements().map((e) => ({
    id: e.id,
    name: e.name,
    description: e.description,
    risk: e.risk,
    ownerIds: [],
    applicationId: e.applicationId,
    applicationName: applicationNameFor(e.applicationId),
  }));
  // A seeded entitlement that was edited reads as edited.
  const seeded = flatEntitlements.map((e) => {
    const edit = getEntitlementEdit(e.id);
    return edit ? { ...e, name: edit.name, description: edit.description, risk: edit.risk } : e;
  });
  return [...seeded, ...custom];
}

function entitlementById(id: string): FlatEntitlement | undefined {
  return allFlatEntitlements().find((e) => e.id === id);
}

// ---- row projections (list tables) -----------------------------------
export interface UserIdentityRow {
  id: string;
  name: string;
  email: string;
  jobTitle: string;
  department: string;
  status: IdentityStatus;
  /** Internal (on the payroll) or external (contractor, vendor, partner, auditor). */
  kind: IdentityKind;
  /** External only — see `SeedUserIdentity`. */
  organization?: string;
  sponsorId?: string;
  externalType?: ExternalType;
  /** Came in through an onboarding request: the request, and the name of its identity type. */
  onboarding?: OnboardingRequest;
  typeName?: string;
  sourceApplicationId?: string;
  accessStartsOn?: string;
  accessEndsOn?: string;
  updatedAt?: string;
}
export interface AppAccountRow {
  id: string;
  accountName: string;
  email: string;
  applicationId: string;
  applicationName: string;
  identityId: string | null;
  identityName: string | null;
  orphan: boolean;
}
export interface ApplicationRow {
  id: string;
  name: string;
  description: string;
  ownerCount: number;
  accountCount: number;
  entitlementCount: number;
  /** Draft while onboarding, then Active or Inactive. */
  lifecycle: ApplicationLifecycle;
  /** Integration facts — see `appProfiles` in the seed. */
  appType: string;
  discoverySource: AppDiscoverySource;
  authorizationStatus: AppAuthorizationStatus;
  externalProvisioning: AppExternalProvisioning;
  provisioningType: AppProvisioningType;
}
export interface EntitlementRow {
  id: string;
  name: string;
  description: string;
  applicationId: string;
  applicationName: string;
  risk: number;
}
export interface RoleRow {
  id: string;
  name: string;
  description: string;
  risk: number;
}
export interface GovernanceTeamRow {
  id: string;
  name: string;
  description: string;
  reviewerCount: number;
}

const toUserRow = (u: SeedUserIdentity): UserIdentityRow => ({ ...u });
const storedAccountAsSeed = (a: StoredAppAccount): SeedAppAccount => ({
  id: a.id,
  accountName: a.accountName,
  email: a.email,
  applicationId: a.applicationId,
  identityId: a.identityId,
  entitlementIds: a.entitlementIds,
});

/** A seeded account with what was changed by hand since — its edit and any added entitlements. */
function withOverlay(a: SeedAppAccount): SeedAppAccount {
  const edit = getAppAccountEdit(a.id);
  const grants = getAccountGrants(a.id);
  const revoked = new Set(getAccountRevocations(a.id));
  const link = getAccountLink(a.id);
  if (!edit && grants.length === 0 && revoked.size === 0 && link === undefined) return a;
  return {
    ...a,
    ...(edit ? { accountName: edit.accountName, email: edit.email } : {}),
    ...(link !== undefined ? { identityId: link } : {}),
    entitlementIds: [...new Set([...a.entitlementIds, ...grants])].filter((e) => !revoked.has(e)),
  };
}

function allSeedAccounts(): SeedAppAccount[] {
  // A seeded account that was edited, or given entitlements, reads that way.
  const seeded = appAccounts.map(withOverlay);
  return [...seeded, ...listStoredAppAccounts().map(storedAccountAsSeed)];
}

function resolveAccount(id: string): SeedAppAccount | undefined {
  const seed = accountById.get(id);
  if (seed) return withOverlay(seed);
  const stored = getStoredAppAccount(id);
  return stored ? storedAccountAsSeed(stored) : undefined;
}

function accountsForApplication(id: string): AppAccountRow[] {
  return allSeedAccounts()
    .filter((a) => a.applicationId === id)
    .map(toAccountRow);
}

function entitlementsForApplication(id: string): EntitlementRow[] {
  return allFlatEntitlements()
    .filter((e) => e.applicationId === id)
    .map(toEntRow);
}

/**
 * Who holds this application's accounts: workforce identities, external identities
 * (contractors, vendors, partners, auditors), or nobody — an orphan account no identity
 * claims. Every account lands in exactly one bucket, so the three add up to the total.
 */
export function applicationAccountHolders(id: string): { workforce: number; external: number; orphan: number } {
  const kindOf = new Map(userIdentities.map((u) => [u.id, u.kind]));
  const out = { workforce: 0, external: 0, orphan: 0 };
  for (const a of allSeedAccounts().filter((x) => x.applicationId === id)) {
    if (!a.identityId) out.orphan += 1;
    else if (kindOf.get(a.identityId) === 'external') out.external += 1;
    else out.workforce += 1;
  }
  return out;
}

/**
 * Whether each of this application's entitlements is held by at least one account. An
 * unused entitlement grants nothing to anyone today — a candidate for clean-up.
 */
export function applicationEntitlementUsage(id: string): { inUse: number; unused: number } {
  const held = new Set(allSeedAccounts().flatMap((a) => a.entitlementIds));
  const ents = allFlatEntitlements().filter((e) => e.applicationId === id);
  const inUse = ents.filter((e) => held.has(e.id)).length;
  return { inUse, unused: ents.length - inUse };
}

const toAccountRow = (a: SeedAppAccount): AppAccountRow => ({
  id: a.id,
  accountName: a.accountName,
  email: a.email,
  applicationId: a.applicationId,
  applicationName: applicationNameFor(a.applicationId),
  identityId: a.identityId,
  identityName: a.identityId ? identityById.get(a.identityId)?.name ?? null : null,
  orphan: a.identityId === null,
});
const toEntRow = (e: FlatEntitlement): EntitlementRow => ({
  id: e.id,
  name: e.name,
  description: e.description,
  applicationId: e.applicationId,
  applicationName: e.applicationName,
  risk: e.risk,
});

// ---- resolvers -------------------------------------------------------
/** Owner/reviewer ids → User Identity rows (skips unknown ids). */
export function resolvePeople(ids: string[]): UserIdentityRow[] {
  return ids.map((id) => identityById.get(id)).filter(Boolean).map((u) => toUserRow(u as SeedUserIdentity));
}

/** Individual owners of an application — seed plus anything saved in the owners store. */
export function applicationOwners(id: string): { id: string; name: string }[] {
  const seed = catalogApps.find((a) => a.id === id)?.ownerIds ?? [];
  return resolvePeople(getOwners('application', id, seed)).map((p) => ({ id: p.id, name: p.name }));
}

/** Someone accountable for an entity, and which of the two kinds they are. */
export interface AccountableParty {
  id: string;
  name: string;
  kind: 'person' | 'team';
}

/**
 * Everyone accountable for an entity: the named individuals and the Governance Teams whose
 * charter covers it.
 *
 * One function because "who owns this" has to have one answer, and it did not. Every
 * surface asked only for individuals — the applications list's Owners column, the
 * application Overview's Owners row and its "nobody owns this" warning, and the Owners
 * count on the entitlement, technical-role and business-role pages. So an entity a team
 * had just taken on still showed "+ Add owner" in the list and "Nobody owns this
 * application" on its own overview, and the three counts additionally ignored the owner
 * store, reporting the seed however many owners had since been added or removed.
 *
 * Individuals first: a named person is the more specific accountability, and the order is
 * what a truncated cell keeps.
 *
 * Store-backed on both halves, so callers must read it after mount.
 */
export function entityAccountable(
  entityType: OwnedEntityType,
  entityId: string,
  seedOwnerIds: string[],
): AccountableParty[] {
  return [
    ...resolvePeople(getOwners(entityType, entityId, seedOwnerIds)).map((p) => ({
      id: p.id,
      name: p.name,
      kind: 'person' as const,
    })),
    ...listGoverningTeams(entityType, entityId).map((t) => ({
      id: t.id,
      name: t.name,
      kind: 'team' as const,
    })),
  ];
}

/** `entityAccountable` for an application, which knows its own seed owners. */
export function applicationAccountable(id: string): AccountableParty[] {
  return entityAccountable('application', id, catalogApps.find((a) => a.id === id)?.ownerIds ?? []);
}

/**
 * The Governance Teams that own a given entity — the team side of ownership,
 * alongside the individual owners in the entity-owners store.
 *
 * Team ownership is authored on the team (`ownedApplicationIds` and friends)
 * rather than on the entity, so this reads the relationship from the team end.
 * That is deliberate: a team's charter lists what it governs, and inverting it
 * per entity here keeps the seed with one owner of the fact.
 */
type TeamOwnedField =
  | 'ownedApplicationIds'
  | 'ownedEntitlementIds'
  | 'ownedTechnicalRoleIds'
  | 'ownedBusinessRoleIds';

/**
 * Which charter field, if any, records a team owning this kind of entity.
 *
 * `null` means teams do not own it at all — a team cannot own a team (it *is*
 * the team half of ownership), and an SoD policy is owned by named people who
 * answer for the rule, not by a body.
 */
const TEAM_OWNED_FIELD: Record<OwnedEntityType, TeamOwnedField | null> = {
  application: 'ownedApplicationIds',
  entitlement: 'ownedEntitlementIds',
  'technical-role': 'ownedTechnicalRoleIds',
  'business-role': 'ownedBusinessRoleIds',
  'governance-team': null,
  'sod-policy': null,
};

/**
 * Whether the team half of ownership exists for this entity type — so a surface
 * can drop the rail rather than offer a switch to a view that is empty by
 * definition. Derived from the same map the lookup uses, so the two cannot drift.
 */
export function canGovernanceTeamsOwn(entityType: OwnedEntityType): boolean {
  return TEAM_OWNED_FIELD[entityType] !== null;
}

const toTeamRow = (g: (typeof governanceTeams)[number]): GovernanceTeamRow => ({
  id: g.id,
  name: g.name,
  description: g.description,
  reviewerCount: g.reviewerIds.length,
});

/** This team's effective charter for one kind of entity — store over seed. */
export function teamCharterIds(teamId: string, field: TeamCharterField): string[] {
  const team = govTeamById.get(teamId);
  if (!team) return [];
  return getTeamCharter(teamId, field, team[field]);
}

/**
 * The teams accountable for this entity.
 *
 * Derived by asking every team's charter rather than storing a list on the entity, so the
 * relation has one representation — the team page reads the same charter, and the two
 * pages cannot disagree about who owns what.
 *
 * Store-backed, so callers must read it after mount.
 */
export function listGoverningTeams(
  entityType: OwnedEntityType,
  entityId: string,
): GovernanceTeamRow[] {
  const field = TEAM_OWNED_FIELD[entityType];
  if (!field) return [];
  return governanceTeams.filter((g) => teamCharterIds(g.id, field).includes(entityId)).map(toTeamRow);
}

/** Teams that could take this entity on, for an add picker. */
export function listTeamsNotGoverning(
  entityType: OwnedEntityType,
  entityId: string,
): GovernanceTeamRow[] {
  const field = TEAM_OWNED_FIELD[entityType];
  if (!field) return [];
  return governanceTeams.filter((g) => !teamCharterIds(g.id, field).includes(entityId)).map(toTeamRow);
}

/**
 * Put this entity into each team's charter.
 *
 * The write goes to the team record even though it is triggered from the entity, because
 * the charter is where the relation lives. Callers pass entity + teams and never touch the
 * field mapping, so a new governable entity kind is one line in `TEAM_OWNED_FIELD`.
 */
export function addGoverningTeams(entityType: OwnedEntityType, entityId: string, teamIds: string[]): void {
  const field = TEAM_OWNED_FIELD[entityType];
  if (!field) return;
  for (const teamId of teamIds) {
    const current = teamCharterIds(teamId, field);
    if (current.includes(entityId)) continue;
    setTeamCharter(teamId, field, [...current, entityId]);
  }
}

/** Take this entity out of one team's charter. */
export function removeGoverningTeam(entityType: OwnedEntityType, entityId: string, teamId: string): void {
  const field = TEAM_OWNED_FIELD[entityType];
  if (!field) return;
  setTeamCharter(teamId, field, teamCharterIds(teamId, field).filter((x) => x !== entityId));
}
export function resolveEntitlements(ids: string[]): EntitlementRow[] {
  return ids.map((id) => entitlementById(id)).filter(Boolean).map((e) => toEntRow(e as FlatEntitlement));
}

// ---- User Identity ---------------------------------------------------
/**
 * Every person, internal and external.
 *
 * Deliberately the whole population. This is the canonical directory that owners,
 * reviewers, approvers and reports all resolve against, so narrowing it to
 * internals would silently change every count and every lookup in the product.
 * External Identities is a *view* of the same rows, not a separate directory —
 * which is why both lists carry the kind pill.
 */
export function listUserIdentities(): UserIdentityRow[] {
  return [...userIdentities.map(toUserRow), ...listCreatedIdentities().map(createdToRow), ...onboardedPeople().map(onboardingToRow)];
}

/** Someone an employee asked to onboard, as a directory row. They wait for their sponsor until the request is decided. */
function onboardingToRow(r: OnboardingRequest): UserIdentityRow {
  return applyExternalOverlay({
    id: r.id,
    name: fullName(r),
    email: r.email,
    jobTitle: '',
    department: '',
    status: r.status === 'active' ? 'active' : r.status === 'rejected' ? 'inactive' : 'pending-approval',
    kind: 'external',
    organization: r.company || undefined,
    sponsorId: r.sponsor.id,
    onboarding: r,
    typeName: getIdentityType(r.typeId)?.name ?? 'Removed Type',
    accessStartsOn: r.startDate,
    accessEndsOn: r.endDate || undefined,
    updatedAt: r.decision?.at ?? r.submittedAt,
  });
}

function onboardingRow(id: string): UserIdentityRow | undefined {
  const r = onboardedPeople().find((x) => x.id === id);
  return r ? onboardingToRow(r) : undefined;
}

/** A hand-created identity as a directory row: internal, active, low risk until it holds anything. */
function createdToRow(c: CreatedIdentity): UserIdentityRow {
  return {
    id: c.id,
    name: `${c.firstName} ${c.lastName}`.trim(),
    email: c.email,
    jobTitle: c.jobTitle ?? '',
    department: c.department ?? '',
    status: 'active',
    kind: 'internal',
    updatedAt: c.createdAt,
  };
}

/**
 * The workforce — internal user identities, the only ones an app account can be linked to.
 * External identities never hold app accounts.
 */
export function listWorkforceIdentities(): UserIdentityRow[] {
  return [...userIdentities.filter((u) => u.kind === 'internal').map(toUserRow), ...listCreatedIdentities().map(createdToRow)];
}

export function getUserIdentity(id: string): UserIdentityRow | undefined {
  const row = identityById.get(id);
  if (row) return toUserRow(row);
  const created = getCreatedIdentity(id);
  return created ? createdToRow(created) : onboardingRow(id);
}

/**
 * Merge an external identity's stored lifecycle decisions onto its seed row, so
 * the lists, the detail page and every count read the same current state.
 */
export function applyExternalOverlay(row: UserIdentityRow): UserIdentityRow {
  const overlay = getExternalOverlay(row.id);
  const status = overlay?.status ?? row.status;
  const awaiting = status === 'pending-approval' || status === 'pending-sponsor';
  return {
    ...row,
    status,
    sponsorId: overlay?.sponsorId ?? row.sponsorId,
    // Dates are a product of approval, not of the seed. Pending rows stay undated
    // until the sponsor drawer writes startsOn / endsOn onto the overlay.
    accessStartsOn: overlay?.startsOn ?? (awaiting ? undefined : row.accessStartsOn),
    accessEndsOn: overlay?.endsOn ?? (awaiting ? undefined : row.accessEndsOn),
    updatedAt: overlay?.at ?? row.updatedAt,
  };
}

/** The external subset — contractors, vendors, partners, auditors. */
export function listExternalIdentities(): UserIdentityRow[] {
  return [...onboardedPeople().map(onboardingToRow), ...userIdentities.filter((u) => u.kind === 'external').map(toUserRow).map(applyExternalOverlay)];
}

/**
 * Externals a reviewer is accountable for — anyone with a sponsor.
 *
 * Jonas (no sponsor) is an admin job, not a reviewer's. The sponsor can be one
 * the reviewer assigned, so the overlay is applied before the filter.
 */
export function listSponsoredIdentities(): UserIdentityRow[] {
  return listExternalIdentities().filter((u) => Boolean(u.sponsorId));
}

/** One external identity, with its lifecycle overlay applied. */
export function getExternalIdentity(id: string): UserIdentityRow | undefined {
  const row = identityById.get(id);
  if (!row) return onboardingRow(id);
  return row.kind === 'external' ? applyExternalOverlay(toUserRow(row)) : undefined;
}

/** Sample people have no identity type of their own and are shown as Vendor. */
const SAMPLE_TYPE_ID = 'it-vendor';

/**
 * How long an external person's contract can run: their identity type's maximum, counted from their first
 * day however often it is extended (PDR-0021). Undefined when the type sets no limit or there is no start date.
 */
export function contractLimit(row: UserIdentityRow): { typeName: string; maxDays: number; latestEnd: string; reached: boolean } | undefined {
  const type = getIdentityType(row.onboarding?.typeId ?? SAMPLE_TYPE_ID);
  const latestEnd = type && latestEndDate(type.id, (row.accessStartsOn ?? '').slice(0, 10));
  if (!type || !latestEnd) return undefined;
  return { typeName: type.name, maxDays: type.maxDays, latestEnd, reached: (row.accessEndsOn ?? '').slice(0, 10) >= latestEnd };
}

/** Internal people who can sponsor an external — the Assign/Change sponsor list. */
export function listSponsorCandidates(): { id: string; name: string; email: string; jobTitle: string }[] {
  return userIdentities
    .filter((u) => u.kind === 'internal')
    .map((u) => ({ id: u.id, name: u.name, email: u.email, jobTitle: u.jobTitle }));
}

/**
 * Has an external identity outlived the date its access was meant to end?
 *
 * The reason the external list exists. Nothing in an HR feed announces a
 * contractor leaving, so an expired-but-enabled account is the most common way
 * standing access outlives its reason — and it is invisible on a list that only
 * shows status, because the status is still Active.
 */
export function accessExpired(row: UserIdentityRow, today = demoToday()): boolean {
  return Boolean(row.accessEndsOn && row.accessEndsOn < today && row.status === 'active');
}

/**
 * Days until access ends, or null when there is no end date. Negative once it has
 * passed. Lets a cell say "ends in 9 days" before it becomes the expired-red case.
 */
export function accessEndsInDays(row: UserIdentityRow, today = demoToday()): number | null {
  if (!row.accessEndsOn) return null;
  const ms = Date.parse(row.accessEndsOn) - Date.parse(today);
  return Math.round(ms / 86_400_000);
}

/** Access ends within `within` days and is still live — the "renew soon" nudge. */
export function accessEndingSoon(row: UserIdentityRow, within = 30, today = demoToday()): boolean {
  if (row.status !== 'active') return false;
  const days = accessEndsInDays(row, today);
  return days !== null && days >= 0 && days <= within;
}
export function getUserIdentityDetail(id: string) {
  const created = identityById.has(id) ? null : getCreatedIdentity(id);
  const identity = identityById.get(id) ?? (created ? { ...createdToRow(created) } : onboardingRow(id));
  if (!identity) return null;
  const accounts = allSeedAccounts().filter((a) => a.identityId === id).map(toAccountRow);
  // Seeded membership, plus roles assigned from the identity's own page.
  const addedTechnical = new Set(assignedRoleIds(id, 'technical'));
  const addedBusiness = new Set(assignedRoleIds(id, 'business'));
  const removedTechnical = new Set(removedRoleIds(id, 'technical'));
  const removedBusiness = new Set(removedRoleIds(id, 'business'));
  const technicalRolesFor = allTechnicalRoles()
    .filter((r) => (r.memberIds.includes(id) || addedTechnical.has(r.id)) && !removedTechnical.has(r.id))
    .map(toRoleRow);
  const businessRolesFor = businessRoles
    .filter((r) => (r.memberIds.includes(id) || addedBusiness.has(r.id)) && !removedBusiness.has(r.id))
    .map(toRoleRow);
  return { identity, accounts, technicalRoles: technicalRolesFor, businessRoles: businessRolesFor };
}

/** Same shape as {@link getUserIdentityDetail}, but with the external overlay applied. */
export function getExternalIdentityDetail(id: string) {
  const base = getUserIdentityDetail(id);
  if (!base || base.identity.kind !== 'external') return null;
  const identity = onboardingRow(id) ?? applyExternalOverlay(toUserRow(base.identity));
  return { ...base, identity };
}

// ---- App Account -----------------------------------------------------
export function listAppAccounts(): AppAccountRow[] {
  return allSeedAccounts().map(toAccountRow);
}
export function getAppAccountDetail(id: string) {
  const account = resolveAccount(id);
  if (!account) return null;
  return {
    account,
    applicationName: applicationNameFor(account.applicationId),
    identityName: account.identityId ? identityById.get(account.identityId)?.name ?? null : null,
    entitlements: resolveEntitlements(account.entitlementIds),
  };
}

/** A role that grants an app account one of its entitlements. */
export interface GrantingRole {
  id: string;
  name: string;
  kind: 'technical' | 'business';
  /** For a business role that grants it through one of its technical roles. */
  through?: string;
}

/**
 * Where an account's entitlement comes from: the roles of the account's user identity that
 * include it (a business role directly, or through one of its technical roles). None means it
 * was assigned directly. An orphan account has no identity, so everything on it is direct.
 */
export function grantingRoles(identityId: string | null, entitlementId: string): GrantingRole[] {
  if (!identityId) return [];
  const detail = getUserIdentityDetail(identityId);
  if (!detail) return [];
  const out: GrantingRole[] = [];
  for (const r of detail.technicalRoles) {
    if (techRole(r.id)?.entitlementIds.includes(entitlementId)) out.push({ id: r.id, name: r.name, kind: 'technical' });
  }
  for (const r of detail.businessRoles) {
    const role = bizRoleById.get(r.id);
    if (!role) continue;
    if (role.entitlementIds.includes(entitlementId)) {
      out.push({ id: r.id, name: r.name, kind: 'business' });
      continue;
    }
    const via = role.technicalRoleIds.map((t) => techRole(t)).find((t) => t?.entitlementIds.includes(entitlementId));
    if (via) out.push({ id: r.id, name: r.name, kind: 'business', through: via.name });
  }
  return out;
}

// ---- Application -----------------------------------------------------
type CatalogApp = (typeof catalogApps)[number];

/**
 * A just-onboarded application, in the same shape as a catalogued one.
 *
 * It has no accounts, entitlements or owners yet — that is the honest state of
 * an application whose connector has not run a sync, and the detail page's
 * empty states already say so. The integration facts come from the form rather
 * than the seed: an IAM-sourced type means the app was discovered through an
 * IAM, and provisioning follows the toggle the admin just set.
 */
const onboardedDescription = (a: OnboardedApplication) =>
  (a.description ?? '').trim() || `Onboarded from ${a.appType}.`;

const onboardedApp = (a: OnboardedApplication): CatalogApp => ({
  id: a.id,
  name: a.name,
  description: onboardedDescription(a),
  ownerIds: [],
  entitlements: [],
});

/** The onboarding category, in the Directory's vocabulary. */
const onboardedDiscoverySource = (a: OnboardedApplication): AppDiscoverySource =>
  a.appTypeCategory === 'iam' ? 'IAM' : a.appTypeCategory === 'pam' ? 'PAM' : 'Direct';

const onboardedRow = (a: OnboardedApplication): ApplicationRow => ({
  id: a.id,
  name: a.name,
  description: onboardedDescription(a),
    ownerCount: 0,
    accountCount: accountsForApplication(a.id).length,
    entitlementCount: entitlementsForApplication(a.id).length,
  lifecycle: applicationLifecycle(a.id),
  appType: a.appType,
  discoverySource: onboardedDiscoverySource(a),
  authorizationStatus: applicationIsAuthorized(a.id) ? 'authorized' : 'pending',
  externalProvisioning: a.enableProvisioning ? 'enabled' : 'disabled',
  provisioningType: a.enableProvisioning ? 'auto' : 'manual',
});

/**
 * The seeded catalog only — identical on the server and the client.
 *
 * Split out from `listApplications` so a page can paint these immediately and
 * merge the localStorage-backed half after mount, instead of rendering an empty
 * table (and its "no applications" message) for one frame.
 */
function withCatalogBasics(app: CatalogApp): CatalogApp {
  const overlay = getCatalogBasics(app.id);
  if (!overlay) return app;
  return {
    ...app,
    name: overlay.name || app.name,
    description: overlay.description,
  };
}

function toCatalogRow(app: CatalogApp): ApplicationRow {
  const shown = withCatalogBasics(app);
  return {
    id: shown.id,
    name: shown.name,
    description: shown.description,
    ownerCount: app.ownerIds.length,
    accountCount: accountsForApplication(app.id).length,
    entitlementCount: entitlementsForApplication(app.id).length,
    lifecycle: applicationLifecycle(app.id),
    ...appProfileFor(app.id),
  };
}

/**
 * One application row by id, whichever half of the Directory holds it.
 *
 * The catalog is seeded and onboarded applications live in the session store, and a
 * relation that can point at either — a team's charter, say — has to resolve both or it
 * silently drops rows. Filtering through `appById` alone is what let a team own an
 * onboarded application on the application's page and not on the team's.
 */
export function applicationRowById(id: string): ApplicationRow | null {
  const onboarded = getOnboardedApplication(id);
  if (onboarded) return onboardedRow(onboarded);
  const app = appById.get(id);
  return app ? toCatalogRow(app) : null;
}

/** What an application is, resolved from the Directory rather than restated on a request. */
export function applicationDescription(id?: string, name?: string): string | undefined {
  if (id) {
    const byId = applicationRowById(id);
    if (byId?.description) return byId.description;
  }
  if (name) {
    const byName = listApplications().find((a) => a.name === name);
    if (byName?.description) return byName.description;
  }
  return undefined;
}

export function listCataloguedApplications(): ApplicationRow[] {
  return catalogApps.map(toCatalogRow);
}

/** The ten typed instances shown on the Applications directory list. */
export function listDirectoryCatalogApplications(): ApplicationRow[] {
  // Test fixtures lead, so the app under test is on the first page.
  const fixtures = catalogApps.filter((app) => LISTED_FIXTURE_APP_IDS.has(app.id));
  return [...fixtures, ...catalogApps.filter((app) => DIRECTORY_LIST_ID_SET.has(app.id))].map(toCatalogRow);
}

/** Browser-only: empty during server render. */
export function listOnboardedApplicationRows(): ApplicationRow[] {
  return listOnboardedApplications().map(onboardedRow);
}

/**
 * Catalog rows the admin has not deleted. Browser-only filter — the seed list
 * stays identical on the server so the table can paint without a hydration miss.
 */
export function listVisibleCataloguedApplications(): ApplicationRow[] {
  const hidden = new Set(listHiddenCatalogIds());
  return listCataloguedApplications().filter((a) => !hidden.has(a.id));
}

/** Directory list: typed seeds the admin has not deleted. */
export function listVisibleDirectoryApplications(): ApplicationRow[] {
  const hidden = new Set(listHiddenCatalogIds());
  return listDirectoryCatalogApplications().filter((a) => !hidden.has(a.id));
}

/**
 * Removes an application from the directory list.
 *
 * Onboarded rows are deleted from the session store. Seeded catalog rows are
 * hidden — the seed is immutable — and then disappear from this read model.
 */
export function deleteApplication(id: string): boolean {
  if (getOnboardedApplication(id)) {
    deleteOnboardedApplication(id);
    return true;
  }
  if (appById.has(id)) {
    hideCatalogApplication(id);
    return true;
  }
  return false;
}

export function listApplications(): ApplicationRow[] {
  // Onboarded first: the one you just added is the one you came back to see.
  return [...listOnboardedApplicationRows(), ...listVisibleCataloguedApplications()];
}

/**
 * A unique instance name for a newly onboarded type.
 *
 * The type name is the honest default — two Salesforce tenants share a type and
 * differ by name — so the first one is "Salesforce" and the next is
 * "Salesforce 2", skipping anything already in the catalog or the onboard store.
 */
export function suggestedApplicationName(typeName: string): string {
  const used = new Set(listApplications().map((a) => a.name.trim().toLowerCase()));
  const base = typeName.trim();
  if (!used.has(base.toLowerCase())) return base;
  let n = 2;
  while (used.has(`${base} ${n}`.toLowerCase())) n += 1;
  return `${base} ${n}`;
}

/**
 * The application's ID as people see and quote it: a 10-digit number.
 *
 * The record id (`app-entra`) is a slug that routes and storage key on, so it cannot
 * change; this is derived from it (FNV-1a), so it is stable across reloads and the same
 * on the server and the client, and two applications do not share one.
 */
export function applicationDisplayId(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Ten digits, never a leading zero: 1000000000 + (hash mod 9000000000).
  return String(1_000_000_000 + ((h >>> 0) % 9_000_000_000));
}

export function getApplicationDetail(id: string) {
  const onboarded = getOnboardedApplication(id);
  if (onboarded) {
    // Typed empties, so the two branches produce one return type rather than a
    // union that callers have to narrow before they can sort or filter.
    return {
      app: onboardedApp(onboarded),
      accounts: accountsForApplication(id),
      entitlements: entitlementsForApplication(id),
      onboarded,
    };
  }
  if (isCatalogHidden(id)) return null;
  const app = appById.get(id);
  if (!app) return null;
  return {
    app: withCatalogBasics(app),
    accounts: accountsForApplication(id),
    entitlements: entitlementsForApplication(id),
  };
}

/**
 * The record the Basic Details drawer edits — onboarded apps as stored,
 * catalog apps as a view of the seed plus any overlay.
 *
 * Catalog applications are not copied into the onboarded store: that would
 * empty their inventory and treat them as drafts. The drawer still needs the
 * same shape, so this builds it without moving the application.
 */
export function applicationForBasics(id: string): OnboardedApplication | null {
  const onboarded = getOnboardedApplication(id);
  if (onboarded) return onboarded;
  if (isCatalogHidden(id)) return null;
  const app = appById.get(id);
  if (!app) return null;
  const shown = withCatalogBasics(app);
  const profile = appProfileFor(id);
  const overlay = getCatalogBasics(id);
  const type = appTypes.find((t) => t.name === profile.appType);
  const lifecycle = applicationLifecycle(id);
  return {
    id: shown.id,
    name: shown.name,
    description: shown.description,
    accessUrl: overlay?.accessUrl ?? '',
    enableProvisioning: profile.externalProvisioning === 'enabled',
    identitySource: overlay?.identitySource ?? id === 'app-active-directory',
    requestable: overlay?.requestable ?? false,
    allEntitlementsRequestable: overlay?.allEntitlementsRequestable ?? false,
    appTypeId: type?.id ?? '',
    appType: profile.appType,
    appTypeCategory: type?.category ?? 'application',
    status: lifecycle === 'inactive' ? 'inactive' : 'active',
    createdAt: '',
    updatedAt: '',
  };
}

/**
 * How IGA came to know about this application — and, read the other way, what kind of
 * connection it is.
 *
 * `IAM` and `PAM` connections front other systems: an IAM federates applications, a vault
 * holds credentials for them. That makes them the only applications with a third thing to
 * reconcile beyond accounts and entitlements, which is why reconciliation asks.
 *
 * Null for an id the Directory does not hold, or one the admin has deleted.
 */
export function applicationDiscoverySource(id: string): AppDiscoverySource | null {
  const onboarded = getOnboardedApplication(id);
  if (onboarded) return onboardedDiscoverySource(onboarded);
  if (isCatalogHidden(id) || !appById.has(id)) return null;
  return appProfileFor(id).discoverySource;
}

export { applicationLifecycle };

/**
 * Connector signed in, or no connector is required.
 *
 * The second half of that sentence applied only to onboarded applications, so a catalogued
 * one with provisioning off sat on whatever `authorizationStatus` the seed gave it —
 * `pending`, forever, because there is no connector to authorize and nothing anyone could
 * do to change it. That is not "not yet authorized", it is "authorization does not apply",
 * and treating the two the same is what had SAP reporting four accounts it had never
 * synced.
 */
/**
 * Whether this application is the tenant’s authoritative identity source.
 *
 * Seeded on Active Directory — the on-prem directory identities are born from.
 * An overlay or an onboarded toggle can still turn it off, or mark another app.
 */
export function applicationIsIdentitySource(id: string): boolean {
  const onboarded = getOnboardedApplication(id);
  if (onboarded) return onboarded.identitySource;
  if (isCatalogHidden(id) || !appById.has(id)) return false;
  return getCatalogBasics(id)?.identitySource ?? id === 'app-active-directory';
}

export function applicationIsAuthorized(id: string): boolean {
  const onboarded = getOnboardedApplication(id);
  if (onboarded) {
    if (!onboarded.enableProvisioning) return true;
    return listAuthorizations(id).some((a) => a.authorized);
  }
  const profile = appProfileFor(id);
  if (profile.externalProvisioning !== 'enabled') return true;
  return profile.authorizationStatus === 'authorized';
}

export function activateApplication(id: string): boolean {
  if (getOnboardedApplication(id)) return Boolean(activateOnboardedApplication(id));
  if (!appById.has(id) || isCatalogHidden(id)) return false;
  setCatalogApplicationLifecycle(id, 'active');
  return true;
}

export function deactivateApplication(id: string): boolean {
  if (getOnboardedApplication(id)) return Boolean(deactivateOnboardedApplication(id));
  if (!appById.has(id) || isCatalogHidden(id)) return false;
  setCatalogApplicationLifecycle(id, 'inactive');
  return true;
}

// ---- Entitlement -----------------------------------------------------
export function listEntitlementRows(): EntitlementRow[] {
  return allFlatEntitlements().map(toEntRow);
}
export function getEntitlementDetail(id: string) {
  const ent = entitlementById(id);
  if (!ent) return null;
  return {
    entitlement: ent,
    accounts: allSeedAccounts().filter((a) => a.entitlementIds.includes(id)).map(toAccountRow),
    technicalRoles: allTechnicalRoles().filter((r) => r.entitlementIds.includes(id)).map(toRoleRow),
    businessRoles: businessRoles.filter((r) => r.entitlementIds.includes(id)).map(toRoleRow),
  };
}

// ---- Technical Role --------------------------------------------------
const toRoleRow = (r: { id: string; name: string; description: string; risk: number }): RoleRow => ({
  id: r.id,
  name: r.name,
  description: r.description,
  risk: r.risk,
});
export function listTechnicalRoleRows(): RoleRow[] {
  return allTechnicalRoles().map(toRoleRow);
}
/** Someone Role Mining found who is not in the demo directory, so they have no page of their own. */
const minedToRow = (p?: MinedPerson): UserIdentityRow[] =>
  p && !p.inDirectory ? [{ id: p.id, name: p.name, email: p.email, jobTitle: p.jobTitle, department: p.department, status: 'active', kind: 'internal' }] : [];
export function getTechnicalRoleDetail(id: string) {
  const role = techRole(id);
  if (!role) return null;
  return {
    role,
    members: [...resolvePeople(role.memberIds), ...role.memberIds.flatMap((m) => minedToRow(minedPerson(m)))],
    entitlements: resolveEntitlements(role.entitlementIds),
  };
}

// ---- Business Role ---------------------------------------------------
export function listBusinessRoleRows(): RoleRow[] {
  return businessRoles.map(toRoleRow);
}
export function getBusinessRoleDetail(id: string) {
  const role = bizRoleById.get(id);
  if (!role) return null;
  return {
    role,
    members: resolvePeople(role.memberIds),
    technicalRoles: role.technicalRoleIds.map((tid) => techRole(tid)).filter(Boolean).map((r) => toRoleRow(r!)),
    entitlements: resolveEntitlements(role.entitlementIds),
  };
}

// ---- Governance Team -------------------------------------------------
export function listGovernanceTeamRows(): GovernanceTeamRow[] {
  return governanceTeams.map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    reviewerCount: g.reviewerIds.length,
  }));
}
export function getGovernanceTeamDetail(id: string) {
  const team = govTeamById.get(id);
  if (!team) return null;
  return {
    team,
    reviewers: resolvePeople(team.reviewerIds),
    /*
      Read through `teamCharterIds`, not off the seed record. An application whose Owners
      tab has just added this team has to appear here too — the charter is one relation
      seen from two ends, and reading the raw seed here is what would let them disagree.
      Store-backed, so this whole detail is read after mount.
    */
    ownedApplications: teamCharterIds(team.id, 'ownedApplicationIds')
      .map(applicationRowById)
      .filter((a): a is ApplicationRow => Boolean(a)),
    ownedEntitlements: resolveEntitlements(teamCharterIds(team.id, 'ownedEntitlementIds')),
    ownedTechnicalRoles: teamCharterIds(team.id, 'ownedTechnicalRoleIds').map((tid) => techRole(tid)).filter(Boolean).map((r) => toRoleRow(r!)),
    ownedBusinessRoles: teamCharterIds(team.id, 'ownedBusinessRoleIds').map((bid) => bizRoleById.get(bid)).filter(Boolean).map((r) => toRoleRow(r!)),
  };
}

// ---- Responsibilities (what a user identity owns or reviews) -----------
/** One thing a user identity is accountable for, and whether anyone else is too. */
export interface OwnedItem {
  id: string;
  name: string;
  type: OwnedEntityType;
  /** The seed owner list the store falls back to, so a transfer writes against the same base. */
  seedOwnerIds: string[];
  /** Other individuals plus Governance Teams accountable for it. 0 = it is left with nobody. */
  otherOwners: number;
  /** Entitlements only: the application it grants access in. */
  applicationId?: string;
  applicationName?: string;
}

/**
 * Everything a user identity owns (applications, entitlements, roles) or reviews (Governance
 * Teams), read from the owner store over the seed. For the disable flow: each of these has to
 * go to someone before the person stops signing in, or the item is left unowned.
 */
export function ownershipsOf(identityId: string): OwnedItem[] {
  const pick = (
    type: OwnedEntityType,
    items: { id: string; name: string; ownerIds: string[]; applicationId?: string; applicationName?: string }[],
  ): OwnedItem[] =>
    items.flatMap((it) => {
      const owners = getOwners(type, it.id, it.ownerIds);
      if (!owners.includes(identityId)) return [];
      const teams = type === 'governance-team' ? 0 : listGoverningTeams(type, it.id).length;
      return [
        {
          id: it.id,
          name: it.name,
          type,
          seedOwnerIds: it.ownerIds,
          otherOwners: owners.filter((o) => o !== identityId).length + teams,
          ...(it.applicationId ? { applicationId: it.applicationId, applicationName: it.applicationName } : {}),
        },
      ];
    });
  return [
    ...pick('application', catalogApps),
    ...pick('entitlement', allFlatEntitlements()),
    ...pick('technical-role', allTechnicalRoles()),
    ...pick('business-role', businessRoles),
    ...pick('governance-team', governanceTeams.map((g) => ({ id: g.id, name: g.name, ownerIds: g.reviewerIds }))),
  ];
}
