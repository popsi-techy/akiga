'use client';

import * as React from 'react';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import LanOutlined from '@mui/icons-material/LanOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import { Avatar, Button, Card, DataTable, Dialog, EmptyState, Input, Menu, NavList, StatusChip, useToast, type Column, InfoTip, TextAction } from '@ds/components';
import { AuthorizationDrawer } from './AuthorizationDrawer';
import { ConnectionConfiguration } from './ConnectionConfiguration';
import { ScimInboundPanel } from './ScimInboundPanel';
import { OutOfBandSettings } from './OutOfBandSettings';
import { OracleAuthorizationPanel } from './oracle/OracleAuthorizationPanel';
import { OracleInitialLoadPanel } from './oracle/OracleInitialLoadPanel';
import { isOracleHcmApplication } from '@/data/oracle-hcm';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import {
  METHOD_LABEL,
  deleteAuthorization,
  listAuthorizations,
  setAuthorized,
  type AppAuthorization,
} from '@/data/provisioning-auth';
import { EVENT_KINDS, SCIM_EVENT_KINDS, listConnectionEvents } from '@/data/connection-events';
import { applicationHasScimInbound, applicationIsScimProvisioned } from '@/data/scim-inbound';
import { oobSetOnEvents } from '@/data/out-of-band';

export type ProvisioningSection = 'authorization' | 'initialLoad' | 'connection' | 'manage' | 'advanced' | 'outOfBand';
type Section = ProvisioningSection;

/**
 * Provisioning — everything the connector needs before it can act on this
 * application. Authorization, then the events: sign-in has to exist before a call
 * can be tested. REST calls are configured, mapped and run/paused on Manage
 * connections (mapping is a tab of each API call); SCIM/UMAPI/AD events are mapped
 * and run/paused on Attribute mapping.
 *
 * The jobs sit in a 240px NavList rail, same as Owners — a section
 * switcher beside the work, not a segmented control above it.
 */
