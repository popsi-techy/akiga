'use client';

/**
 * An entitlement's Hierarchy tab: the entitlements it is linked to, of the same application.
 *
 * Graph or List. The graph reads left to right: parents (what gives access to this one) on the
 * left, this entitlement in the middle, children (what it gives access to, requires, or is held
 * with) on the right. It opens one level deep each way; Expand One Level shows the next level,
 * when there is one, and Collapse goes back to one. Each line names its link.
 *
 * Add Parent and Add Child link an existing entitlement of the same application. A link is removed
 * from the list, or by selecting its line in the graph. Links never cross applications, never
 * duplicate, and never close a loop of "gives access to" (see `entitlement-links`).
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import UnfoldLessOutlined from '@mui/icons-material/UnfoldLessOutlined';
import UnfoldMoreOutlined from '@mui/icons-material/UnfoldMoreOutlined';
import {
  Avatar,
  Button,
  DataTable,
  Dialog,
  EmptyState,
  InfoBanner,
  Modal,
  RadioCardGroup,
  RelationshipCanvas,
  RowActions,
  SegmentedControl,
  Select,
  StatusChip,
  useToast,
  type CanvasEdge,
  type CanvasNode,
  type Column,
} from '@ds/components';
import { listEntitlementRows, type EntitlementRow } from '@/data/directory';
import {
  LINK_LABEL,
  LINK_VERB,
  addLink,
  linkProblem,
  listLinks,
  removeLink,
  type EntitlementLink,
  type LinkKind,
} from '@/data/entitlement-links';
import { formatDate } from '@/lib/datetime';
import { entitlementMeta } from './appResources';

interface Placed {
  entitlement: EntitlementRow;
  /** Negative: a parent level; positive: a child level; 0: this entitlement. */
  level: number;
  /** The link that connects it towards this entitlement. */
  link?: EntitlementLink;
}

/**
 * Walks the links out from the subject, all the way each way, then keeps what is within `depth`
 * levels. `deepest` is how far the hierarchy goes, so Expand One Level knows when it is done.
 * Children follow links out of an entitlement; parents follow links into it.
 */
function walk(subject: EntitlementRow, links: EntitlementLink[], ents: Map<string, EntitlementRow>, depth: number) {
  const all = new Map<string, Placed>([[subject.id, { entitlement: subject, level: 0 }]]);
  const go = (dir: 1 | -1) => {
    let frontier = [subject.id];
    for (let lvl = 1; frontier.length && lvl < 50; lvl++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const l of links) {
          const other = dir === 1 ? (l.parentId === id ? l.childId : null) : l.childId === id ? l.parentId : null;
          const ent = other ? ents.get(other) : undefined;
          if (!other || !ent || all.has(other)) continue;
          all.set(other, { entitlement: ent, level: dir * lvl, link: l });
          next.push(other);
        }
      }
      frontier = next;
    }
  };
  go(1);
  go(-1);
  // Layered placement: each entitlement sits at its LONGEST distance from the subject, not its
  // shortest, so every line runs one way (left to right). With the shortest distance, a diamond
  // (two routes to one child, one longer) drew its longer route backwards across the graph.
  const reached = new Set(all.keys());
  const deepen = (dir: 1 | -1) => {
    for (let pass = 0; pass < reached.size; pass++) {
      let moved = false;
      for (const l of links) {
        const [from, to] = dir === 1 ? [l.parentId, l.childId] : [l.childId, l.parentId];
        const f = all.get(from);
        const t = all.get(to);
        if (!f || !t || to === subject.id || Math.sign(t.level) !== dir || (f.level !== 0 && Math.sign(f.level) !== dir)) continue;
        if (Math.abs(f.level) + 1 > Math.abs(t.level)) {
          all.set(to, { ...t, level: dir * (Math.abs(f.level) + 1), link: l });
          moved = true;
        }
      }
      if (!moved) break;
    }
  };
  deepen(1);
  deepen(-1);
  const everything = [...all.values()];
  const placed = everything.filter((p) => Math.abs(p.level) <= depth);
  const shown = new Set(placed.map((p) => p.entitlement.id));
  // Every link between entitlements on screen, not only the path each was found by: a diamond
  // (two routes to one child) shows both of its routes.
  const edges = links.filter((l) => shown.has(l.parentId) && shown.has(l.childId));
  const deepest = Math.max(0, ...everything.map((p) => Math.abs(p.level)));
  return { placed, edges, deepest };
}

