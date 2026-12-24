'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import PersonAdd from '@mui/icons-material/PersonAdd';
import WatchLater from '@mui/icons-material/WatchLater';
import IconButton from '@mui/material/IconButton';
import {
  Avatar,
  Button,
  Card,
  Dialog,
  InfoBanner,
  Menu,
  SetupChecklistDock,
  StatusChip,
  Tooltip,
  useToast,
  type SetupChecklistStep,
  type TabItem,
} from '@ds/components';
import { EmergencyAccessGuideButton } from '@/components/product/emergency/EmergencyAccessGuideModal';
import { RowLink, RowValue } from '@/components/product/directory/RowLink';
import {
  DetailNotFound,
  DetailShell,
  DetailShellSkeleton,
  InfoRow,
  InfoRowGroup,
  infoIcon,
} from '@/components/product/directory';
import { TYPES_HREF, typeHref, typesHref } from '@/components/product/onboarding-forms/labels';
import { IdentityTypeDrawer } from '@/components/product/settings/IdentityTypeDrawer';
import { activateBlock, IdentityTypeStatusChip, IdentityTypeStatusDialog } from '@/components/product/settings/IdentityTypeStatus';
import { deleteTypeNote } from '@/components/product/settings/IdentityTypesListPage';
import { SettingsDenied, useAdminSettings } from '@/components/product/settings/SettingsChrome';
import { deleteIdentityType, getIdentityType, needsForm, onboardingFormOf, saveIdentityType, typeForm, type IdentityType } from '@/data/external-onboarding';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { OnboardingFormTab } from './OnboardingFormTab';

/** What a type open for onboarding still needs before it can be activated: an active form. */
function setupSteps(t: IdentityType): SetupChecklistStep[] {
  return [
    {
      id: 'details',
      label: 'Basic Details',
      hint: 'What the type is and how long its people keep access.',
      cta: 'Edit Basic Details',
      tab: 'details',
      required: true,
      done: true,
      seedDone: true,
    },
    {
      id: 'form',
      label: 'Onboarding Form',
      hint: 'Select the form requesters fill in, then activate it. The type becomes active with it.',
      cta: onboardingFormOf(t) ? 'Activate the Form' : 'Select a Form',
      tab: 'form',
      required: true,
      done: Boolean(typeForm(t)),
    },
    {
      id: 'requesters',
      label: 'Requesters',
      hint: 'Who can onboard external users of this type. Administrators always can.',
      cta: 'Add Requesters',
      tab: 'requesters',
      required: false,
      done: t.requesters.length > 0,
    },
  ];
}

/**
 * One identity type: how long its people keep access, who can onboard them, and the form they fill
 * in. An internal type comes from the HR source and is never onboarded by hand, so it has neither
 * the onboarding card nor the form tab.
 *
 * A new external type is a Draft with a setup checklist: its onboarding form has to be active before
 * the type can be, unless nobody will be onboarded as it.
 */
