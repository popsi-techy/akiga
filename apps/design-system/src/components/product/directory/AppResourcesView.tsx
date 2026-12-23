'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import AddIcon from '@mui/icons-material/Add';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import ArrowBack from '@mui/icons-material/ArrowBack';
import {
  Button,
  Card,
  DataTable,
  Drawer,
  EmptyState,
  IconTile,
  InfoRow,
  InfoRowGroup,
  Input,
  Modal,
  PeekPanel,
  PeekSlot,
  Section,
  Select,
  SettingsRow,
  StatusChip,
  Switch,
  TextAction,
  TextArea,
  useToast,
  type Column,
} from '@ds/components';
import { formatDateTime } from '@/lib/datetime';
import { RowLink } from './RowLink';
import {
  addAppResource,
  addPrivilege,
  addResourceType,
  getResourceType,
  listAppResources,
  listResourceTypes,
  subtreeIds,
  toKey,
  type AppResource,
  type ResourceType,
} from '@/data/app-resources';

/**
 * Application Resources › Resources: the things inside an application that access is granted
 * on, as a tree (left) and a list of the selected branch (right). Mirrors the real product:
 * resource types belong to the application type, a type's allowed parent builds the tree, and
 * a grantable type carries the privileges that can be granted on it.
 */
export function AppResourcesView({ applicationId, appType }: { applicationId: string; appType: string }) {
  const toast = useToast();
  const [version, setVersion] = React.useState(0);
  const bump = () => setVersion((v) => v + 1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = React.useMemo(() => listAppResources(applicationId), [applicationId, version]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const types = React.useMemo(() => listResourceTypes(appType), [appType, version]);
  const [node, setNode] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState('');
  const [peek, setPeek] = React.useState<AppResource | null>(null);
  const [typesOpen, setTypesOpen] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);

  const inBranch = node ? subtreeIds(all, node) : null;
  const q = search.trim().toLowerCase();
  const rows = all.filter(
    (x) =>
      (!inBranch || inBranch.has(x.id)) &&
      (!q || x.name.toLowerCase().includes(q) || x.externalId.toLowerCase().includes(q)),
  );

  const actions = (
    <span className="flex items-center gap-2">
      <Button variant="secondary" startIcon={<CategoryOutlined sx={{ fontSize: 18 }} />} onClick={() => setTypesOpen(true)}>
        Resource Types
      </Button>
      <Button startIcon={<AddIcon sx={{ fontSize: 18 }} />} onClick={() => setAddOpen(true)}>
        Add Resource
      </Button>
    </span>
  );

  const drawers = (
    <>
      <ResourceTypesDrawer open={typesOpen} appType={appType} types={types} onClose={() => setTypesOpen(false)} onChanged={bump} />
      <AddResourceDrawer
        open={addOpen}
        types={types}
        resources={all}
        defaultParentId={node}
        onClose={() => setAddOpen(false)}
        onAdd={(input) => {
          addAppResource({ ...input, applicationId });
          setAddOpen(false);
          bump();
          toast.success('Resource added.');
        }}
        onOpenTypes={() => {
          setAddOpen(false);
          setTypesOpen(true);
        }}
      />
    </>
  );

  if (all.length === 0) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="grid min-h-0 flex-1 place-items-center">
          <EmptyState
            size="md"
            icon={<Inventory2Outlined />}
            title="No Resources"
            description="Resources such as projects or repositories are imported when the application syncs. For applications without a connector, add them here."
            action={actions}
          />
        </div>
        {drawers}
      </div>
    );
  }

  const columns: Column<AppResource>[] = [
    {
      id: 'name',
      header: 'Name',
      width: '34%',
      value: (x) => x.name,
      sortable: true,
      render: (x) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <IconTile size="sm" icon={<Inventory2Outlined />} />
          <span className="truncate">
            <RowLink onClick={() => setPeek(x)}>{x.name}</RowLink>
          </span>
        </span>
      ),
    },
    { id: 'type', header: 'Type', value: (x) => getResourceType(x.typeId)?.name ?? '-', sortable: true },
    {
      id: 'external',
      header: 'External ID',
      value: (x) => x.externalId,
      render: (x) => <span className="truncate font-mono text-caption text-text-secondary">{x.externalId}</span>,
    },
    { id: 'modified', header: 'Last Modified', width: 180, value: (x) => formatDateTime(x.modifiedAt) },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder="Search by name or external ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <div className="ml-auto">{actions}</div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)] gap-5">
        <Card padding="2xs" className="ds-scroll h-full min-h-0 overflow-y-auto">
          <ResourceTree all={all} value={node} onChange={setNode} />
        </Card>
        <div className="flex min-h-0 min-w-0 gap-5">
          <div className="min-h-0 min-w-0 flex-1">
            <DataTable<AppResource>
              fillHeight
              layout="fixed"
              columns={columns}
              rows={rows}
              emptyTitle="No Matching Resources"
              emptyMessage="No resources match your search."
            />
          </div>
          <PeekSlot open={peek !== null}>
            {peek && <ResourcePeek resource={peek} all={all} onClose={() => setPeek(null)} />}
          </PeekSlot>
        </div>
      </div>
      {drawers}
    </div>
  );
}