export function ProvisioningSetupTab({
  applicationId,
  applicationName,
  onChanged,
  section: sectionProp,
  onSection,
  onOpenBasicDetails,
}: {
  applicationId: string;
  applicationName: string;
  onChanged?: () => void;
  section?: Section;
  onSection?: (section: Section) => void;
  onOpenBasicDetails?: () => void;
}) {
  const toast = useToast();
  const [uncontrolled, setUncontrolled] = React.useState<Section>('authorization');
  const section = sectionProp ?? uncontrolled;
  const setSection = (next: Section) => {
    onSection?.(next);
    if (sectionProp === undefined) setUncontrolled(next);
  };
  const [rows, setRows] = React.useState<AppAuthorization[]>([]);
  const [search, setSearch] = React.useState('');
  const [editing, setEditing] = React.useState<AppAuthorization | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [removing, setRemoving] = React.useState<AppAuthorization | null>(null);

  // Stored in localStorage, so it can only be read after mount.
  const [eventCount, setEventCount] = React.useState(0);

  const refresh = React.useCallback(() => {
    setRows(listAuthorizations(applicationId));
    const events = listConnectionEvents(applicationId);
    const catalog = applicationIsScimProvisioned(applicationId) ? SCIM_EVENT_KINDS : EVENT_KINDS;
    const catalogKinds = new Set<string>(catalog.map((k) => k.value));
    setEventCount(events.filter((e) => catalogKinds.has(e.kind)).length);
  }, [applicationId]);
  React.useEffect(() => refresh(), [refresh]);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) || METHOD_LABEL[r.method].toLowerCase().includes(q),
      )
    : rows;

  const authorize = (r: AppAuthorization) => {
    setAuthorized(r.id, true);
    refresh();
    onChanged?.();
    toast.success(`Authorized with ${METHOD_LABEL[r.method]}.`);
  };

  const noneYet = rows.length === 0;
  // Oracle Fusion HCM signs in with one setup of its own, and can read full loads from files.
  const [oracle, setOracle] = React.useState(false);
  React.useEffect(() => setOracle(isOracleHcmApplication(applicationId)), [applicationId]);
  const showScimInbound = applicationHasScimInbound(applicationId);
  const [scimProvisioned, setScimProvisioned] = React.useState(false);
  React.useEffect(() => {
    setScimProvisioned(applicationIsScimProvisioned(applicationId));
  }, [applicationId]);
  React.useEffect(() => {
    // Attribute mapping (REST) and Manage connections (SCIM) were folded into the one
    // connection surface — a link or setup step still naming them lands there.
    if (section === 'advanced' || section === 'manage') setSection('connection');
    // Where out-of-band detection is set up on the fetch events, its old section lands there too.
    if (section === 'outOfBand' && oobSetOnEvents(applicationId)) setSection('connection');
  }, [section, applicationId]);

  const openAdd = () => {
    setEditing(null);
    setDrawerOpen(true);
  };

  const confirmRemove = () => {
    if (!removing) return;
    deleteAuthorization(removing.id);
    setRemoving(null);
    refresh();
    onChanged?.();
    toast.success('Authorization removed. The product can no longer reach this application.');
  };

  const columns: Column<AppAuthorization>[] = [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" kind="entity" />
          <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 150,
      value: (r) => (r.authorized ? 'authorized' : 'not-authorized'),
      render: (r) =>
        r.authorized ? (
          <StatusChip intent="success" label="Authorized" />
        ) : (
          <StatusChip intent="warning" label="Not Authorized" />
        ),
    },
    {
      id: 'actions',
      header: 'Actions',
      // The row's most-used action stays visible as a link; the rest live in the menu.
      width: 160,
      align: 'right',
      value: () => '',
      render: (r) => (
        <div className="flex items-center justify-end gap-3" onClick={(e) => e.stopPropagation()}>
          <TextAction icon={<VpnKeyOutlined />} onClick={() => authorize(r)}>
            {r.authorized ? 'Reauthorize' : 'Authorize'}
          </TextAction>
          <Menu
            items={[
              {
                label: 'Edit',
                icon: <EditOutlined sx={{ fontSize: 18 }} />,
                onClick: () => {
                  setEditing(r);
                  setDrawerOpen(true);
                },
              },
              ...(r.authorized
                ? [
                    {
                      label: 'Deauthorize',
                      icon: <LinkOffOutlined sx={{ fontSize: 18 }} />,
                      onClick: () => {
                        setAuthorized(r.id, false);
                        refresh();
                        toast.info('Deauthorized. The credentials are kept.');
                      },
                    },
                  ]
                : []),
              {
                label: 'Remove',
                icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                danger: true,
                onClick: () => setRemoving(r),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
    <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5">
      {/* 4px (2xs) clears the selected outline from a 240px rail without
          spending 16px of the column on gutter. Same card as Owners. */}
      <Card padding="2xs" className="h-full min-h-0 w-[240px]">
        <NavList
          ariaLabel="Provisioning section"
          value={section}
          onChange={(id) => setSection(id as Section)}
          items={[
            {
              id: 'authorization',
              icon: <KeyOutlined sx={{ fontSize: 18 }} />,
              label: 'Authorization',
              count: oracle ? undefined : rows.length,
            },
            ...(oracle
              ? [{ id: 'initialLoad', icon: <StorageOutlined sx={{ fontSize: 18 }} />, label: 'Initial Load' }]
              : []),
            {
              id: 'connection',
              // REST folds configuring the calls and running/pausing them into one
              // "Manage connections" surface.
              icon: <LanOutlined sx={{ fontSize: 18 }} />,
              // One name on every app type — SCIM included (owner's call).
              label: 'Manage Connections',
              count: eventCount,
            },
            // Set up on the fetch events instead (Manage Connections) where that model is on.
            ...(oobSetOnEvents(applicationId)
              ? []
              : [
                  {
                    id: 'outOfBand',
                    icon: <DifferenceOutlined sx={{ fontSize: 18 }} />,
                    label: 'Out-of-Band Change Detection',
                  },
                ]),
          ]}
        />
      </Card>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {section === 'authorization' && oracle && (
          <OracleAuthorizationPanel
            applicationId={applicationId}
            onChanged={() => {
              refresh();
              onChanged?.();
            }}
          />
        )}
        {section === 'initialLoad' && oracle && <OracleInitialLoadPanel applicationId={applicationId} />}
        {section === 'authorization' && !oracle && (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {/* The endpoint IGA exposes, above the methods IGA uses: one short strip. */}
            {showScimInbound ? (
              <div className="mb-4 shrink-0">
                <ScimInboundPanel applicationId={applicationId} />
              </div>
            ) : null}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {/* With the endpoint card above, the table needs its own name to read as a
                  second thing on the page rather than as part of the card. */}
              {showScimInbound ? (
                <div className="mb-3 flex shrink-0 items-center gap-1.5">
                  <h2 className="text-h5 text-text-primary">Outbound Authorizations ({rows.length})</h2>
                  <InfoTip content="API credentials the product uses to call and manage this target application." label="About outbound authorizations" size={15} />
                </div>
              ) : null}
              {noneYet ? (
                <div className="grid min-h-0 flex-1 place-items-center">
                  <EmptyState
                    size="md"
                    icon={<KeyOutlined />}
                    title="No Authorization Yet"
                    description="The product cannot reach this application until it knows how to sign in. Add an authorization method to start provisioning."
                    action={
                      <Button startIcon={<AddOutlined />} onClick={openAdd}>
                        Add Authorization
                      </Button>
                    }
                  />
                </div>
              ) : (
                <>
                  <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1 max-w-sm">
                      <Input
                        placeholder="Search by name e.g. Production OAuth"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                      />
                    </div>
                    <div className="ml-auto shrink-0">
                      <Button startIcon={<AddOutlined />} onClick={openAdd}>
                        Add Authorization
                      </Button>
                    </div>
                  </div>
                  <div className="min-h-0 flex-1">
                    <DataTable<AppAuthorization>
                      layout="auto"
                      columns={columns}
                      rows={filtered}
                      fillHeight
                      emptyTitle="No Methods Match"
                      emptyMessage="Try a different search, or add an authorization method."
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {/* No scroller here: the section is a catalog beside a peek panel, and it
            owns the scroll on the catalog column so the panel keeps full height. */}
        {section === 'connection' && (
          <div className="min-h-0 flex-1">
            <ConnectionConfiguration
              applicationId={applicationId}
              applicationName={applicationName}
              authorizations={rows}
              onChanged={() => {
                refresh();
                onChanged?.();
              }}
            />
          </div>
        )}
        {section === 'outOfBand' && (
          <div className="ds-scroll min-h-0 flex-1 overflow-y-auto pb-6">
            <OutOfBandSettings applicationId={applicationId} applicationName={applicationName} onOpenBasicDetails={onOpenBasicDetails} />
          </div>
        )}
      </div>
    </div>

      <AuthorizationDrawer
        open={drawerOpen}
        applicationId={applicationId}
        existing={editing}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => {
          setDrawerOpen(false);
          refresh();
          onChanged?.();
        }}
      />

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove this authorization?"
        confirmLabel="Remove"
        tone="danger"
        onConfirm={confirmRemove}
      >
        Provisioning stops immediately and the stored credentials are deleted. You will need to enter them again to
        reconnect.
      </Dialog>
    </div>
  );
}
