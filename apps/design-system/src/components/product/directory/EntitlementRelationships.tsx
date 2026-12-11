'use client';

/**
 * An entitlement's Linked Entitlements tab: the other entitlements of its application it is linked to.
 *
 * - A short card on top opens Visualize Linked Entitlements in a modal: every linked entitlement in one
 *   picture, for when the shape matters more than the rows. Named as something to look at, not
 *   a workspace: it is view-only, and links are added and removed in the lists below.
 * - Under it, the same 240px NavList rail as Assigned Owners, one section per kind of link, so
 *   each list needs no column saying what its rows are and has one Add button:
 *   - **Parents**: holders of these inherit this entitlement. **Children**: holders of this
 *     entitlement inherit these. Both at any depth; Path names the steps of an indirect one.
 *   - **Prerequisites**: must be assigned before this entitlement. **Required For**: the
 *     reverse. **Paired With**: assigned and revoked together. These grant nothing; they are checks.
 */
import * as React from 'react';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import OpenInFullOutlined from '@mui/icons-material/OpenInFullOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import { Button, Card, EntityTitle, IconTile, Modal, NavList } from '@ds/components';
import type { EntitlementRow } from '@/data/directory';
import { linkCounts } from '@/data/entitlement-links';
import { EntitlementHierarchy } from './EntitlementHierarchy';
import { EntitlementDependencies } from './EntitlementDependencies';

type Section = 'parents' | 'children' | 'circular' | 'prerequisites' | 'requiredFor' | 'paired';

