'use client';

/**
 * An entitlement's Linked Entitlements tab: the other entitlements of its application it is linked to.
 *
 * - A short card on top opens the Entitlement Graph in a modal: every linked entitlement in one
 *   picture, for when the shape matters more than the rows.
 * - Under it, the same 240px NavList rail as Assigned Owners, one section per kind of link, so
 *   each list needs no column saying what its rows are and has one Add button:
 *   - **Parents**: holders of these inherit this entitlement. **Children**: holders of this
 *     entitlement inherit these. Both at any depth; Path names the steps of an indirect one.
 *   - **Prerequisites**: must be assigned before this entitlement. **Required For**: the
 *     reverse. **Paired With**: assigned and revoked together. These grant nothing; they are checks.
 */
import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import OpenInFullOutlined from '@mui/icons-material/OpenInFullOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import { Button, Card, EntityTitle, IconTile, Modal, NavList, Tooltip } from '@ds/components';
import type { EntitlementRow } from '@/data/directory';
import { linkCounts } from '@/data/entitlement-links';
import { EntitlementHierarchy } from './EntitlementHierarchy';
import { EntitlementDependencies } from './EntitlementDependencies';

type Section = 'parents' | 'children' | 'circular' | 'prerequisites' | 'requiredFor' | 'paired';

export function EntitlementRelationships({ entitlement, onChanged }: { entitlement: EntitlementRow; onChanged?: () => void }) {
  const [section, setSection] = React.useState<Section>('children');
  const [graphOpen, setGraphOpen] = React.useState(false);
  const [version, setVersion] = React.useState(0);
  // A change made in the graph remounts the open list, so it reads the links again.
  const [listKey, setListKey] = React.useState(0);
  const changed = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };
  const changedInGraph = () => {
    changed();
    setListKey((k) => k + 1);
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
            <div className="text-body-sm-strong text-text-primary">Entitlement Graph</div>
            <div className="text-body-sm text-text-secondary">Every entitlement linked to {entitlement.name}, as a graph.</div>
          </div>
          <Button variant="secondary" startIcon={<OpenInFullOutlined />} onClick={() => setGraphOpen(true)}>
            Open Graph
          </Button>
        </div>
      </Card>

      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5">
        {/* 4px (2xs) clears the selected outline, as on Assigned Owners. */}
        <Card padding="2xs" className="h-full min-h-0 w-[240px]">
          <NavList
            ariaLabel="Link type"
            value={section}
            onChange={(id) => setSection(id as Section)}
            items={[
              { id: 'parents', icon: icon(ArrowBackOutlined), label: withHelp('Parents', HELP.parents), count: counts.parents },
              { id: 'children', icon: icon(ArrowForwardOutlined), label: withHelp('Children', HELP.children), count: counts.children },
              { id: 'circular', icon: icon(SyncOutlined), label: withHelp('Circular', HELP.circular), count: counts.circular },
              { id: 'prerequisites', icon: icon(RuleOutlined), label: withHelp('Prerequisites', HELP.prerequisites), count: counts.prerequisites },
              { id: 'requiredFor', icon: icon(TaskAltOutlined), label: withHelp('Required For', HELP.requiredFor), count: counts.requiredFor },
              { id: 'paired', icon: icon(LinkOutlined), label: withHelp('Paired With', HELP.paired), count: counts.paired },
            ]}
          />
        </Card>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {section === 'parents' || section === 'children' || section === 'circular' ? (
            <EntitlementHierarchy key={`${section}-${listKey}`} entitlement={entitlement} view="list" side={section} onChanged={changed} />
          ) : (
            <EntitlementDependencies
              key={`${section}-${listKey}`}
              entitlement={entitlement}
              kind={section === 'prerequisites' ? 'requires' : section === 'requiredFor' ? 'requiredBy' : 'paired'}
              onChanged={changed}
            />
          )}
        </div>
      </div>

      <Modal
        open={graphOpen}
        onClose={() => setGraphOpen(false)}
        icon={<AccountTreeOutlined />}
        title={<EntityTitle parts={['Entitlement Graph of', { name: entitlement.name }, 'in', { name: entitlement.applicationName }]} />}
        subtitle="Every entitlement linked to this one, with its parents, children and dependencies."
        width={1200}
        height="85vh"
      >
        {graphOpen && <EntitlementHierarchy entitlement={entitlement} view="graph" withDependencies onChanged={changedInGraph} />}
      </Modal>
    </div>
  );
}

/** What each kind of link means, read from this entitlement. */
const HELP: Record<Section, string> = {
  parents:
    'Entitlements above this one in the hierarchy. Anyone assigned a parent inherits this entitlement automatically, without it being assigned to them directly. For example, assigning Org Owner also gives System Administrator.',
  children:
    'Entitlements below this one in the hierarchy. Anyone assigned this entitlement inherits every child automatically, at any depth, and loses them when it is removed. For example, System Administrator gives Modify All Data, which gives View All Data.',
  circular:
    'Entitlements that are each a parent of this one and its child, directly or through others, so holding any of them gives all of them. Usually a mistake from nested groups; Break Loop removes one link so access flows one way again. For example, System Administrator and CPQ Admin.',
  prerequisites:
    'Entitlements that must be assigned before this one. Assigning this entitlement to an app account assigns any missing prerequisite with it, and adding a prerequisite later assigns it to every app account that already holds this one. For example, System Administrator requires MFA Enforced Login.',
  requiredFor:
    'Entitlements that need this one assigned first. Assigning any of them to an app account assigns this one with it. For example, Login As Any User requires System Administrator.',
  paired:
    'Entitlements that belong together with this one: they are assigned and revoked as a set. Neither grants the other; holding one without its pair raises a finding. For example, System Administrator is paired with View Setup Audit Trail.',
};

/** A row label with an info icon beside it that explains the link kind on hover. */
function withHelp(label: string, help: string) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5">
      <span className="truncate">{label}</span>
      <Tooltip title={help} placement="right">
        <span aria-label={help} className="inline-flex shrink-0 text-icon-subtle hover:text-icon">
          <InfoOutlined sx={{ fontSize: 15 }} aria-hidden />
        </span>
      </Tooltip>
    </span>
  );
}
