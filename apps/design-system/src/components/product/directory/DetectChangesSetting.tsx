'use client';

import * as React from 'react';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import {
  Button,
  ChipPicker,
  DataTable,
  Dialog,
  Drawer,
  IdentityCell,
  InfoBanner,
  MultiSelect,
  SettingsNested,
  SettingsNestedRow,
  SettingsRow,
  Switch,
  useToast,
  type Column,
} from '@ds/components';
import {
  OOB_CHANGE_TYPES,
  getOobDetectionScope,
  mappedWatchableAttributes,
  oobDetectionIsOn,
  saveOobDetectionRules,
  setOobDetectionOn,
  watchableAttributes,
  type OobChangeType,
  type OobDetectionRules,
} from '@/data/out-of-band';

type Row = (typeof OOB_CHANGE_TYPES)[number];

/**
 * Detect Changes, a card above the inbound connections in Manage Connections (PDR-0022): their fetches
 * are what find the changes. The switch turns detection off, after a confirmation. While it is on, a sub
 * card holds the field: All Changes, or the kinds chosen. Its pencil opens the drawer.
 */
export function DetectChangesSetting({
  applicationId,
  applicationName,
}: {
  applicationId: string;
  applicationName: string;
}) {
  const toast = useToast();
  const [, reread] = React.useReducer((n: number) => n + 1, 0);
  const [open, setOpen] = React.useState(false);
  const [turningOff, setTurningOff] = React.useState(false);
  const on = oobDetectionIsOn(applicationId);
  const { scope, rules } = getOobDetectionScope(applicationId);
  const detected = OOB_CHANGE_TYPES.filter((t) => rules.detect[t.id]);
  const items =
    scope === 'all' ? [{ id: 'all', name: 'All Changes' }] : detected.map((t) => ({ id: t.id, name: t.changeLabel }));
  const watched = rules.detect['attribute-changed'] && rules.watch === 'selected' ? rules.watchedAttributes.length : 0;

  return (
    <>
      <SettingsRow
        // Blue: it governs the fetches below it, and is not one more connection.
        surface="info"
        title="Detect Inbound (Out-of-Band) Changes"
        description={
          on
            ? 'Flags changes made directly in the application for verification.'
            : 'Out-of-band changes are accepted automatically, and nobody verifies them.'
        }
        nested={
          on ? (
            <SettingsNested>
              <SettingsNestedRow
                title="Changes to Detect"
                // The field names kinds of change, so a narrower attribute choice is said here.
                description={`The kinds of change a reconciliation flags.${
                  watched ? ` Only ${watched} account ${watched === 1 ? 'attribute is' : 'attributes are'} detected.` : ''
                }`}
              >
                <ChipPicker
                  items={items}
                  max={1}
                  addLabel="Select Changes"
                  editLabel={`Changes detected: ${items.map((i) => i.name).join(', ')}. Edit.`}
                  onClick={() => setOpen(true)}
                />
              </SettingsNestedRow>
            </SettingsNested>
          ) : undefined
        }
      >
        <Switch
          checked={on}
          onChange={(_, next) => {
            if (!next) return setTurningOff(true);
            setOobDetectionOn(applicationId, true);
            reread();
            toast.success('Out-of-band changes are detected again.');
          }}
          inputProps={{ 'aria-label': 'Detect inbound (out-of-band) changes' }}
        />
      </SettingsRow>

      <Dialog
        open={turningOff}
        onClose={() => setTurningOff(false)}
        title="Turn Off Detection?"
        tone="danger"
        confirmLabel="Turn Off"
        onConfirm={() => {
          setOobDetectionOn(applicationId, false);
          setTurningOff(false);
          reread();
          toast.success('Out-of-band detection turned off.');
        }}
      >
        New changes made directly in {applicationName} will be accepted automatically, and nobody will verify
        them. Changes already waiting still need a decision.
      </Dialog>

      <DetectChangesDrawer
        open={open}
        applicationId={applicationId}
        applicationName={applicationName}
        rules={rules}
        onClose={() => setOpen(false)}
        onSave={(next) => {
          saveOobDetectionRules(applicationId, next);
          setOpen(false);
          reread();
          toast.success('Changes to detect saved.');
        }}
      />
    </>
  );
}

