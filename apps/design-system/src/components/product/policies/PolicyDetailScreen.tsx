'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import { Avatar, Button, Dialog, InfoBanner, Menu, SetupChecklistDock, StatusChip, useToast, type SetupChecklistStep } from '@ds/components';
import { EmergencyAccessGuideButton } from '@/components/product/emergency/EmergencyAccessGuideModal';
import { DetailNotFound, DetailShell, DetailShellSkeleton } from '@/components/product/directory/DetailShell';
import { canDeletePolicy, type AppPolicy } from '@/data/policy-store';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { PolicyApplicationsTab } from './PolicyApplicationsTab';
import { PolicyDetailsDrawer } from './PolicyDetailsDrawer';
import { POLICY_STATUS, type PolicyKind } from './policyKind';

/** One application policy: its own settings, the applications that follow it, and its lifecycle. */
export function PolicyDetailScreen<T extends AppPolicy>({ kind, id }: { kind: PolicyKind<T>; id: string }) {
  const router = useRouter();
  const toast = useToast();
  // undefined while the store loads, null when there is no such policy.
  const [policy, setPolicy] = React.useState<T | null | undefined>(undefined);
  const [tab, setTab] = React.useState('settings');
  const [editOpen, setEditOpen] = React.useState(false);
  const [deactivateOpen, setDeactivateOpen] = React.useState(false);
  const [activateOpen, setActivateOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [checklistOpen, setChecklistOpen] = React.useState(false);

  React.useEffect(() => {
    const p = kind.store.get(id);
    setPolicy(p);
    // A policy still being set up opens with its checklist, as an application in onboarding does.
    if (p && !p.isDefault && p.status !== 'active' && kind.settings.missing) setChecklistOpen(true);
  }, [kind, id]);
  useSetBreadcrumbs(policy ? [{ label: kind.namePlural, href: kind.href }, { label: policy.name }] : null);

  if (policy === undefined) return <DetailShellSkeleton />;
  if (policy === null) {
    return (
      <DetailNotFound title={`${kind.name} Not Found`} backHref={kind.href} backLabel={`Back to ${kind.namePlural}`} />
    );
  }

  const ExtraTab = kind.tabs?.find((t) => t.value === tab)?.Tab;
  const apps = kind.coveredIds(policy).length;
  // What an inactive policy still needs before it can do anything.
  const settingsMissing = kind.settings.missing?.(policy);
  // A kind set up in steps (settings that can be left empty) can go live before it covers any
  // application: adding them is the next step, not a gate.
  const appsOptional = Boolean(kind.settings.missing);
  const missing = appsOptional
    ? settingsMissing
    : settingsMissing && apps === 0
      ? `${settingsMissing} and add an application`
      : (settingsMissing ?? (apps === 0 ? 'Add an application' : undefined));

  const setStatus = (status: 'active' | 'inactive') => {
    const next = kind.store.setStatus(policy.id, status);
    if (next) setPolicy(next);
    setDeactivateOpen(false);
    setActivateOpen(false);
    toast.success(`“${policy.name}” ${status === 'active' ? 'activated' : 'deactivated'}.`);
  };

  // A kind whose settings can be left empty sets up in steps: configure, then add applications.
  const steps: SetupChecklistStep[] | null =
    !policy.isDefault && policy.status !== 'active' && kind.settings.missing
      ? [
          {
            id: 'settings',
            label: kind.settings.label,
            hint: 'Assign who verifies out-of-band changes or completes a fulfillment task. Anything left empty keeps following the Default Policy.',
            cta: 'Assign Changes and Tasks',
            tab: 'settings',
            required: true,
            done: !settingsMissing,
          },
          {
            id: 'applications',
            label: 'Add Applications',
            hint: 'Choose the applications this policy covers. You can activate it first and add them after.',
            cta: 'Add Applications',
            tab: 'applications',
            required: false,
            done: apps > 0,
          },
        ]
      : null;
  const stepsDone = steps?.filter((st) => st.done).length ?? 0;

  const editButton = (
    <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => setEditOpen(true)}>
      Basic Details
    </Button>
  );
  const actions = policy.isDefault ? (
    editButton
  ) : (
    <>
      {policy.status === 'active' ? (
        <Button variant="secondary" startIcon={<PauseCircleOutlined />} onClick={() => setDeactivateOpen(true)}>
          Deactivate
        </Button>
      ) : (
        <Button
          // The one primary once nothing blocks it: activating is the next thing to do.
          variant={missing ? 'secondary' : 'primary'}
          startIcon={<CheckCircleOutlined />}
          onClick={() => setActivateOpen(true)}
          disabled={Boolean(missing)}
          title={missing ? `${missing} first` : undefined}
        >
          Activate
        </Button>
      )}
      {editButton}
      <Menu
        items={[
          {
            label: 'Delete',
            icon: <DeleteOutline sx={{ fontSize: 18 }} />,
            danger: true,
            disabled: !canDeletePolicy(policy),
            onClick: () => setDeleteOpen(true),
          },
        ]}
      />
      {steps ? (
        <EmergencyAccessGuideButton
          expanded={checklistOpen}
          progress={{ done: stepsDone, total: steps.length }}
          onClick={() => setChecklistOpen((open) => !open)}
        />
      ) : null}
    </>
  );

  return (
    <>
      <DetailShell
        avatar={<Avatar name={policy.name} size="md" kind="entity" />}
        title={policy.name}
        chips={<StatusChip intent={POLICY_STATUS[policy.status].intent} label={POLICY_STATUS[policy.status].label} />}
        description={policy.description || 'No description.'}
        actions={actions}
        notice={
          policy.status === 'active' || steps ? null : (
            <InfoBanner
              title="Not in Effect"
              description={
                missing
                  ? `${missing}, then activate this policy.`
                  : `Its applications ${kind.fallback.plural} until you activate it.`
              }
            />
          )
        }
        tabs={[
          { value: 'settings', label: kind.settings.label, count: kind.settings.count?.(policy) },
          ...(kind.tabs ?? []).map((t) => ({ value: t.value, label: t.label, count: t.count(policy) })),
          { value: 'applications', label: 'Applications', count: apps },
        ]}
        tab={tab}
        onTab={setTab}
        docked={Boolean(steps)}
        dock={
          steps && checklistOpen ? (
            <SetupChecklistDock
              steps={steps}
              currentTab={tab}
              gateVerb="activate"
              onClose={() => setChecklistOpen(false)}
              onGoTo={(step) => setTab(step.tab)}
            />
          ) : undefined
        }
      >
        {tab === 'settings' ? (
          <kind.settings.Tab policy={policy} onChange={setPolicy} />
        ) : ExtraTab ? (
          <ExtraTab policy={policy} onChange={setPolicy} />
        ) : (
          <PolicyApplicationsTab kind={kind} policy={policy} onChange={setPolicy} />
        )}
      </DetailShell>

      <PolicyDetailsDrawer
        kind={kind}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        policy={policy}
        onSaved={(saved) => {
          setPolicy(saved);
          setEditOpen(false);
        }}
      />

      <Dialog
        open={activateOpen}
        onClose={() => setActivateOpen(false)}
        title={`Activate ${policy.name}?`}
        confirmLabel="Activate"
        onConfirm={() => setStatus('active')}
      >
        {apps > 0
          ? `Its ${apps === 1 ? 'application follows' : `${apps} applications follow`} this policy from now on.`
          : 'It covers no applications yet. Applications you add follow it from then on.'}
      </Dialog>

      <Dialog
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        title={`Deactivate ${policy.name}?`}
        confirmLabel="Deactivate"
        onConfirm={() => setStatus('inactive')}
      >
        Its applications {kind.fallback.plural} until you activate it again.
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        tone="danger"
        title={`Delete ${policy.name}?`}
        confirmLabel="Delete"
        onConfirm={() => {
          kind.store.remove(policy.id);
          toast.success(`“${policy.name}” deleted.`);
          router.push(kind.href);
        }}
      >
        {policy.status === 'active' ? 'It is active, so it is deactivated first and then deleted. ' : ''}
        Its applications {kind.fallback.plural}. This cannot be undone.
      </Dialog>
    </>
  );
}