export function IdentityTypePage({ typeId }: { typeId: string }) {
  const allowed = useAdminSettings();
  const router = useRouter();
  const toast = useToast();
  const wantsForm = useSearchParams().get('tab') === 'form';
  const [type, setType] = React.useState<IdentityType | null | undefined>(undefined);
  const [editing, setEditing] = React.useState<'details' | 'access' | 'onboarding' | null>(null);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [statusOpen, setStatusOpen] = React.useState(false);
  const [disableOpen, setDisableOpen] = React.useState(false);
  const [checklistOpen, setChecklistOpen] = React.useState(true);

  const load = React.useCallback(() => setType(getIdentityType(typeId) ?? null), [typeId]);
  React.useEffect(() => load(), [load]);

  useSetBreadcrumbs([
    { label: 'System Settings', href: '/iga/configurations' },
    { label: 'Identity Types', href: typesHref(type?.identityClass) },
    { label: type?.name ?? 'Identity Type' },
  ]);

  if (!allowed) return <SettingsDenied />;
  if (type === undefined) return <DetailShellSkeleton />;
  if (type === null) return <DetailNotFound title="Identity Type Not Found" backHref={TYPES_HREF} backLabel="Back to Identity Types" />;

  const external = type.identityClass === 'external';
  // With onboarding off nobody fills in a form, so it shows only if there is one to go back to.
  const usesForm = external && (type.onboarding || onboardingFormOf(type) !== null);
  const tab = usesForm && wantsForm ? 'form' : 'overview';
  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'form', label: 'Onboarding Form' },
  ];
  const steps = external && type.onboarding && type.status === 'draft' ? setupSteps(type) : null;
  const live = typeForm(type);
  const gates = steps?.filter((s) => s.required) ?? [];
  const block = activateBlock(type);
  const goTo = (v: string) => router.replace(typeHref(type.id, v === 'form' ? 'form' : undefined), { scroll: false });

  /** Opens the same drawer as the header's Basic Details, at the card's own section. */
  const editIcon = (section: 'access' | 'onboarding', label: string) => (
    <Tooltip title="Edit">
      <IconButton size="small" aria-label={label} onClick={() => setEditing(section)}>
        <EditOutlined sx={{ fontSize: 16 }} />
      </IconButton>
    </Tooltip>
  );

  return (
    <>
      <DetailShell
        avatar={<Avatar name={type.name} size="md" kind="entity" />}
        title={type.name}
        chips={
          <>
            <StatusChip intent={external ? 'warning' : 'info'} dot={false} label={external ? 'External' : 'Internal'} />
            <IdentityTypeStatusChip status={type.status} />
          </>
        }
        description={type.description || undefined}
        actions={
          <>
            {type.status === 'active' ? (
              <Button variant="secondary" startIcon={<PauseCircleOutlined />} onClick={() => setStatusOpen(true)}>
                Deactivate
              </Button>
            ) : (
              <Tooltip describeChild title={block ?? ''}>
                <Button
                  // The one primary once nothing blocks it: activating is the next thing to do.
                  variant={block ? 'secondary' : 'primary'}
                  startIcon={<CheckCircleOutlined />}
                  disabled={Boolean(block)}
                  onClick={() => setStatusOpen(true)}
                >
                  Activate
                </Button>
              </Tooltip>
            )}
            <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => setEditing('details')}>
              Basic Details
            </Button>
            <Menu
              ariaLabel={`Actions for ${type.name}`}
              items={[{ label: 'Delete', icon: <DeleteOutline sx={{ fontSize: 18 }} />, danger: true, onClick: () => setDeleteOpen(true) }]}
            />
            {steps && (
              <EmergencyAccessGuideButton
                expanded={checklistOpen}
                progress={{ done: gates.filter((s) => s.done).length, total: gates.length }}
                onClick={() => setChecklistOpen((open) => !open)}
              />
            )}
          </>
        }
        tabs={usesForm ? tabs : undefined}
        tab={tab}
        onTab={goTo}
        docked={Boolean(steps)}
        dock={
          steps && checklistOpen ? (
            <SetupChecklistDock
              steps={steps}
              currentTab={editing === 'onboarding' ? 'requesters' : editing ? 'details' : tab}
              gateVerb="activate"
              onClose={() => setChecklistOpen(false)}
              onGoTo={(s) => (s.id === 'form' ? goTo('form') : setEditing(s.id === 'details' ? 'details' : 'onboarding'))}
            />
          ) : undefined
        }
      >
        {tab === 'form' ? (
          <OnboardingFormTab type={type} onChanged={load} />
        ) : (
          <div className="flex flex-col gap-5 pb-5">
            {type.status === 'draft' && needsForm(type) && (
              <InfoBanner
                tone="warning"
                title="Not Active Yet"
                description="Activate an onboarding form version, or disable external onboarding."
                action={
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setDisableOpen(true)}>
                      Disable Onboarding
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => goTo('form')}>
                      Go to Form
                    </Button>
                  </div>
                }
              />
            )}
            {type.status !== 'draft' && needsForm(type) && (
              <InfoBanner
                tone="warning"
                title="No Active Onboarding Form"
                description="Nobody can onboard external users of this type until its form is active."
                action={
                  <Button size="sm" variant="secondary" onClick={() => goTo('form')}>
                    Go to Form
                  </Button>
                }
              />
            )}
            {/* While it is a draft the checklist says this. */}
            {external && type.status !== 'draft' && type.onboarding && !type.requesters.length && (
              <InfoBanner
                tone="warning"
                title="No Requesters Yet"
                description="Only administrators can onboard external users of this type until you add a requester."
                action={
                  <Button size="sm" variant="secondary" onClick={() => setEditing('onboarding')}>
                    Add Requesters
                  </Button>
                }
              />
            )}
            {/* The open checklist takes a third of the width, so the cards wait for a wider screen to sit side by side. */}
            <div className={`grid items-start gap-5 ${steps && checklistOpen ? '2xl:grid-cols-2' : 'lg:grid-cols-2'}`}>
              <Card title="Access Length" icon={<WatchLater />} padding="none" action={editIcon('access', 'Edit Access Length')}>
                <InfoRowGroup>
                  {type.permanent ? (
                    <InfoRow icon={infoIcon.duration} label="End Date" value="No End Date" />
                  ) : (
                    <>
                      <InfoRow icon={infoIcon.duration} label="Default Length" value={`${type.defaultDays} Days`} />
                      <InfoRow icon={infoIcon.duration} label="Maximum Length" value={`${type.maxDays} Days`} />
                    </>
                  )}
                </InfoRowGroup>
              </Card>
              {external && (
                <Card title="External Onboarding" icon={<PersonAdd />} padding="none" action={editIcon('onboarding', 'Edit External Onboarding')}>
                  <InfoRowGroup>
                    <InfoRow
                      icon={infoIcon.status}
                      label="Status"
                      value={<StatusChip intent={type.onboarding ? 'success' : 'neutral'} label={type.onboarding ? 'Enabled' : 'Disabled'} />}
                    />
                    <InfoRow
                      icon={infoIcon.people}
                      label="Requesters"
                      value={
                        type.requesters.length ? (
                          <span className="flex min-w-0 items-center gap-2">
                            <Avatar name={type.requesters[0].name} size="xs" kind="person" />
                            <span className="truncate" title={type.requesters[0].name}>
                              {type.requesters[0].name}
                            </span>
                            {type.requesters.length > 1 && (
                              <RowLink onClick={() => setEditing('onboarding')} ariaLabel={`Edit all ${type.requesters.length} requesters`}>
                                +{type.requesters.length - 1} more
                              </RowLink>
                            )}
                          </span>
                        ) : (
                          // As an application's Owners row: what is missing, then the way to add it.
                          <RowValue>
                            <span className="truncate text-text-tertiary">No Requesters</span>
                            {type.onboarding && <RowLink onClick={() => setEditing('onboarding')}>Add Requesters</RowLink>}
                          </RowValue>
                        )
                      }
                      valueWrap
                    />
                    {usesForm && (
                      <InfoRow
                        icon={infoIcon.item}
                        label="Onboarding Form"
                        value={
                          <RowValue>
                            {live ? (
                              <span className="truncate">Version {live.version}</span>
                            ) : (
                              <span className="truncate text-text-tertiary">{onboardingFormOf(type) ? 'Draft' : 'No Form'}</span>
                            )}
                            <RowLink onClick={() => goTo('form')}>{live || onboardingFormOf(type) ? 'View Form' : 'Select Form'}</RowLink>
                          </RowValue>
                        }
                        valueWrap
                      />
                    )}
                  </InfoRowGroup>
                </Card>
              )}
            </div>
          </div>
        )}
      </DetailShell>

      <IdentityTypeDrawer open={editing !== null} startAt={editing === 'access' || editing === 'onboarding' ? editing : undefined} typeId={type.id} onClose={() => setEditing(null)} onSaved={load} />

      <IdentityTypeStatusDialog type={statusOpen ? type : null} onClose={() => setStatusOpen(false)} onChanged={load} />

      <Dialog
        open={disableOpen}
        onClose={() => setDisableOpen(false)}
        title="Disable External Onboarding?"
        confirmLabel="Disable and Activate"
        onConfirm={() => {
          // With nobody to onboard there is no form to wait for, so saving makes the type Active.
          saveIdentityType({ ...type, onboarding: false }, type.id);
          toast.success(`“${type.name}” is now active, with external onboarding disabled.`);
          setDisableOpen(false);
          load();
        }}
      >
        {`${type.name} does not need a form without onboarding, so it becomes active. Applications can give people this type, but nobody can onboard external users as it. You can enable onboarding again later.`}
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        tone="danger"
        title={`Delete ${type.name}?`}
        confirmLabel="Delete"
        onConfirm={() => {
          deleteIdentityType(type.id);
          toast.success(`“${type.name}” identity type deleted.`);
          router.push(typesHref(type.identityClass));
        }}
      >
        {deleteTypeNote(type)}
      </Dialog>
    </>
  );
}