function DetectChangesDrawer({
  open,
  applicationId,
  applicationName,
  rules,
  onClose,
  onSave,
}: {
  open: boolean;
  applicationId: string;
  applicationName: string;
  rules: OobDetectionRules;
  onClose: () => void;
  onSave: (rules: OobDetectionRules) => void;
}) {
  const [draft, setDraft] = React.useState(rules);
  const [selected, setSelected] = React.useState<string[]>([]);
  // Each opening starts from what is saved; `rules` is a new object on every render.
  React.useEffect(() => {
    if (!open) return;
    setDraft(getOobDetectionScope(applicationId).rules);
    setSelected([]);
  }, [open, applicationId]);

  // Only a mapped attribute can be compared. Before anything is mapped, offer the full list.
  const attributes = React.useMemo(() => {
    if (!open) return [];
    const mapped = mappedWatchableAttributes(applicationId);
    return mapped.length ? mapped : watchableAttributes();
  }, [open, applicationId]);
  const grouped = attributes.some((a) => a.group === 'custom');

  const setDetect = (types: OobChangeType[], on: boolean) =>
    setDraft((d) => ({ ...d, detect: { ...d.detect, ...Object.fromEntries(types.map((t) => [t, on])) } }));
  const selectedTypes = OOB_CHANGE_TYPES.map((t) => t.id).filter((id) => selected.includes(id));
  const bulk = (on: boolean) => {
    setDetect(selectedTypes, on);
    setSelected([]);
  };
  const save = () => {
    // Every attribute ticked is the same as All Attributes, and stays so when more are mapped later.
    const every = attributes.every((a) => draft.watchedAttributes.includes(a.id));
    onSave(every ? { ...draft, watch: 'all', watchedAttributes: [] } : draft);
  };
  const none = !OOB_CHANGE_TYPES.some((t) => draft.detect[t.id]);

  const columns: Column<Row>[] = [
    {
      id: 'change',
      header: 'Change',
      wrap: true,
      render: (t) => <IdentityCell name={t.changeLabel} email={t.description} kind="entity" />,
    },
    {
      id: 'detect',
      header: 'Detect',
      width: 96,
      render: (t) => (
        <Switch
          checked={draft.detect[t.id]}
          onChange={(_, on) => setDetect([t.id], on)}
          inputProps={{ 'aria-label': `Detect ${t.changeLabel}` }}
        />
      ),
    },
    {
      id: 'attributes',
      header: 'Attributes',
      width: 240,
      render: (t) =>
        t.id === 'attribute-changed' && draft.detect[t.id] ? (
          <MultiSelect
            ariaLabel="Account attributes to detect"
            options={[...attributes]
              .sort((a, b) => Number(a.group === 'custom') - Number(b.group === 'custom'))
              .map((a) => ({
                value: a.id,
                label: a.label,
                group: grouped ? (a.group === 'custom' ? 'Custom Attributes' : 'Predefined Attributes') : undefined,
              }))}
            // Nothing picked means every attribute, so the field can never leave this row detecting nothing.
            value={draft.watch === 'selected' ? draft.watchedAttributes : []}
            onChange={(ids) =>
              setDraft((d) => ({ ...d, watch: ids.length ? 'selected' : 'all', watchedAttributes: ids }))
            }
            emptyLabel="All Attributes"
            maxChips={1}
            searchable
            searchPlaceholder="Search attributes"
            menuAlign="right"
          />
        ) : (
          <span className="text-text-tertiary">—</span>
        ),
    },
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={920}
      icon={<DifferenceOutlined />}
      title="Select Changes to Detect"
      subtitle={`Choose which out-of-band changes in ${applicationName} a reconciliation flags for verification.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={none}>
            Save
          </Button>
        </>
      }
    >
      <InfoBanner
        title={none ? 'Select at Least One Change' : 'When Detection Is Off'}
        description={
          none
            ? 'A reconciliation needs at least one kind of change to detect.'
            : 'The change is accepted automatically, and nobody verifies it.'
        }
      />
      <DataTable<Row>
        layout="fixed"
        columns={columns}
        rows={OOB_CHANGE_TYPES}
        selectable
        selectedIds={selected}
        onSelectionChange={setSelected}
        selectionToolbar={
          <>
            {/* Off when every selected row is already that way, so a click always does something. */}
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<VisibilityOutlined sx={{ fontSize: 18 }} />}
              disabled={selectedTypes.every((t) => draft.detect[t])}
              onClick={() => bulk(true)}
            >
              Detect
            </Button>
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<VisibilityOffOutlined sx={{ fontSize: 18 }} />}
              disabled={selectedTypes.every((t) => !draft.detect[t])}
              onClick={() => bulk(false)}
            >
              Do Not Detect
            </Button>
          </>
        }
      />
    </Drawer>
  );
}