const levelName = (level: number) =>
  level === 0 ? 'This Entitlement' : level < 0 ? (level === -1 ? 'Parent' : `Parent Level ${-level}`) : level === 1 ? 'Child' : `Child Level ${level}`;

export function EntitlementHierarchy({ entitlement, onChanged }: { entitlement: EntitlementRow; onChanged?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [version, setVersion] = React.useState(0);
  const [view, setView] = React.useState<'graph' | 'list'>('graph');
  const [depth, setDepth] = React.useState(1);
  const [adding, setAdding] = React.useState<'parent' | 'child' | null>(null);
  const [removing, setRemoving] = React.useState<EntitlementLink | null>(null);
  const [selectedEdge, setSelectedEdge] = React.useState<string | null>(null);

  const ents = React.useMemo(() => new Map(listEntitlementRows().map((e) => [e.id, e])), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const links = React.useMemo(() => listLinks(), [version]);
  const { placed, edges, deepest } = React.useMemo(() => walk(entitlement, links, ents, depth), [entitlement, links, ents, depth]);

  const changed = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const levels = [...new Set(placed.map((p) => p.level))].sort((a, b) => a - b);
  const minLevel = levels[0] ?? 0;
  const nodes: CanvasNode[] = placed.map((p) => ({ id: p.entitlement.id, column: p.level - minLevel }));
  const canvasEdges: CanvasEdge[] = edges.map((l) => ({
    id: l.id,
    source: l.parentId,
    target: l.childId,
    label: LINK_VERB[l.kind],
    // A check, not a grant: drawn dashed so access-giving lines read as the solid ones.
    inactive: l.kind !== 'gives',
    // Most lines give access: their label waits for hover, so only the checks are labelled at rest.
    quiet: l.kind === 'gives',
  }));
  const columnLabels = levels.map(levelName);
  const selected = edges.find((l) => l.id === selectedEdge) ?? null;
  const others = placed.filter((p) => p.level !== 0).sort((a, b) => a.level - b.level || a.entitlement.name.localeCompare(b.entitlement.name));

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <SegmentedControl
        variant="inline"
        ariaLabel="Hierarchy view"
        value={view}
        onChange={(v) => setView(v as 'graph' | 'list')}
        options={[
          { value: 'graph', label: 'Graph' },
          { value: 'list', label: 'List' },
        ]}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" startIcon={<UnfoldMoreOutlined />} disabled={depth >= deepest} onClick={() => setDepth((d) => d + 1)}>
          Expand One Level
        </Button>
        <Button variant="secondary" size="sm" startIcon={<UnfoldLessOutlined />} disabled={depth <= 1} onClick={() => setDepth(1)}>
          Collapse
        </Button>
        <Button variant="secondary" size="sm" startIcon={<AddOutlined />} onClick={() => setAdding('parent')}>
          Add Parent
        </Button>
        <Button size="sm" startIcon={<AddOutlined />} onClick={() => setAdding('child')}>
          Add Child
        </Button>
      </div>
    </div>
  );

  const columns: Column<Placed & { id: string }>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      width: '34%',
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.entitlement.name} size="s" kind="entity" />
          <span className="truncate">{r.entitlement.name}</span>
        </span>
      ),
    },
    { id: 'level', header: 'Relationship', width: '18%', sortable: true, value: (r) => r.level, render: (r) => <span className="text-text-secondary">{levelName(r.level)}</span> },
    {
      id: 'kind',
      header: 'Link Type',
      width: '20%',
      sortable: true,
      value: (r) => (r.link ? LINK_LABEL[r.link.kind] : ''),
      render: (r) => (r.link ? <StatusChip intent="neutral" dot={false} label={LINK_LABEL[r.link.kind]} /> : null),
    },
    { id: 'on', header: 'Linked On', width: '16%', sortable: true, value: (r) => r.link?.createdAt ?? '', render: (r) => (r.link ? formatDate(r.link.createdAt) : '—') },
    {
      id: 'actions',
      header: 'Actions',
      width: 96,
      align: 'right',
      render: (r) => (
        <RowActions
          onInfo={() => router.push(`/iga/directory/entitlements/${r.entitlement.id}`)}
          infoLabel={`View details for ${r.entitlement.name}`}
          onRemove={() => r.link && setRemoving(r.link)}
          removeLabel={`Remove link to ${r.entitlement.name}`}
          removeTooltip="Remove Link"
        />
      ),
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {toolbar}

      {others.length === 0 ? (
        <div className="rounded-lg border border-border py-12">
          <EmptyState
            icon={<AccountTreeOutlined />}
            title="No Linked Entitlements"
            description={`Link entitlements of ${entitlement.applicationName} that this one gives access to, requires, or must be held with.`}
          />
        </div>
      ) : view === 'graph' ? (
        <>
          {selected && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-subtle px-4 py-2.5">
              <p className="min-w-0 text-body-sm text-text-primary">
                <span className="text-body-sm-medium">{ents.get(selected.parentId)?.name}</span> {LINK_LABEL[selected.kind].toLowerCase()}{' '}
                <span className="text-body-sm-medium">{ents.get(selected.childId)?.name}</span>
                <span className="text-text-secondary"> · Linked {formatDate(selected.createdAt)}</span>
              </p>
              <Button variant="secondary" size="sm" startIcon={<LinkOffOutlined />} onClick={() => setRemoving(selected)}>
                Remove Link
              </Button>
            </div>
          )}
          <div className="h-[520px] min-h-0 overflow-hidden rounded-xl">
            <RelationshipCanvas
              ariaLabel={`Hierarchy of ${entitlement.name}`}
              nodes={nodes}
              edges={canvasEdges}
              columnLabels={columnLabels}
              frameNodeId={entitlement.id}
              selectedEdgeId={selectedEdge}
              onEdgeClick={(id) => setSelectedEdge(id === selectedEdge ? null : id)}
              onBackgroundClick={() => setSelectedEdge(null)}
              onNodeClick={(id) => id !== entitlement.id && router.push(`/iga/directory/entitlements/${id}`)}
              nodeHeight={72}
              renderNode={(node, ctx) => {
                const p = placed.find((x) => x.entitlement.id === node.id);
                if (!p) return null;
                const subject = p.level === 0;
                return (
                  <div
                    className={[
                      'flex h-full flex-col justify-center rounded-lg border bg-surface px-3 transition-colors',
                      subject ? 'border-brand' : ctx.selected || ctx.hovered ? 'border-border-strong' : 'border-border',
                      ctx.dimmed ? 'opacity-40' : '',
                    ].join(' ')}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={p.entitlement.name} size="s" kind="entity" />
                      <div className="min-w-0">
                        <div className="truncate text-body-sm-medium text-text-primary" title={p.entitlement.name}>
                          {p.entitlement.name}
                        </div>
                        <div className="truncate text-caption text-text-secondary">
                          {subject ? 'This Entitlement' : entitlementMeta(p.entitlement.id, p.entitlement.name).type}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
          </div>
          <p className="text-caption text-text-secondary">
            Solid lines give access; dashed lines are checks, labelled with what they check. Hover a line for its link, select it to remove it, or select an entitlement to open it.
          </p>
        </>
      ) : (
        <DataTable
          layout="fixed"
          columns={columns}
          rows={others.map((p) => ({ ...p, id: p.entitlement.id }))}
          onRowClick={(r) => router.push(`/iga/directory/entitlements/${r.entitlement.id}`)}
          emptyTitle="No Linked Entitlements"
          emptyMessage="Add a parent or a child to link one."
        />
      )}

      {adding && (
        <LinkModal
          subject={entitlement}
          direction={adding}
          onClose={() => setAdding(null)}
          onAdded={(name, kind) => {
            setAdding(null);
            changed();
            toast.success(`${name} linked as a ${adding} (${LINK_LABEL[kind]}).`);
          }}
        />
      )}

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        tone="danger"
        title="Remove Link?"
        confirmLabel="Remove Link"
        onConfirm={() => {
          if (!removing) return;
          removeLink(removing.id);
          setRemoving(null);
          setSelectedEdge(null);
          changed();
          toast.success('Link removed.');
        }}
      >
        {removing && (
          <>
            {ents.get(removing.parentId)?.name} will no longer {LINK_LABEL[removing.kind].toLowerCase().replace('gives', 'give')} {ents.get(removing.childId)?.name}.
            {removing.kind === 'gives' ? ' Accounts that got it only through this link lose it from their effective access.' : ''}
          </>
        )}
      </Dialog>
    </div>
  );
}

/** Link an existing entitlement of the same application as a parent or a child. */
function LinkModal({
  subject,
  direction,
  onClose,
  onAdded,
}: {
  subject: EntitlementRow;
  direction: 'parent' | 'child';
  onClose: () => void;
  onAdded: (name: string, kind: LinkKind) => void;
}) {
  const [otherId, setOtherId] = React.useState('');
  const [kind, setKind] = React.useState<LinkKind>('gives');
  const candidates = listEntitlementRows().filter((e) => e.applicationId === subject.applicationId && e.id !== subject.id);
  const parentId = direction === 'parent' ? otherId : subject.id;
  const childId = direction === 'parent' ? subject.id : otherId;
  const problem = otherId ? linkProblem(parentId, childId, kind) : null;
  const other = candidates.find((c) => c.id === otherId);

  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      icon={<AccountTreeOutlined />}
      title={direction === 'parent' ? 'Add Parent Entitlement' : 'Add Child Entitlement'}
      subtitle={`An entitlement of ${subject.applicationName} that ${direction === 'parent' ? `links to ${subject.name}` : `${subject.name} links to`}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            startIcon={<AddOutlined />}
            disabled={!otherId || Boolean(problem)}
            onClick={() => {
              if (!other || problem) return;
              addLink(parentId, childId, kind);
              onAdded(other.name, kind);
            }}
          >
            Add Link
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Select
          label={direction === 'parent' ? 'Parent Entitlement' : 'Child Entitlement'}
          required
          searchable
          placeholder="Select entitlement"
          options={candidates.map((c) => ({ value: c.id, label: c.name }))}
          value={otherId}
          onChange={setOtherId}
          helperText={candidates.length ? undefined : `${subject.applicationName} has no other entitlements to link.`}
        />
        <div>
          <p className="mb-2 text-body-sm-strong text-text-primary">
            Link Type <span className="text-danger">*</span>
          </p>
          <RadioCardGroup
            columns={1}
            value={kind}
            onChange={(v) => setKind(v as LinkKind)}
            options={(['gives', 'requires', 'together'] as LinkKind[]).map((k) => {
              // Named for this link: the parent and child as they will be, the new one by its pick.
              const parentName = direction === 'parent' ? other?.name ?? 'The parent' : subject.name;
              const childName = direction === 'child' ? other?.name ?? 'the child' : subject.name;
              const say: Record<LinkKind, string> = {
                gives: `${parentName} grants ${childName}. It shows as effective access, not assigned.`,
                requires: `${parentName} can only be held while ${childName} is. Assigning it without ${childName} is flagged.`,
                together: `${parentName} and ${childName} are assigned and revoked as a pair. Holding one alone is flagged.`,
              };
              return { value: k, label: LINK_LABEL[k], description: say[k] };
            })}
          />
        </div>
        {problem && <InfoBanner tone="danger" description={problem} />}
      </div>
    </Modal>
  );
}