export function EntitlementRelationships({ entitlement, onChanged }: { entitlement: EntitlementRow; onChanged?: () => void }) {
  const [section, setSection] = React.useState<Section>('children');
  const [graphOpen, setGraphOpen] = React.useState(false);
  // Set when the graph is opened from a row's eye: it shows only that chain.
  const [graphPath, setGraphPath] = React.useState<string[] | undefined>(undefined);
  const [learnOpen, setLearnOpen] = React.useState(false);
  const [version, setVersion] = React.useState(0);
  const changed = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const counts = React.useMemo(() => linkCounts(entitlement.id), [entitlement.id, version]);
  const icon = (I: typeof RuleOutlined) => <I sx={{ fontSize: 18 }} />;

  return (
    <div className="flex h-full min-h-0 flex-col gap-5">
      <Card padding="sm" className="shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <IconTile icon={<AccountTreeOutlined />} />
          <div className="min-w-0 flex-1">
            <div className="text-body-sm-strong text-text-primary">Visualize Linked Entitlements</div>
            <div className="text-body-sm text-text-secondary">Maps the parents, children and indirect links of {entitlement.name} in one graph.</div>
          </div>
          <Button variant="secondary" startIcon={<OpenInFullOutlined />} onClick={() => setGraphOpen(true)}>
            Visualize
          </Button>
        </div>
      </Card>

      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5">
        {/* 4px (2xs) clears the selected outline, as on Assigned Owners. */}
        {/* The Card surface, laid out by hand so the list can fill its height and the Learn box sit at the foot. */}
        <div className="h-full min-h-0 w-[240px] overflow-hidden rounded-lg border border-border bg-surface p-1">
          <div className="ds-scroll flex h-full min-h-0 flex-col overflow-y-auto">
          <NavList
            ariaLabel="Link type"
            value={section}
            onChange={(id) => setSection(id as Section)}
            items={[
              { id: 'children', icon: icon(ArrowForwardOutlined), label: 'Children', count: counts.children },
              { id: 'circular', icon: icon(SyncOutlined), label: 'Circular', count: counts.circular },
              { id: 'prerequisites', icon: icon(RuleOutlined), label: 'Prerequisites', count: counts.prerequisites },
              { id: 'requiredFor', icon: icon(TaskAltOutlined), label: 'Required For', count: counts.requiredFor },
              { id: 'paired', icon: icon(LinkOutlined), label: 'Paired With', count: counts.paired },
              // Last: the reverse view, looked up less often than what this entitlement passes on and requires.
              { id: 'parents', icon: icon(ArrowBackOutlined), label: 'Parents', count: counts.parents },
            ]}
          />
          {/* In the space under the list, so it moves down as categories are added; opens every meaning at once. */}
          <div className="sticky bottom-0 mt-auto shrink-0 bg-surface pt-4">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setLearnOpen(true)}
              className="group flex w-full items-center gap-2 rounded-md bg-[var(--ds-color-status-info-subtle)] px-3 py-2.5 text-left text-text-link transition-colors hover:bg-[color-mix(in_srgb,var(--ds-color-status-info-subtle)_80%,var(--ds-color-status-info-border))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <MenuBookOutlined sx={{ fontSize: 18, display: 'block' }} className="shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-body-sm-medium leading-[18px] group-hover:underline">Learn About Link Types</span>
            </button>
          </div>
          </div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {section === 'parents' || section === 'children' || section === 'circular' ? (
            <EntitlementHierarchy
              key={section}
              entitlement={entitlement}
              view="list"
              side={section}
              onChanged={changed}
              onShowPath={(path) => {
                setGraphPath(path);
                setGraphOpen(true);
              }}
            />
          ) : (
            <EntitlementDependencies
              key={section}
              entitlement={entitlement}
              kind={section === 'prerequisites' ? 'requires' : section === 'requiredFor' ? 'requiredBy' : 'paired'}
              onChanged={changed}
            />
          )}
        </div>
      </div>

      <Modal
        open={learnOpen}
        onClose={() => setLearnOpen(false)}
        icon={<MenuBookOutlined />}
        title="Link Types"
        subtitle="How each kind of link between entitlements passes on or checks access."
        width={600}
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setLearnOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <ul className="divide-y divide-border-subtle">
          {ORDER.map((k) => (
            <li key={k} className="flex gap-3 py-3 first:pt-0 last:pb-0">
              <span className="mt-px shrink-0 text-icon">{icon(ICON[k])}</span>
              <span className="min-w-0">
                <span className="block text-body-sm-strong text-text-primary">{TITLE[k]}</span>
                <span className="mt-0.5 block text-body-sm text-text-secondary">{MEANING[k]}</span>
              </span>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal
        open={graphOpen}
        onClose={() => {
          setGraphOpen(false);
          setGraphPath(undefined);
        }}
        icon={<AccountTreeOutlined />}
        title={<EntityTitle parts={['Linked Entitlements of', { name: entitlement.name }, 'in', { name: entitlement.applicationName }]} />}
        subtitle="A view-only map of how this entitlement connects to its parents, children and dependencies."
        width={1200}
        height="85vh"
      >
        {graphOpen && <EntitlementHierarchy entitlement={entitlement} view="graph" withDependencies focusPath={graphPath} />}
      </Modal>
    </div>
  );
}

/** Nav order: what this entitlement passes on and requires first, the reverse view last. */
const ORDER: Section[] = ['children', 'circular', 'prerequisites', 'requiredFor', 'paired', 'parents'];

const ICON: Record<Section, typeof RuleOutlined> = {
  children: ArrowForwardOutlined,
  circular: SyncOutlined,
  prerequisites: RuleOutlined,
  requiredFor: TaskAltOutlined,
  paired: LinkOutlined,
  parents: ArrowBackOutlined,
};

const TITLE: Record<Section, string> = {
  children: 'Children',
  circular: 'Circular',
  prerequisites: 'Prerequisites',
  requiredFor: 'Required For',
  paired: 'Paired With',
  parents: 'Parents',
};

/** What each kind of link means, for any entitlement. Shown in the Link Types dialog. */
const MEANING: Record<Section, string> = {
  children: 'Entitlements anyone holding the parent also gets, at any depth, and loses when the parent is removed.',
  circular: 'Entitlements that are each a parent and a child of the other, so holding any of them gives all of them.',
  prerequisites: 'Entitlements another one needs first. Assigning that entitlement assigns any that are missing.',
  requiredFor: 'Entitlements that need another one first. Assigning any of them assigns that entitlement too.',
  paired: 'Entitlements assigned and revoked together as a set. Neither grants the other.',
  parents: 'Entitlements that give their children to anyone holding them, without the children being assigned directly.',
}
