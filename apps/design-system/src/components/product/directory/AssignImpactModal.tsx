'use client';

/**
 * Before entitlements are assigned to an app account, what they bring with them through their
 * links — said once, so nothing arrives unannounced. Fixed, not a choice: the links decide it.
 *
 * - **Circular Link**: a pick in circular nesting gives every entitlement in its circle, drawn as
 *   the members with a two-way arrow between them so the loop reads at a glance.
 * - **Inherited**: what the account will inherit through the picks (parent → child).
 * - **Prerequisites**: what a pick requires that the account does not hold; assigned with it.
 * - **Paired With**: the other side of a pair; assigned with it.
 *
 * One line up top says it in numbers; each group is collapsed until opened. Shown only when one of
 * these applies; otherwise the assignment goes straight through.
 */
import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import SubdirectoryArrowRightOutlined from '@mui/icons-material/SubdirectoryArrowRightOutlined';
import SyncAltOutlined from '@mui/icons-material/SyncAltOutlined';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import { Accordion, Avatar, Button, Modal } from '@ds/components';
import type { EntitlementRow } from '@/data/directory';
import type { AssignmentImpact } from '@/data/entitlement-links';
import { riskTier, RISK_TIER_LABEL } from '@/lib/risk';
import { RiskScoreChip } from './RiskScoreChip';

