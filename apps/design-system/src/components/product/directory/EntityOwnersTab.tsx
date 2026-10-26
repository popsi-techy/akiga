'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import AddIcon from '@mui/icons-material/Add';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { Avatar, Button, Card, EmptyState, DataTable, Dialog, IdentityCell, Input, NavList, PeekPanel, PeekSlot, RowActions, StatusChip, type Column, useToast, FilterButton } from '@ds/components';
import {
  listGoverningTeams,
  listTeamsNotGoverning,
  addGoverningTeams,
  removeGoverningTeam,
  canGovernanceTeamsOwn,
  listUserIdentities,
  resolvePeople,
  getGovernanceTeamDetail,
  type GovernanceTeamRow,
  type UserIdentityRow,
} from '@/data/directory';
import { forgetTeamAdded, getOwners, ownerAddedAt, recordTeamsAdded, setOwners, teamAddedAt, type OwnedEntityType } from '@/data/entity-owners';
import { formatDateTime } from '@/lib/datetime';
import { IDENTITY_STATUS } from './identityStatus';
import { IdentityDetailsBody } from './IdentityDetailsBody';

import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { IdentityTip } from './IdentityTip';
import { GovernanceTeamTip } from './GovernanceTeamTip';

/** How the empty copy names the thing being owned. */
const ENTITY_NOUN: Record<OwnedEntityType, string> = {
  application: 'application',
  entitlement: 'entitlement',
  'technical-role': 'technical role',
  'business-role': 'business role',
  'governance-team': 'governance team',
  'sod-policy': 'SoD policy',
};
const entityNoun = (t: OwnedEntityType) => ENTITY_NOUN[t];

/**
 * The "Assigned Owners" / "Reviewers" tab, shared by every governable Directory
 * entity. Owners come from the workforce; assignments persist in the entity-owners
 * store (seeded from the entity's initial ownerIds).
 *
 * The two owner kinds and the table chrome match Emergency Access: a 240px
 * NavList rail, a centred empty page (not an empty table), a filter icon, and
 * RowActions that peek without charging a kebab click.
 */
