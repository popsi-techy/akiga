'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import LanOutlined from '@mui/icons-material/LanOutlined';
import ToggleOnOutlined from '@mui/icons-material/ToggleOnOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  Dialog,
  Input,
  Menu,
  NavList,
  StatusChip,
  useToast,
  type Column,
} from '@ds/components';
import { AuthorizationDrawer } from './AuthorizationDrawer';
import { AdvancedAttributeMappingPanel } from './AdvancedAttributeMappingPanel';
import { ConnectionConfiguration } from './ConnectionConfiguration';
import { ManageConnections } from './ManageConnections';
import { ScimInboundPanel } from './ScimInboundPanel';
import {
  GRANT_TYPES,
  METHOD_LABEL,
  deleteAuthorization,
  listAuthorizations,
  setAuthorized,
  type AppAuthorization,
} from '@/data/provisioning-auth';
import { EVENT_KINDS, SCIM_EVENT_KINDS, listConnectionEvents } from '@/data/connection-events';
import { applicationHasScimInbound, applicationIsScimProvisioned } from '@/data/scim-inbound';

export type ProvisioningSection = 'authorization' | 'connection' | 'manage' | 'advanced';
type Section = ProvisioningSection;

/**
 * Provisioning — everything the connector needs before it can act on this
 * application. Authorization, then connection configuration: sign-in has to
 * exist before a call can be tested. REST types then map attributes on
 * Advanced. Every type has Manage connections to run or pause its events —
 * the REST inbound/outbound catalog, or the three SCIM/UMAPI/AD events.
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
}: {
  applicationId: string;
  applicationName: string;
  onChanged?: () => void;
  section?: Section;
  onSection?: (section: Section) => void;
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
  const [enabledCount, setEnabledCount] = React.useState(0);
  const [mappingCount, setMappingCount] = React.useState(0);

  const refresh = React.useCallback(() => {
    setRows(listAuthorizations(applicationId));
    const events = listConnectionEvents(applicationId);
    const catalog = applicationIsScimProvisioned(applicationId) ? SCIM_EVENT_KINDS : EVENT_KINDS;
    const catalogKinds = new Set<string>(catalog.map((k) => k.value));
    setEventCount(events.filter((e) => catalogKinds.has(e.kind)).length);
    setEnabledCount(events.filter((e) => e.enabled && catalogKinds.has(e.kind)).length);
    setMappingCount(
      events
        .filter((e) => e.kind === 'accounts-fetch' || e.kind === 'entitlements-fetch' || e.kind === 'group-membership')
        .reduce((n, e) => n + e.attributes.length, 0),
    );
  }, [applicationId]);
  React.useEffect(() => refresh(), [refresh]);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) || METHOD_LABEL[r.method].toLowerCase().includes(q),
      )
    : rows;

  const grantLabel = (r: AppAuthorization) =>
    r.method === 'oauth2'
      ? GRANT_TYPES.find((g) => g.value === r.oauth?.grantType)?.label ?? '—'
      : 'Not applicable';

  const authorize = (r: AppAuthorization) => {
    setAuthorized(r.id, true);
    refresh();
    onChanged?.();
    toast.success(`Authorized with ${METHOD_LABEL[r.method]}.`);
  };

  const noneYet = rows.length === 0;
  const showScimInbound = applicationHasScimInbound(applicationId);
  const [scimProvisioned, setScimProvisioned] = React.useState(false);
  React.useEffect(() => {
    setScimProvisioned(applicationIsScimProvisioned(applicationId));
  }, [applicationId]);
  React.useEffect(() => {
    if (scimProvisioned && section === 'advanced') setSection('connection');
    // REST merged Manage connections into the connection surface — send any
    // lingering 'manage' selection there.
    if (!scimProvisioned && section === 'manage') setSection('connection');
  }, [scimProvisioned, section]);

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
    toast.success('Authorization removed. IGA can no longer reach this application.');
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
      id: 'method',
      header: 'Type',
      sortable: true,
      width: 160,
      value: (r) => METHOD_LABEL[r.method],
      render: (r) => <StatusChip intent="neutral" label={METHOD_LABEL[r.method]} dot={false} />,
    },
    {
      id: 'grant',
      header: 'Grant Type',
      sortable: true,
      width: 200,
      value: grantLabel,
      render: (r) => (
        <span className={r.method === 'oauth2' ? 'text-text-secondary' : 'text-text-tertiary'}>{grantLabel(r)}</span>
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
          <StatusChip intent="warning" label="Not authorized" />
        ),
    },
    {
      id: 'connect',
      header: 'Connection',
      width: 150,
      value: () => '',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            authorize(r);
          }}
          className="text-body-sm-strong text-text-link hover:underline"
        >
          {r.authorized ? 'Reauthorize' : 'Authorize'}
        </button>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      value: () => '',
      render: (r) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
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
              count: rows.length,
            },
            {
              id: 'connection',
              // REST folds configuring the calls and running/pausing them into one
              // "Manage connections" surface; SCIM keeps this as Attribute mapping.
              icon: scimProvisioned ? <TuneOutlined sx={{ fontSize: 18 }} /> : <LanOutlined sx={{ fontSize: 18 }} />,
              label: scimProvisioned ? 'Attribute mapping' : 'Manage connections',
              count: eventCount,
            },
            // REST types map fields on Advanced. SCIM keeps a separate Manage
            // connections for running or pausing its three events; REST does not —
            // the toggle lives on the merged Manage connections surface above.
            ...(!scimProvisioned
              ? [
                  {
                    id: 'advanced' as const,
                    icon: <TuneOutlined sx={{ fontSize: 18 }} />,
                    label: 'Attribute mapping',
                    count: mappingCount,
                  },
                ]
              : [
                  {
                    id: 'manage' as const,
                    icon: <ToggleOnOutlined sx={{ fontSize: 18 }} />,
                    label: 'Manage connections',
                    count: enabledCount,
                  },
                ]),
          ]}
        />
      </Card>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {section === 'authorization' && (
          <div className="flex min-h-0 min-w-0 flex-1 gap-5">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {noneYet ? (
                <div className="grid min-h-0 flex-1 place-items-center">
                  <div className="flex max-w-md flex-col items-center px-6 py-10 text-center">
                    <h2 className="text-h5 text-text-primary">No authorization yet</h2>
                    <p className="mt-1.5 text-body-sm text-text-secondary">
                      IGA cannot reach this application until it knows how to sign in. Add an
                      authorization method to start provisioning.
                    </p>
                    <div className="mt-5">
                      <Button startIcon={<AddOutlined />} onClick={openAdd}>
                        Add Authorization
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1 max-w-sm">
                      <Input
                        placeholder="Search by name e.g. Salesforce OAuth"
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
                      emptyTitle="No methods match"
                      emptyMessage="Try a different search, or add an authorization method."
                    />
                  </div>
                </>
              )}
            </div>
            {showScimInbound ? <ScimInboundPanel applicationId={applicationId} /> : null}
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
        {section === 'manage' && (
          <div className="min-h-0 flex-1">
            <ManageConnections
              applicationId={applicationId}
              onChanged={() => {
                refresh();
                onChanged?.();
              }}
            />
          </div>
        )}
        {section === 'advanced' && (
          <AdvancedAttributeMappingPanel
            applicationId={applicationId}
            applicationName={applicationName}
            onChanged={() => {
              refresh();
              onChanged?.();
            }}
          />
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
