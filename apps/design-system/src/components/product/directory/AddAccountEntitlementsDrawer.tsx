'use client';

import * as React from 'react';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Button,
  DataTable,
  Drawer,
  EmptyState,
  FilterButton,
  FilterDrawer,
  FilterPopover,
  Input,
  MultiSelect,
  SelectionPanel,
  type Column,
  type FilterGroup,
  type FilterSelection,
} from '@ds/components';
import { riskTier, RISK_TIER_LABEL, type RiskTier } from '@/lib/risk';
import { listEntitlementRows, type EntitlementRow } from '@/data/directory';
import { addAccountEntitlements } from '@/data/app-accounts-store';
import { assignmentImpact, impactIsEmpty, type AssignmentImpact } from '@/data/entitlement-links';
import { nestedEntitlementsEnabled } from '@/data/system-settings';
import { AssignImpactModal } from './AssignImpactModal';
import { RiskScoreChip } from './RiskScoreChip';
import { EntityAvatar } from './EntityAvatar';
import { EntitlementTip } from './EntitlementTip';
import { ApplicationCell, ApplicationIcon, applicationFilterOption } from './appResources';

/**
 * Assign Entitlements to an app account — the Baseline drawer's anatomy: the catalog to choose
 * from with its search, and what has been chosen in a rail beside it.
 *
 * The catalog is every application's entitlements, less the ones the account already holds —
 * an account can hold entitlements from several applications (a directory or IdP account
 * carries the groups other applications read). Listing a held one would offer an add that does
 * nothing. The Filter narrows the catalog to one application.
 */