export function EntityOwnersTab({
  entityType,
  entityId,
  seedOwnerIds,
  label = 'Owner',
  emptyHint,
  onChanged,
}: {
  entityType: OwnedEntityType;
  entityId: string;
  seedOwnerIds: string[];
  label?: string;
  emptyHint?: string;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const lower = label.toLowerCase();
  /**
   * The row whose details are open beside the table — a person or a team, never both.
   *
   * One piece of state rather than two, because the panel is one slot: two would let a
   * stale person sit behind a team, and closing one would reveal the other.
   */
  const [peek, setPeek] = React.useState<
    { kind: 'owner'; row: UserIdentityRow } | { kind: 'team'; row: GovernanceTeamRow } | null
  >(null);
  /**
   * Ownership has two shapes, and the rail is how you switch between them: named
   * individuals, and the Governance Teams whose charter covers this entity. One
   * merged table would hide the distinction that matters at audit — who personally
   * answers for this, versus which body does.
   */
  const [view, setView] = React.useState<'individual' | 'teams'>('individual');
  React.useEffect(() => setPeek(null), [view]);
  /**
   * Some entities have no team half of ownership at all — a governance team
   * cannot be owned by one, and an SoD policy answers to named people. Those
   * drop the rail rather than offer a view that is empty by definition.
   */
  const canHaveTeams = canGovernanceTeamsOwn(entityType);
  /*
    Team ownership is store-backed now, so it is read after mount like the individual
    owners below it — read during render, the server would answer with the seed charter
    and the client with the store.
  */
  const [teams, setTeams] = React.useState<GovernanceTeamRow[]>([]);
  const refreshTeams = React.useCallback(() => {
    setTeams(canGovernanceTeamsOwn(entityType) ? listGoverningTeams(entityType, entityId) : []);
  }, [entityType, entityId]);
  React.useEffect(refreshTeams, [refreshTeams]);
  // Render seed defaults on the server; sync from the store after mount (no hydration mismatch).
  const [ownerIds, setOwnerIds] = React.useState<string[]>(seedOwnerIds);
  React.useEffect(() => {
    setOwnerIds(getOwners(entityType, entityId, seedOwnerIds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, entityId]);
  const persist = (ids: string[]) => {
    setOwnerIds(ids);
    setOwners(entityType, entityId, ids, ownerIds);
    onChanged?.();
  };

  const [search, setSearch] = React.useState('');
  const owners = resolvePeople(ownerIds).filter(
    (o) => o.name.toLowerCase().includes(search.toLowerCase()) || o.email.toLowerCase().includes(search.toLowerCase()),
  );
  const teamRows = teams.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));

  const [addOpen, setAddOpen] = React.useState(false);
  const candidates = React.useMemo(
    // Only active identities can own: an inactive one would answer for nothing.
    () => (addOpen ? listUserIdentities().filter((u) => u.status === 'active' && !ownerIds.includes(u.id)) : []),
    [addOpen, ownerIds],
  );
  const openAdd = () => setAddOpen(true);

  /*
    Removing is confirmed, and the last one cannot go: an application nobody answers for
    has nobody to approve its requests or review its access. Individuals and teams count
    together — a team alone is real accountability.
  */
  const [removing, setRemoving] = React.useState<{ kind: 'owner' | 'team'; id: string; name: string } | null>(null);
  const accountableCount = ownerIds.length + teams.length;
  const isLast = accountableCount <= 1;
  const confirmRemove = () => {
    if (!removing) return;
    if (removing.kind === 'owner') {
      persist(ownerIds.filter((x) => x !== removing.id));
      if (peek?.kind === 'owner' && peek.row.id === removing.id) setPeek(null);
    } else {
      removeGoverningTeam(entityType, entityId, removing.id);
      forgetTeamAdded(entityType, entityId, removing.id);
      refreshTeams();
      if (peek?.kind === 'team' && peek.row.id === removing.id) setPeek(null);
      onChanged?.();
    }
    toast.success(`${removing.name} removed.`);
    setRemoving(null);
  };

  /*
    Adding a team writes the entity into that team's charter — the relation lives on the
    team, and `addGoverningTeams` is what keeps that fact out of this component. What the
    reader does here is the same gesture as adding a person, which is the whole point:
    both halves of ownership are editable from the thing being owned.
  */
  const [addTeamsOpen, setAddTeamsOpen] = React.useState(false);
  const teamCandidates = React.useMemo(
    () => (addTeamsOpen ? listTeamsNotGoverning(entityType, entityId) : []),
    [addTeamsOpen, entityType, entityId],
  );
  /** The hover cards' open-page link, until those pages are wired from here. */
  const openPagePending = () => toast.info('Opening this page from here is coming soon.');

  const applyAddTeams = (ids: string[]) => {
    addGoverningTeams(entityType, entityId, ids);
    recordTeamsAdded(entityType, entityId, ids);
    refreshTeams();
    setAddTeamsOpen(false);
    onChanged?.();
    const teamName = ids.length === 1 ? teamCandidates.find((t) => t.id === ids[0])?.name : undefined;
    toast.success(teamName ? `${teamName} added as a Governance Team.` : `${ids.length} Governance Teams added.`);
  };
  const applyAdd = (ids: string[]) => {
    const n = ids.length;
    if (n === 0) return;
    persist(Array.from(new Set([...ownerIds, ...ids])));
    setAddOpen(false);
    // Name the person when there is one — "1 owner added" left the reader to check who.
    const personName = n === 1 ? candidates.find((c) => c.id === ids[0])?.name : undefined;
    toast.success(personName ? `${personName} added as ${/^[aeiou]/.test(lower) ? 'an' : 'a'} ${lower}.` : `${n} ${lower}s added.`);
  };

  /* Same rule as Emergency Access: an empty half is a page, not a table with no
     rows. Search and a header over nothing read as a failed load. */
  const isBlank = view === 'individual' ? ownerIds.length === 0 : teams.length === 0;

  const columns: Column<UserIdentityRow>[] = [
    {
      id: 'name',
      header: label,
      width: 240,
      sortable: true,
      value: (o) => o.name,
      render: (o) => <IdentityCell name={o.name} email={o.email} />,
    },
    /*
      Status, because an owner who has left still owns on paper: requests route to them and
      nobody answers. Added, because an auditor asks when someone became accountable. They
      stay while the details panel is open: the table scrolls sideways under its pinned
      name column instead of dropping columns (owner's call).
    */
    ...[
          {
            id: 'status',
            header: 'Status',
            width: 120,
            sortable: true,
            value: (o: UserIdentityRow) => o.status,
            render: (o: UserIdentityRow) => (
              <StatusChip intent={IDENTITY_STATUS[o.status].intent} label={IDENTITY_STATUS[o.status].label} />
            ),
          },
          {
            id: 'added',
            header: 'Added On',
            width: 180,
            sortable: true,
            value: (o: UserIdentityRow) => ownerAddedAt(entityType, entityId, o.id),
            render: (o: UserIdentityRow) => (
              <span className="text-body-sm text-text-secondary">
                {formatDateTime(ownerAddedAt(entityType, entityId, o.id))}
              </span>
            ),
          },
        ],
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      render: (o) => (
        <RowActions
          onInfo={() => setPeek({ kind: 'owner', row: o })}
          infoLabel={`View details for ${o.name}`}
          onRemove={() => setRemoving({ kind: 'owner', id: o.id, name: o.name })}
          removeLabel={`Remove ${o.name}`}
          removeTooltip={`Remove ${lower}`}
        />
      ),
    },
  ];
  const teamColumns: Column<GovernanceTeamRow>[] = [
    {
      id: 'name',
      header: 'Governance Team',
      width: 200,
      sortable: true,
      value: (t) => t.name,
      // The team's initial, not a fixed icon: one glyph repeated down the column
      // is decoration, and the letter at least varies by row.
      render: (t) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={t.name} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{t.name}</span>
        </div>
      ),
    },
    // Every column stays while the details panel is open: the table scrolls sideways under
    // its pinned name column, with a shadow hinting at what is off to the right.
    ...[
          {
            id: 'description',
            header: 'Description',
            // A width, so the table keeps a minimum and scrolls rather than squeezing.
            width: 260,
            render: (t: GovernanceTeamRow) => (
              <span className="block truncate text-body-sm text-text-secondary" title={t.description}>
                {t.description}
              </span>
            ),
          },
          {
            id: 'members',
            header: 'Reviewers',
            align: 'right' as const,
            // Room for the label and the sort arrow's slot, which is held even before sorting.
            width: 124,
            sortable: true,
            value: (t: GovernanceTeamRow) => t.reviewerCount,
            render: (t: GovernanceTeamRow) => (
              <span className="text-body-sm tabular-nums text-text-primary">{t.reviewerCount}</span>
            ),
          },
          {
            id: 'added',
            header: 'Added On',
            width: 180,
            sortable: true,
            value: (t: GovernanceTeamRow) => teamAddedAt(entityType, entityId, t.id),
            render: (t: GovernanceTeamRow) => (
              <span className="text-body-sm text-text-secondary">
                {formatDateTime(teamAddedAt(entityType, entityId, t.id))}
              </span>
            ),
          },
        ],
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      // The same pair the individual rows carry. A team row that could only be
      // inspected, next to person rows that could be removed, was the asymmetry that
      // made this half look like a read-only report.
      render: (t) => (
        <RowActions
          onInfo={() => setPeek({ kind: 'team', row: t })}
          infoLabel={`View details for ${t.name}`}
          onRemove={() => setRemoving({ kind: 'team', id: t.id, name: t.name })}
          removeLabel={`Remove ${t.name}`}
          removeTooltip="Remove governance team"
        />
      ),
    },
  ];

  const rail = canHaveTeams ? (
    // 4px (2xs) clears the selected outline from a 240px rail without
    // spending 16px of the column on gutter. The card fills the column
    // so the rail and the table share one height.
    <Card padding="2xs" className="h-full min-h-0 w-[240px]">
      <NavList
        ariaLabel="Owner type"
        value={view}
        onChange={(id) => setView(id as 'individual' | 'teams')}
        items={[
          { id: 'individual', icon: <PersonOutline sx={{ fontSize: 18 }} />, label: `Individual ${lower}s`, count: ownerIds.length },
          { id: 'teams', icon: <GroupsOutlined sx={{ fontSize: 18 }} />, label: 'Governance Teams', count: teams.length },
        ]}
      />
    </Card>
  ) : null;

  const emptyCopy =
    view === 'individual'
      ? {
          title: `No ${lower}s`,
          message: emptyHint ?? `Add the people who answer for this ${entityNoun(entityType)}.`,
          action: `Add ${lower}s`,
        }
      : {
          title: 'No Governance Teams',
          /*
            This used to read "Team ownership is assigned on the team" and send the reader
            to the Governance Teams list. Both halves of that were wrong: the team's own
            Owned Applications tab is a read-only table with no Add either, so the
            sentence named a place where the job also could not be done — and there was no
            reason for the asymmetry in the first place. The charter is a many-to-many
            relation and this is one of its two legitimate ends.
          */
          message: `No Governance Team is accountable for this ${entityNoun(entityType)} yet. A team answers for it as a body, alongside any named ${lower}s.`,
          action: 'Add Governance Teams',
        };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={
          canHaveTeams
            ? 'grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5'
            : 'flex min-h-0 flex-1 flex-col'
        }
      >
        {rail}

        <div className="flex min-h-0 flex-1 flex-col">
          {isBlank ? (
            <div className="grid min-h-0 flex-1 place-items-center">
              <EmptyState
                size="md"
                icon={view === 'individual' ? <PersonAddAltOutlined /> : <GroupsOutlined />}
                title={emptyCopy.title}
                description={emptyCopy.message}
                action={
                  <Button
                    startIcon={<AddIcon />}
                    onClick={view === 'individual' ? openAdd : () => setAddTeamsOpen(true)}
                  >
                    {emptyCopy.action}
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              {/* One line: search and filter on the left, Add on the right. The search gives
                  way first, so Add never drops under it. */}
              <div className="mb-3 flex shrink-0 items-center gap-3">
                <div className="min-w-0 max-w-sm flex-1">
                  <Input
                    placeholder="Search by name e.g. Priya Sharma"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                  />
                </div>
                <FilterButton onClick={() => toast.info('Filters coming soon.')} />
                <div className="ml-auto shrink-0">
                  {view === 'individual' ? (
                    <Button startIcon={<AddIcon />} onClick={openAdd}>
                      Add {label}s
                    </Button>
                  ) : (
                    <Button startIcon={<AddIcon />} onClick={() => setAddTeamsOpen(true)}>
                      Add Governance Teams
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex min-h-0 flex-1">
                <div className="min-h-0 min-w-0 flex-1">
                  {view === 'individual' ? (
                    <DataTable<UserIdentityRow>
                      layout="fixed"
                      columns={columns}
                      rows={owners}
                      fillHeight
                      onRowClick={(o) => setPeek({ kind: 'owner', row: o })}
                      emptyTitle={`No ${lower}s match`}
                      emptyMessage="Try a different name or email."
                    />
                  ) : (
                    <DataTable<GovernanceTeamRow>
                      layout="fixed"
                      columns={teamColumns}
                      rows={teamRows}
                      fillHeight
                      onRowClick={(t) => setPeek({ kind: 'team', row: t })}
                      emptyTitle="No Governance Teams Match"
                      emptyMessage="Try a different name."
                    />
                  )}
                </div>

                <PeekSlot open={peek !== null}>
                  {peek?.kind === 'owner' && (
                    <PeekPanel
                      avatar={<Avatar name={peek.row.name} size="sm" kind="person" />}
                      title={peek.row.name}
                      onClose={() => setPeek(null)}
                      footer={
                        <Button
                          variant="secondary"
                          fullWidth
                          startIcon={<OpenInNewOutlined sx={{ fontSize: 18 }} />}
                          onClick={() => router.push(`/iga/directory/user-identities/${peek.row.id}`)}
                        >
                          Open Identity Page
                        </Button>
                      }
                    >
                      <IdentityDetailsBody identity={peek.row} surface="bare" />
                    </PeekPanel>
                  )}
                  {peek?.kind === 'team' && (
                    <PeekPanel
                      avatar={<Avatar name={peek.row.name} size="sm" kind="entity" />}
                      title={peek.row.name}
                      onClose={() => setPeek(null)}
                      footer={
                        <Button
                          variant="secondary"
                          fullWidth
                          startIcon={<OpenInNewOutlined sx={{ fontSize: 18 }} />}
                          onClick={() => router.push(`/iga/directory/governance-teams/${peek.row.id}`)}
                        >
                          Open Team Page
                        </Button>
                      }
                    >
                      <p className="pt-3 text-body-sm text-text-secondary">{peek.row.description}</p>
                      {/* The people, not a count: the reader opened the panel to see who
                          reviews for this team. */}
                      {(() => {
                        const reviewers = getGovernanceTeamDetail(peek.row.id)?.reviewers ?? [];
                        return (
                          <section className="pt-4" aria-label="Reviewers">
                            <h3 className="text-body-sm-strong text-text-primary">Reviewers ({reviewers.length})</h3>
                            {reviewers.length === 0 ? (
                              <p className="mt-1 text-body-sm text-text-secondary">This team has no reviewers yet.</p>
                            ) : (
                              <ul className="mt-1 divide-y divide-border">
                                {reviewers.map((p) => (
                                  <li key={p.id} className="px-1 py-2.5">
                                    <IdentityCell name={p.name} email={p.email} />
                                  </li>
                                ))}
                              </ul>
                            )}
                          </section>
                        );
                      })()}
                    </PeekPanel>
                  )}
                </PeekSlot>
              </div>
            </>
          )}
        </div>
      </div>

      {/* `TableSelectDrawer` rather than a second hand-rolled two-pane drawer: search,
          pagination, the running selection and the footer are all identical to the people
          picker, and only the rows differ. */}
      <TableSelectDrawer
        open={addTeamsOpen}
        onClose={() => setAddTeamsOpen(false)}
        title="Add Governance Teams"
        subtitle={`A team answers for this ${entityNoun(entityType)} as a body at review.`}
        icon={<GroupsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Governance Team"
        nameAdornment={(r) => {
          const team = teamCandidates.find((t) => t.id === r.id);
          return team ? (
            <RowHoverReveal>
              <GovernanceTeamTip team={team} onOpen={openPagePending} />
            </RowHoverReveal>
          ) : null;
        }}
        entity="governance team"
        entityPlural="governance teams"
        rows={teamCandidates.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          data: { reviewers: t.reviewerCount },
        }))}
        // How many people answer for the team at review — the same count the team list shows.
        extraColumns={[{ id: 'reviewers', header: 'Reviewers', width: 110, align: 'right' }]}
        selectedIds={[]}
        onApply={applyAddTeams}
        showRisk={false}
      />

      {/* The same picker as Add Governance Teams: one way to add to ownership, whichever half. */}
      <TableSelectDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={`Add ${lower}s`}
        subtitle={`${label}s come from the workforce and answer for this ${entityNoun(entityType)}.`}
        icon={<PersonAddAltOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Name"
        descriptionHeader="Email"
        avatarKind="person"
        nameAdornment={(r) => {
          const person = candidates.find((c) => c.id === r.id);
          return person ? (
            <RowHoverReveal>
              <IdentityTip identity={person} onOpen={openPagePending} />
            </RowHoverReveal>
          ) : null;
        }}
        entity={lower}
        entityPlural={`${lower}s`}
        confirmLabel={`Add ${lower}s`}
        rows={candidates.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.email,
          data: { department: c.department || '—', jobTitle: c.jobTitle || '—' },
        }))}
        // In a company of hundreds, the name alone does not say which Priya is the right owner.
        descriptionPlacement="below-name"
        extraColumns={[
          { id: 'department', header: 'Department', width: 140 },
          { id: 'jobTitle', header: 'Job Title', width: 180 },
        ]}
        selectedIds={NO_SELECTION}
        onApply={applyAdd}
        showRisk={false}
      />

      {removing && isLast ? (
        <Dialog
          open
          onClose={() => setRemoving(null)}
          title={`${removing.name} is the only one accountable`}
          confirmLabel={`Add ${lower}s`}
          onConfirm={() => {
            setRemoving(null);
            setView('individual');
            openAdd();
          }}
        >
          Removing them would leave this {entityNoun(entityType)} with no {lower} and no Governance Team, so
          access requests would have nobody to approve them. Add another {lower} or a team first.
        </Dialog>
      ) : (
        <Dialog
          open={removing !== null}
          onClose={() => setRemoving(null)}
          title={`Remove ${removing?.name ?? ''}?`}
          tone="danger"
          confirmLabel="Remove"
          onConfirm={confirmRemove}
        >
          {removing?.kind === 'team'
            ? `${removing.name} will no longer answer for this ${entityNoun(entityType)} at review.`
            : `${removing?.name ?? ''} will no longer be ${/^[aeiou]/.test(lower) ? 'an' : 'a'} ${lower} of this ${entityNoun(entityType)}. Requests and reviews stop routing to them.`}
        </Dialog>
      )}
    </div>
  );
}

export default EntityOwnersTab;

/** Stable: the picker resets its selection whenever `selectedIds` changes identity. */
const NO_SELECTION: string[] = [];

/**
 * Hides a row's info tip until the row is hovered or something in it has focus, so a
 * long picker list is not a column of repeated icons. Focus keeps it reachable by keyboard.
 */
function RowHoverReveal({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex opacity-0 transition-opacity focus-within:opacity-100 [tr:focus-within_&]:opacity-100 [tr:hover_&]:opacity-100">
      {children}
    </span>
  );
}