function SourceChip({ source }: { source: AppResource['source'] }) {
  return <StatusChip intent={source === 'Sync' ? 'info' : 'neutral'} label={source === 'Sync' ? 'Synced' : 'Manual'} dot={false} />;
}

/** The resource tree: All Resources, then each resource with its children nested under it. */
function ResourceTree({
  all,
  value,
  onChange,
}: {
  all: AppResource[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [open, setOpen] = React.useState<Set<string>>(() => new Set(all.filter((x) => !x.parentId).map((x) => x.id)));
  const children = (id: string | null) =>
    all.filter((x) => x.parentId === id).sort((a, b) => a.name.localeCompare(b.name));
  const row = (active: boolean) =>
    `flex w-full items-center gap-1 rounded-md py-1.5 pr-2 text-left text-body-sm transition-colors ${
      active ? 'bg-surface-selected font-emphasis-soft text-text-primary' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
    }`;

  const branch = (x: AppResource, depth: number): React.ReactNode => {
    const kids = children(x.id);
    const expanded = open.has(x.id);
    return (
      <li key={x.id}>
        <div className="flex items-center" style={{ paddingLeft: depth * 12 }}>
          {kids.length > 0 ? (
            <button
              type="button"
              aria-label={expanded ? `Collapse ${x.name}` : `Expand ${x.name}`}
              aria-expanded={expanded}
              onClick={() =>
                setOpen((s) => {
                  const n = new Set(s);
                  if (n.has(x.id)) n.delete(x.id);
                  else n.add(x.id);
                  return n;
                })
              }
              className="grid h-6 w-5 shrink-0 place-items-center rounded-sm text-icon-subtle hover:text-text-primary"
            >
              <ChevronRightOutlined sx={{ fontSize: 16 }} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}
          <button type="button" onClick={() => onChange(x.id)} aria-current={value === x.id ? 'true' : undefined} className={row(value === x.id)}>
            <span className="truncate">{x.name}</span>
            {kids.length > 0 && <span className="ml-auto text-caption text-text-tertiary">{kids.length}</span>}
          </button>
        </div>
        {expanded && kids.length > 0 && <ul>{kids.map((k) => branch(k, depth + 1))}</ul>}
      </li>
    );
  };

  return (
    <nav aria-label="Resource Tree">
      <div className="mb-2 px-2 pt-1 text-overline uppercase text-text-tertiary">Resource Tree</div>
      <button type="button" onClick={() => onChange(null)} aria-current={value === null ? 'true' : undefined} className={`${row(value === null)} pl-2`}>
        All Resources
        <span className="ml-auto text-caption text-text-tertiary">{all.length}</span>
      </button>
      <ul className="mt-0.5">{children(null).map((x) => branch(x, 0))}</ul>
    </nav>
  );
}

function ResourcePeek({ resource, all, onClose }: { resource: AppResource; all: AppResource[]; onClose: () => void }) {
  const type = getResourceType(resource.typeId);
  const parent = all.find((y) => y.id === resource.parentId);
  return (
    <PeekPanel avatar={<IconTile size="lg" icon={<Inventory2Outlined />} />} title={resource.name} subtitle={type?.name} onClose={onClose}>
      {resource.description && <p className="pt-3 text-body-sm text-text-secondary">{resource.description}</p>}
      <div className="pt-3">
        <InfoRowGroup icons={false}>
          <InfoRow label="Type" value={type?.name ?? '-'} />
          <InfoRow label="External ID" value={resource.externalId} />
          <InfoRow label="Parent" value={parent?.name ?? 'None (Top Level)'} />
          <InfoRow label="Source" valueWrap value={<SourceChip source={resource.source} />} />
          <InfoRow label="Last Modified" value={formatDateTime(resource.modifiedAt)} />
        </InfoRowGroup>
      </div>
      <div className="pt-5">
        <div className="mb-2 text-overline uppercase text-text-tertiary">Privileges ({type?.privileges.length ?? 0})</div>
        {type && type.privileges.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {type.privileges.map((pr) => (
              <StatusChip key={pr.key} intent="neutral" label={pr.name} dot={false} />
            ))}
          </div>
        ) : (
          <p className="text-body-sm text-text-tertiary">
            {type?.grantable === false ? 'Access is not granted on this type.' : 'No privileges are defined for this type yet.'}
          </p>
        )}
      </div>
    </PeekPanel>
  );
}

/** Resource Types: the kinds of resources this application type has, and their privileges. */
function ResourceTypesDrawer({
  open,
  appType,
  types,
  onClose,
  onChanged,
}: {
  open: boolean;
  appType: string;
  types: ResourceType[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [selected, setSelected] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState('');
  const [newOpen, setNewOpen] = React.useState(false);
  const [privOpen, setPrivOpen] = React.useState(false);
  const type = types.find((t) => t.id === selected);
  const nameOf = (id: string | null) => (id ? types.find((t) => t.id === id)?.name ?? '-' : 'None (Top Level)');
  const q = search.trim().toLowerCase();
  const shown = types.filter((t) => !q || t.name.toLowerCase().includes(q) || t.key.toLowerCase().includes(q));

  const columns: Column<ResourceType>[] = [
    {
      id: 'name',
      header: 'Name',
      width: '30%',
      render: (t) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">
            <RowLink onClick={() => setSelected(t.id)}>{t.name}</RowLink>
          </span>
          {t.builtIn && <LockOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" aria-label="Built In" />}
        </span>
      ),
    },
    { id: 'key', header: 'Key', render: (t) => <span className="truncate font-mono text-caption text-text-secondary">{t.key}</span> },
    { id: 'parent', header: 'Parent Type', value: (t) => nameOf(t.parentTypeId) },
    { id: 'by', header: 'Defined By', width: 110, value: (t) => (t.builtIn ? 'Built In' : 'Custom') },
    { id: 'priv', header: 'Privileges', width: 100, align: 'right', value: (t) => t.privileges.length },
  ];

  return (
    <Drawer
      open={open}
      onClose={() => {
        setSelected(null);
        onClose();
      }}
      width={760}
      title="Resource Types"
      subtitle="The kinds of resources in this application and the privileges that can be granted on them."
    >
      {type ? (
        <>
          <div>
            <TextAction icon={<ArrowBack />} onClick={() => setSelected(null)}>
              Back to Resource Types
            </TextAction>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span className="text-h5 text-text-primary">{type.name}</span>
              <StatusChip intent="neutral" label={type.builtIn ? 'Built In' : 'Custom'} dot={false} />
            </span>
            {type.builtIn && (
              <span className="flex items-center gap-1 text-caption text-text-tertiary">
                <LockOutlined sx={{ fontSize: 14 }} /> Managed by the Application Integration
              </span>
            )}
          </div>
          <InfoRowGroup icons={false}>
            <InfoRow label="Key" value={type.key} />
            <InfoRow label="Parent Type" value={nameOf(type.parentTypeId)} />
            <InfoRow label="Access" value={type.grantable ? 'Can Be Granted' : 'Not Granted'} />
          </InfoRowGroup>
          <Section
            title={`Privileges (${type.privileges.length})`}
            boxed={type.privileges.length > 0}
            action={
              type.grantable ? (
                <TextAction icon={<AddIcon />} onClick={() => setPrivOpen(true)}>
                  Add Privilege
                </TextAction>
              ) : undefined
            }
          >
            {type.privileges.length > 0 ? (
              <ul className="divide-y divide-border">
                {type.privileges.map((pr) => (
                  <li key={pr.key} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-body-sm text-text-primary">{pr.name}</span>
                    <span className="font-mono text-caption text-text-tertiary">{pr.key}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                size="sm"
                icon={<CategoryOutlined />}
                title="No Privileges"
                description={type.grantable ? 'No privileges are defined for this resource type yet.' : 'Access is not granted on this type.'}
              />
            )}
          </Section>
        </>
      ) : types.length === 0 ? (
        <EmptyState
          size="md"
          icon={<CategoryOutlined />}
          title="No Resource Types"
          description={`No resource types exist for ${appType} yet.`}
          action={
            <Button startIcon={<AddIcon sx={{ fontSize: 18 }} />} onClick={() => setNewOpen(true)}>
              New Resource Type
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex items-center gap-3">
            <div className="w-full max-w-xs">
              <Input
                placeholder="Search by name or key"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <div className="ml-auto">
              <Button variant="secondary" startIcon={<AddIcon sx={{ fontSize: 18 }} />} onClick={() => setNewOpen(true)}>
                New Resource Type
              </Button>
            </div>
          </div>
          <DataTable<ResourceType>
            layout="fixed"
            columns={columns}
            rows={shown}
            emptyTitle="No Matching Resource Types"
            emptyMessage="No resource types match your search."
          />
        </>
      )}
      <NewResourceTypeModal
        open={newOpen}
        types={types}
        onClose={() => setNewOpen(false)}
        onAdd={(input) => {
          addResourceType({ ...input, appType });
          setNewOpen(false);
          onChanged();
          toast.success('Resource type added.');
        }}
      />
      {type && (
        <AddPrivilegeModal
          open={privOpen}
          existing={type.privileges.map((x) => x.key)}
          onClose={() => setPrivOpen(false)}
          onAdd={(pr) => {
            addPrivilege(type.id, pr);
            setPrivOpen(false);
            onChanged();
            toast.success('Privilege added.');
          }}
        />
      )}
    </Drawer>
  );
}

/** Name and key, with the key following the name until it is edited by hand. */
function useNameKey(open: boolean) {
  const [name, setName] = React.useState('');
  const [key, setKey] = React.useState('');
  const [keyEdited, setKeyEdited] = React.useState(false);
  React.useEffect(() => {
    if (open) {
      setName('');
      setKey('');
      setKeyEdited(false);
    }
  }, [open]);
  return {
    name,
    key,
    setName: (v: string) => {
      setName(v);
      if (!keyEdited) setKey(toKey(v));
    },
    setKey: (v: string) => {
      setKeyEdited(true);
      setKey(toKey(v));
    },
  };
}

function NewResourceTypeModal({
  open,
  types,
  onClose,
  onAdd,
}: {
  open: boolean;
  types: ResourceType[];
  onClose: () => void;
  onAdd: (input: { name: string; key: string; parentTypeId: string | null; grantable: boolean }) => void;
}) {
  const f = useNameKey(open);
  const [parent, setParent] = React.useState('');
  const [grantable, setGrantable] = React.useState(true);
  const [tried, setTried] = React.useState(false);
  React.useEffect(() => {
    if (open) {
      setParent('');
      setGrantable(true);
      setTried(false);
    }
  }, [open]);
  const taken = types.some((t) => t.key === f.key);
  const submit = () => {
    setTried(true);
    if (!f.name.trim() || !f.key || taken) return;
    onAdd({ name: f.name.trim(), key: f.key, parentTypeId: parent || null, grantable });
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Resource Type"
      icon={<CategoryOutlined />}
      width={520}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Add</Button>
        </>
      }
    >
      <Input label="Name" required placeholder="e.g. Code Repository" value={f.name} onChange={(e) => f.setName(e.target.value)} error={tried && !f.name.trim() ? 'Enter a name.' : undefined} inputProps={{ maxLength: 250 }} />
      <Input
        label="Key"
        required
        placeholder="e.g. CODE_REPOSITORY"
        value={f.key}
        onChange={(e) => f.setKey(e.target.value)}
        error={tried && !f.key ? 'Enter a key.' : tried && taken ? 'This key is already used.' : undefined}
        helperText="Uppercase letters, numbers and underscores. The application uses it to match resources."
        inputProps={{ maxLength: 95 }}
      />
      <Select
        label="Allowed Parent Type"
        placeholder="None (Top Level)"
        value={parent}
        onChange={setParent}
        options={[{ value: '', label: 'None (Top Level)' }, ...types.map((t) => ({ value: t.id, label: t.name }))]}
      />
      <SettingsRow surface="subtle" title="Access Can Be Granted" description="Privileges can be defined and granted on resources of this type.">
        <Switch checked={grantable} onChange={(e) => setGrantable(e.target.checked)} inputProps={{ 'aria-label': 'Access Can Be Granted' }} />
      </SettingsRow>
    </Modal>
  );
}

function AddPrivilegeModal({
  open,
  existing,
  onClose,
  onAdd,
}: {
  open: boolean;
  existing: string[];
  onClose: () => void;
  onAdd: (p: { name: string; key: string }) => void;
}) {
  const f = useNameKey(open);
  const [tried, setTried] = React.useState(false);
  React.useEffect(() => {
    if (open) setTried(false);
  }, [open]);
  const taken = existing.includes(f.key);
  const submit = () => {
    setTried(true);
    if (!f.name.trim() || !f.key || taken) return;
    onAdd({ name: f.name.trim(), key: f.key });
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Privilege"
      icon={<LockOutlined />}
      width={480}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Add</Button>
        </>
      }
    >
      <Input label="Name" required placeholder="e.g. Write" value={f.name} onChange={(e) => f.setName(e.target.value)} error={tried && !f.name.trim() ? 'Enter a name.' : undefined} />
      <Input
        label="Key"
        required
        placeholder="e.g. WRITE"
        value={f.key}
        onChange={(e) => f.setKey(e.target.value)}
        error={tried && !f.key ? 'Enter a key.' : tried && taken ? 'This key is already used.' : undefined}
      />
    </Modal>
  );
}

function AddResourceDrawer({
  open,
  types,
  resources,
  defaultParentId,
  onClose,
  onAdd,
  onOpenTypes,
}: {
  open: boolean;
  types: ResourceType[];
  resources: AppResource[];
  defaultParentId: string | null;
  onClose: () => void;
  onAdd: (input: Omit<AppResource, 'id' | 'source' | 'modifiedAt' | 'applicationId'>) => void;
  onOpenTypes: () => void;
}) {
  const [name, setName] = React.useState('');
  const [typeId, setTypeId] = React.useState('');
  const [parentId, setParentId] = React.useState('');
  const [externalId, setExternalId] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [tried, setTried] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setName('');
    setExternalId('');
    setDescription('');
    setTried(false);
    // Opened from a branch of the tree: start with a type that fits under it.
    const parent = resources.find((x) => x.id === defaultParentId);
    const fits = parent ? types.find((t) => t.parentTypeId === parent.typeId) : undefined;
    setTypeId(fits?.id ?? '');
    setParentId(fits && parent ? parent.id : '');
  }, [open, defaultParentId, resources, types]);

  const type = types.find((t) => t.id === typeId);
  const parents = type?.parentTypeId ? resources.filter((x) => x.typeId === type.parentTypeId) : [];
  const needsParent = Boolean(type?.parentTypeId);

  const submit = () => {
    setTried(true);
    if (!name.trim() || !type || (needsParent && !parentId)) return;
    onAdd({
      name: name.trim(),
      typeId: type.id,
      parentId: needsParent ? parentId : null,
      externalId: externalId.trim() || toKey(name),
      description: description.trim() || undefined,
    });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add Resource"
      subtitle="Add a resource manually, for an application whose connector does not import it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={types.length === 0}>
            Add Resource
          </Button>
        </>
      }
    >
      {types.length === 0 ? (
        <EmptyState
          size="sm"
          icon={<CategoryOutlined />}
          title="No Resource Types"
          description="A resource needs a type. Add one first."
          action={
            <Button variant="secondary" onClick={onOpenTypes}>
              Open Resource Types
            </Button>
          }
        />
      ) : (
        <>
          <Input label="Name" required placeholder="e.g. Payments Service" value={name} onChange={(e) => setName(e.target.value)} error={tried && !name.trim() ? 'Enter a name.' : undefined} />
          <Select
            label="Resource Type"
            required
            placeholder="Select a type"
            value={typeId}
            onChange={(v) => {
              setTypeId(v);
              setParentId('');
            }}
            options={types.map((t) => ({ value: t.id, label: t.name }))}
            error={tried && !type ? 'Select a type.' : undefined}
          />
          {needsParent && (
            <Select
              label={`Parent ${getResourceType(type!.parentTypeId!)?.name ?? ''}`}
              required
              placeholder={parents.length ? 'Select a parent' : 'No parent of this type yet'}
              value={parentId}
              onChange={setParentId}
              options={parents.map((x) => ({ value: x.id, label: x.name }))}
              error={tried && !parentId ? 'Select a parent.' : undefined}
            />
          )}
          <Input
            label="External ID"
            placeholder="e.g. 700226"
            value={externalId}
            onChange={(e) => setExternalId(e.target.value)}
            helperText="The id the application uses. Leave empty to use the name."
          />
          <TextArea label="Description" placeholder="What this resource is for" value={description} onChange={(e) => setDescription(e.target.value)} />
        </>
      )}
    </Drawer>
  );
}

export default AppResourcesView;