export function AddAccountEntitlementsDrawer({
  open,
  accountId,
  accountName,
  applicationName,
  heldIds,
  onClose,
  onAdded,
  filterVariants = false,
}: {
  open: boolean;
  accountId: string;
  accountName: string;
  /** The account's own application — named in the copy, not a limit on the catalog. */
  applicationId: string;
  applicationName: string;
  /** What the account holds now — left out of the catalog. */
  heldIds: string[];
  onClose: () => void;
  onAdded: (count: number) => void;
  /**
   * DEMO, for review: show three filter designs side by side — V1 the application menu, V2 the
   * DS FilterDrawer, V3 a Jira-style faceted popover. All three drive one selection. Remove once
   * a variant is chosen.
   */
  filterVariants?: boolean;
}) {
  const [picked, setPicked] = React.useState<Set<string>>(new Set());
  const [search, setSearch] = React.useState('');
  // One selection, by category, shared by every filter variant: `application` and `risk`.
  const [sel, setSel] = React.useState<FilterSelection>({});
  const [v2Open, setV2Open] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setPicked(new Set());
    setSearch('');
    setSel({});
  }, [open]);
  const appSel = sel.application ?? [];
  const riskSel = sel.risk ?? [];

  const held = React.useMemo(() => new Set(heldIds), [heldIds]);
  const catalog = React.useMemo(
    () => (open ? listEntitlementRows().filter((e) => !held.has(e.id)) : []),
    [open, held],
  );

  // One option per application in the catalog, with how many it offers, most first.
  const appOptions = React.useMemo(() => {
    const byApp = new Map<string, { id: string; name: string; count: number }>();
    for (const e of catalog) {
      const o = byApp.get(e.applicationId) ?? { id: e.applicationId, name: e.applicationName, count: 0 };
      o.count += 1;
      byApp.set(e.applicationId, o);
    }
    return [...byApp.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [catalog]);

  const q = search.trim().toLowerCase();
  const filtered = catalog.filter(
    (e) =>
      (appSel.length === 0 || appSel.includes(e.applicationId)) &&
      (riskSel.length === 0 || riskSel.includes(riskTier(e.risk))) &&
      (!q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q)),
  );
  const activeCount = appSel.length + riskSel.length;

  const tiers: RiskTier[] = ['critical', 'high', 'medium', 'low'];
  const filterGroups: FilterGroup[] = [
    {
      id: 'application',
      label: 'Application',
      optionHeader: 'Application',
      searchPlaceholder: 'Search by name e.g. Salesforce',
      options: appOptions.map((o) => applicationFilterOption(o.id, o.name, o.id)),
    },
    {
      id: 'risk',
      label: 'Risk Level',
      optionHeader: 'Risk Level',
      searchPlaceholder: 'Search by level e.g. High',
      options: tiers.map((t) => ({
        id: t,
        label: RISK_TIER_LABEL[t],
      })),
    },
  ];

  // V1: applications as a multi-select dropdown, loaded ten at a time as you scroll.
  const v1 = (label: string) => (
    <div className="w-44 shrink-0">
      <MultiSelect
        ariaLabel={label}
        emptyLabel="All Applications"
        maxChips={1}
        pageSize={10}
        selectAll
        staged
        menuAlign="right"
        value={appSel}
        onChange={(ids) => setSel({ ...sel, application: ids })}
        options={appOptions.map((o) => ({
          value: o.id,
          label: o.name,
          icon: <ApplicationIcon id={o.id} name={o.name} size={18} />,
        }))}
      />
    </div>
  );


  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // When a pick is linked to others (children it brings, prerequisites, pairs, a circle), the
  // assignment is reviewed in a dialog first, so nothing arrives unannounced.
  const [impact, setImpact] = React.useState<AssignmentImpact | null>(null);
  const assign = (extraIds: string[] = []) => {
    const ids = [...picked, ...extraIds];
    addAccountEntitlements(accountId, ids, heldIds);
    setImpact(null);
    onAdded(ids.length);
  };
  const add = () => {
    if (picked.size === 0) return;
    const i = nestedEntitlementsEnabled() ? assignmentImpact([...picked], heldIds) : null;
    if (i && !impactIsEmpty(i)) setImpact(i);
    else assign();
  };

  const columns: Column<EntitlementRow>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      width: 208,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <EntityAvatar kind="entitlement" name={r.name} />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary" title={r.name}>
            {r.name}
          </span>
          {/* What it is, one hover away — the shared entitlement card. */}
          <EntitlementTip entitlement={r} />
        </div>
      ),
    },
    {
      id: 'application',
      header: 'Application',
      sortable: true,
      width: 128,
      value: (r) => r.applicationName,
      render: (r) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
    },
    {
      id: 'description',
      header: 'Description',
      value: (r) => r.description,
      render: (r) => (
        <span className="block truncate text-text-secondary" title={r.description}>
          {r.description || '—'}
        </span>
      ),
    },
    {
      id: 'risk',
      header: 'Risk Score',
      sortable: true,
      // Room for the widest chip, "Critical (100)", inside the cell padding.
      width: 136,
      value: (r) => r.risk,
      render: (r) => <RiskScoreChip score={r.risk} />,
    },
  ];

  return (
    <>
    <Drawer
      open={open}
      onClose={onClose}
      icon={<ShieldOutlined sx={{ fontSize: 22 }} />}
      title="Assign Entitlements"
      subtitle={`Grant ${accountName} (${applicationName}) entitlements from any application.`}
      width={980}
      disablePadding
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {catalog.length > 0 && (
            <Button onClick={add} disabled={picked.size === 0}>
              {picked.size ? `Assign Entitlements (${picked.size})` : 'Assign Entitlements'}
            </Button>
          )}
        </>
      }
    >
      {catalog.length === 0 ? (
        <div className="grid h-full place-items-center">
          <EmptyState
            size="md"
            icon={<ShieldOutlined />}
            title="Nothing Left to Assign"
            description="This account already holds every entitlement in the catalog."
          />
        </div>
      ) : (
        <div className="flex h-full min-h-0">
          {/* Toolbar → table is 12px (visual-language §8.1). */}
          <div className="flex min-w-0 flex-1 flex-col gap-3 px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <Input
                  placeholder="Search by name e.g. Sales User"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>
              {filterVariants ? (
                // DEMO for review — the three designs side by side, all on one selection.
                <>
                  {v1('Filter V1')}
                  <FilterButton label="Filter V2" count={activeCount} onClick={() => setV2Open(true)} />
                  <FilterPopover label="Filter V3" groups={filterGroups} value={sel} onApply={setSel} />
                </>
              ) : appOptions.length > 1 ? (
                v1('Filter')
              ) : null}
            </div>
            <div className="min-h-0 flex-1">
              <DataTable<EntitlementRow>
                layout="fixed"
                columns={columns}
                rows={filtered}
                fillHeight
                selectable
                // Controlled: a search narrows the rows, and picks made before it must survive.
                selectedIds={[...picked]}
                onSelectionChange={(ids) => setPicked(new Set(ids))}
                emptyTitle="No Matches"
                emptyMessage="No entitlement matches your search or filter."
              />
            </div>
          </div>

          <div className="w-[280px] shrink-0 border-l border-border px-6 py-5">
            <SelectionPanel
              title="Selected"
              items={catalog
                .filter((e) => picked.has(e.id))
                .map((e) => ({ id: e.id, label: e.name, sublabel: e.applicationName }))}
              onRemove={(id) => toggle(id)}
              onClearAll={() => setPicked(new Set())}
              countLabel={(n) => `${n} ${n === 1 ? 'entitlement' : 'entitlements'}`}
              emptyTitle="Nothing Selected"
              emptyMessage="Tick the entitlements to assign to this account."
            />
          </div>
        </div>
      )}
      {filterVariants && (
        <FilterDrawer
          open={v2Open}
          onClose={() => setV2Open(false)}
          groups={filterGroups}
          value={sel}
          onApply={(next) => {
            setSel(next);
            setV2Open(false);
          }}
          title="Filter Entitlements"
          renderStatus={(staged) => {
            const a = staged.application ?? [];
            const r = staged.risk ?? [];
            const n = catalog.filter(
              (e) => (a.length === 0 || a.includes(e.applicationId)) && (r.length === 0 || r.includes(riskTier(e.risk))),
            ).length;
            return `${n} of ${catalog.length} entitlements`;
          }}
        />
      )}
    </Drawer>
      <AssignImpactModal
        open={impact !== null}
        accountName={accountName}
        picked={catalog.filter((e) => picked.has(e.id))}
        impact={impact}
        onBack={() => setImpact(null)}
        onConfirm={assign}
      />
    </>
  );
}

export default AddAccountEntitlementsDrawer;