export function AssignImpactModal({
  open,
  accountName,
  picked,
  impact,
  onBack,
  onConfirm,
}: {
  open: boolean;
  accountName: string;
  picked: EntitlementRow[];
  impact: AssignmentImpact | null;
  /** Back to the picker, with the picks kept. */
  onBack: () => void;
  /** Assign the picks, with their prerequisites and pairs. */
  onConfirm: (extraIds: string[]) => void;
}) {
  if (!impact) return null;

  // A circle's members are named in its own section, not again as inherited.
  const inCircle = new Set(impact.circular.flatMap((c) => c.with.map((w) => w.id)));
  const inherited = impact.inherited.filter((x) => !inCircle.has(x.entitlement.id));
  const extra = [...impact.prerequisites, ...impact.paired].map((x) => x.entitlement.id);
  const pickNames = picked.length === 1 ? picked[0].name : `${picked.length} entitlements`;
  const total = inCircle.size + inherited.length + extra.length;
  const parts = [
    inCircle.size && `${inCircle.size} through a circular link`,
    inherited.length && `${inherited.length} inherited`,
    impact.prerequisites.length &&
      `${impact.prerequisites.length} ${impact.prerequisites.length === 1 ? 'prerequisite' : 'prerequisites'}`,
    impact.paired.length && `${impact.paired.length} paired`,
  ].filter(Boolean) as string[];

  return (
    <Modal
      open={open}
      onClose={onBack}
      icon={<AccountTreeOutlined />}
      title="Review Linked Entitlements"
      subtitle={`What assigning ${pickNames} to ${accountName} brings with it.`}
      width={640}
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            Back
          </Button>
          <Button onClick={() => onConfirm(extra)}>{`Assign Entitlements (${picked.length + extra.length})`}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-body-sm text-text-secondary">
          {accountName} also gets{' '}
          <span className="text-body-sm-strong text-text-primary">
            {total} {total === 1 ? 'entitlement' : 'entitlements'}
          </span>
          : {parts.join(', ')}.
        </p>

        {impact.circular.length > 0 && (
          <Accordion
            title="Circular Link"
            count={inCircle.size}
            icon={<SyncOutlined />}
            description="Each is a parent of the other, so holding one gives all of them."
            padding="none"
          >
            <ul className="divide-y divide-border-subtle">
              {impact.circular.map((c) => (
                <li key={c.entitlement.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                  <Pill entitlement={c.entitlement} />
                  {c.with.map((w) => (
                    <React.Fragment key={w.id}>
                      <SyncAltOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" aria-label="each a parent of the other" />
                      <Pill entitlement={w} />
                    </React.Fragment>
                  ))}
                </li>
              ))}
            </ul>
          </Accordion>
        )}

        {inherited.length > 0 && (
          <Accordion
            title="Inherited"
            count={inherited.length}
            icon={<SubdirectoryArrowRightOutlined />}
            description="Children of what is being assigned, at any depth."
            summary={riskSummary(inherited.map((x) => x.entitlement))}
            padding="none"
          >
            <List>
              {inherited.map((x) => (
                <Item
                  key={x.entitlement.id}
                  entitlement={x.entitlement}
                  how={
                    x.via.length === 0 ? (
                      <>
                        Child of <span className="text-text-primary">{x.from.name}</span>
                      </>
                    ) : (
                      <span className="flex min-w-0 flex-wrap items-center gap-0.5">
                        Via <span className="text-text-primary">{x.from.name}</span>
                        {x.via.map((v) => (
                          <React.Fragment key={v.id}>
                            <ChevronRight sx={{ fontSize: 14 }} className="text-icon-subtle" aria-hidden />
                            <span className="text-text-primary">{v.name}</span>
                          </React.Fragment>
                        ))}
                      </span>
                    )
                  }
                />
              ))}
            </List>
          </Accordion>
        )}

        {impact.prerequisites.length > 0 && (
          <Accordion
            title="Prerequisites"
            count={impact.prerequisites.length}
            icon={<RuleOutlined />}
            description="Required by what is being assigned, so assigned with it."
            padding="none"
          >
            <List>
              {impact.prerequisites.map((x) => (
                <Item
                  key={x.entitlement.id}
                  entitlement={x.entitlement}
                  how={
                    <>
                      Required by <span className="text-text-primary">{x.requiredBy.name}</span>
                    </>
                  }
                />
              ))}
            </List>
          </Accordion>
        )}

        {impact.paired.length > 0 && (
          <Accordion
            title="Paired With"
            count={impact.paired.length}
            icon={<LinkOutlined />}
            description="Assigned and revoked together with what is being assigned."
            padding="none"
          >
            <List>
              {impact.paired.map((x) => (
                <Item
                  key={x.entitlement.id}
                  entitlement={x.entitlement}
                  how={
                    <>
                      Paired with <span className="text-text-primary">{x.pairedWith.name}</span>
                    </>
                  }
                />
              ))}
            </List>
          </Accordion>
        )}
      </div>
    </Modal>
  );
}

/** "2 Critical · 1 High": the riskiest tiers only, so the header says why to open it. */
function riskSummary(ents: EntitlementRow[]): string | undefined {
  const counts = new Map<string, number>();
  for (const e of ents) {
    const t = riskTier(e.risk);
    if (t === 'critical' || t === 'high') counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const out = (['critical', 'high'] as const)
    .filter((t) => counts.get(t))
    .map((t) => `${counts.get(t)} ${RISK_TIER_LABEL[t]}`);
  return out.length ? out.join(' · ') : undefined;
}

/** A circle member: compact, so the members and the arrows between them read as one loop. */
function Pill({ entitlement: e }: { entitlement: EntitlementRow }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 rounded-lg border border-border-subtle bg-surface py-1 pl-1 pr-1.5">
      <Avatar name={e.name} size="xs" kind="entity" />
      <span className="truncate text-body-sm-medium text-text-primary" title={e.name}>
        {e.name}
      </span>
      <RiskScoreChip score={e.risk} />
    </span>
  );
}

function List({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-border-subtle">{children}</ul>;
}

function Item({ entitlement: e, how }: { entitlement: EntitlementRow; how: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 px-4 py-2.5">
      <Avatar name={e.name} size="sm" kind="entity" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-sm-medium text-text-primary" title={e.name}>
          {e.name}
        </span>
        <span className="block text-caption text-text-secondary">{how}</span>
      </span>
      <RiskScoreChip score={e.risk} />
    </li>
  );
}
