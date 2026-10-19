'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import {
  Button,
  Card,
  Drawer,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Input,
  RadioCardGroup,
  Select,
  SettingsRow,
  SettingsStack,
  Switch,
  Tooltip,
  useToast,
} from '@ds/components';
import { listApplications } from '@/data/directory';
import { objectTypeStats } from '@/data/reconciliation';
import { getCorrelationRun, previewCorrelation, type CorrelationPreview } from '@/data/correlation-runs';
import {
  CORRELATION_MODE_OPTIONS,
  CORRELATION_STRATEGY_OPTIONS,
  correlationStrategyLabel,
  addCorrelationStrategy,
  assignCorrelationRule,
  createCorrelationConfig,
  emptyCorrelationDraft,
  getCorrelationConfig,
  listCorrelationConfigs,
  nextCorrelationRuleName,
  updateCorrelationConfig,
  type CorrelationConfigDraft,
  type CorrelationMatchingMode,
  type CorrelationStrategyKind,
} from '@/data/identity-correlation';

export function IdentityCorrelationDrawer({
  open,
  configId,
  presetApplicationId,
  offerExisting = false,
  onClose,
  onSaved,
}: {
  open: boolean;
  configId: string | null;
  /** The application the drawer was opened from — a new rule is created for it, and
   *  an existing one is attached to it. */
  presetApplicationId?: string;
  /**
   * When adding, offer to use a rule that already exists. Choosing one is a selection,
   * not a copy: the application points at that rule, and the form is not shown — there
   * is nothing to fill in.
   */
  offerExisting?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const editing = configId !== null;
  const [draft, setDraft] = React.useState<CorrelationConfigDraft>(emptyCorrelationDraft);
  const [submitted, setSubmitted] = React.useState(false);
  const [missing, setMissing] = React.useState(false);
  const [source, setSource] = React.useState<'new' | 'existing'>('new');
  const [pickId, setPickId] = React.useState('');
  const [existingRules, setExistingRules] = React.useState<{ value: string; label: string }[]>([]);
  /** Applications other than this one already on the rule being edited. */
  const [sharedWith, setSharedWith] = React.useState<string[]>([]);
  const [preview, setPreview] = React.useState<{ result: CorrelationPreview; of: string } | null>(null);
  const [previewing, setPreviewing] = React.useState(false);
  const previewTimer = React.useRef<number>();
  React.useEffect(() => () => window.clearTimeout(previewTimer.current), []);

  React.useEffect(() => {
    if (!open) return;
    setSubmitted(false);
    setMissing(false);
    setSource('new');
    setPickId('');
    setPreview(null);
    const appList = listApplications();
    const appName = (id: string) => appList.find((a) => a.id === id)?.name ?? id;
    const usedBy = (ids: string[]) =>
      ids.length === 0
        ? 'not used yet'
        : `used by ${appName(ids[0])}${ids.length > 1 ? ` +${ids.length - 1}` : ''}`;
    setExistingRules(
      listCorrelationConfigs()
        .filter((c) => !presetApplicationId || !c.applicationIds.includes(presetApplicationId))
        .map((c) => ({ value: c.id, label: `${c.name} — ${usedBy(c.applicationIds)}` })),
    );
    if (!configId) {
      // Prefilled so a rule is never nameless; the reader can keep it or rename it.
      setDraft({
        ...emptyCorrelationDraft(),
        name: nextCorrelationRuleName(),
        applicationIds: presetApplicationId ? [presetApplicationId] : [],
      });
      setSharedWith([]);
      return;
    }
    const existing = getCorrelationConfig(configId);
    if (!existing) {
      setMissing(true);
      return;
    }
    setDraft({
      name: existing.name,
      applicationIds: existing.applicationIds,
      matchingMode: existing.matchingMode,
      confidenceThreshold: existing.confidenceThreshold,
      strategies: existing.strategies,
      autoLink: existing.autoLink,
      manualOverride: existing.manualOverride,
      autoCreate: existing.autoCreate,
    });
    setSharedWith(existing.applicationIds.filter((id) => id !== presetApplicationId).map(appName));
  }, [open, configId, presetApplicationId]);

  const showSource = offerExisting && !editing && Boolean(presetApplicationId) && existingRules.length > 0;
  const choosingExisting = showSource && source === 'existing';
  const enabledMatchers = draft.strategies.filter((s) => s.enabled).length;
  const confidenceOk = draft.confidenceThreshold >= 1 && draft.confidenceThreshold <= 100;
  const nameOk = draft.name.trim().length > 0;
  const canSave = choosingExisting ? Boolean(pickId) : nameOk && enabledMatchers > 0 && confidenceOk;

  const modeHelp =
    CORRELATION_MODE_OPTIONS.find((o) => o.value === draft.matchingMode)?.description ?? '';
  const canAddMatcher = draft.strategies.length < CORRELATION_STRATEGY_OPTIONS.length;

  const save = () => {
    setSubmitted(true);
    if (!canSave) return;
    if (choosingExisting && presetApplicationId) {
      const rule = assignCorrelationRule(pickId, presetApplicationId);
      toast.success(`This application now uses “${rule?.name ?? 'the rule'}”.`);
    } else if (editing && configId) {
      updateCorrelationConfig(configId, { ...draft, name: draft.name.trim() });
      toast.success('Correlation rule saved.');
    } else {
      createCorrelationConfig({ ...draft, name: draft.name.trim() });
      toast.success('Correlation rule created.');
    }
    onSaved();
    onClose();
  };

  // The parts of the rule a preview depends on. A preview of a rule that has since changed
  // is a preview of a different rule, so it is marked stale rather than shown as current.
  const previewKey = JSON.stringify([draft.confidenceThreshold, draft.autoLink, draft.matchingMode, draft.strategies]);
  const accountTotal = React.useMemo(() => {
    if (!open || !presetApplicationId) return 0;
    const accounts = objectTypeStats(presetApplicationId).find((s) => s.type.id === 'accounts')?.total ?? 0;
    return accounts || getCorrelationRun(presetApplicationId)?.run.total || 0;
  }, [open, presetApplicationId]);
  const runPreview = () => {
    if (previewing || enabledMatchers === 0) return;
    setPreviewing(true);
    const key = previewKey;
    const rule = draft;
    previewTimer.current = window.setTimeout(() => {
      setPreview({ result: previewCorrelation(accountTotal, rule), of: key });
      setPreviewing(false);
    }, 900);
  };
  const pct = (n: number, total: number) => (total === 0 ? '' : ` · ${Math.round((n / total) * 100)}%`);

  const usedKinds = (exceptId: string) =>
    new Set(draft.strategies.filter((s) => s.id !== exceptId).map((s) => s.kind));

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={560}
      title={presetApplicationId ? (editing ? 'Edit Correlation Rule' : 'Add Correlation Rule') : editing ? 'Edit Configuration' : 'Create Configuration'}
      subtitle={
        presetApplicationId
          ? 'How this application’s accounts are matched to identities.'
          : editing
            ? 'Change how this application matches discovered accounts to identities.'
            : 'Link discovered accounts in one application to the right identity.'
      }
      icon={<PersonSearchOutlined sx={{ fontSize: 22 }} />}
      footer={
        missing ? (
          <Button onClick={onClose}>Close</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save} disabled={submitted && !canSave}>
              {choosingExisting ? 'Use Rule' : editing ? 'Save' : presetApplicationId ? 'Add Rule' : 'Create'}
            </Button>
          </>
        )
      }
    >
      {missing ? (
        <p className="text-body-sm text-text-secondary">
          This configuration was removed, or the link is out of date.
        </p>
      ) : (
        <div className="space-y-8">
          {showSource ? (
            <div className="space-y-4">
              <h3 className="text-h5 text-text-primary">Rule</h3>
              <RadioCardGroup
                appearance="outlined"
                columns={2}
                ariaLabel="Rule"
                value={source}
                onChange={(v) => {
                  setSource(v as 'new' | 'existing');
                  setSubmitted(false);
                }}
                options={[
                  { value: 'new', label: 'A New Rule', description: 'Build one for this application.', icon: <AddOutlined /> },
                  {
                    value: 'existing',
                    label: 'An Existing Rule',
                    description: 'Use a rule from system settings as it is.',
                    icon: <TuneOutlined />,
                  },
                ]}
              />
              {choosingExisting ? (
                <Select
                  label="Existing Rule"
                  required
                  placeholder="Select rule"
                  options={existingRules}
                  value={pickId}
                  error={submitted && !pickId ? 'Choose a rule.' : undefined}
                  onChange={setPickId}
                />
              ) : null}
            </div>
          ) : null}

          {!choosingExisting ? (
            <>
          {sharedWith.length > 0 ? (
            <InfoBanner
              tone="info"
              title={presetApplicationId ? 'This rule is shared' : 'In Use'}
              description={
                presetApplicationId
                  ? `Also used by ${sharedWith.join(', ')}. Changes here apply to them too.`
                  : `Used by ${sharedWith.join(', ')}. Changes here apply to all of them.`
              }
            />
          ) : null}

          <div className="space-y-4">
            <h3 className="text-h5 text-text-primary">Basic Details</h3>
            <Input
              label="Rule Name"
              required
              value={draft.name}
              placeholder="Enter a rule name e.g. Workforce email match"
              hint="How this rule is listed, and how others find it to copy."
              inputProps={{ maxLength: 80 }}
              error={submitted && !nameOk ? 'Give the rule a name.' : undefined}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <Select
              label="Matching Mode"
              required
              options={CORRELATION_MODE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              value={draft.matchingMode}
              helperText={modeHelp}
              onChange={(matchingMode) =>
                setDraft({ ...draft, matchingMode: matchingMode as CorrelationMatchingMode })
              }
            />
            <Input
              label="Confidence Threshold"
              required
              type="number"
              value={String(draft.confidenceThreshold)}
              hint="Matches below this score are ignored."
              endAdornment={<span className="text-body-sm text-text-secondary">%</span>}
              inputProps={{ min: 1, max: 100, 'aria-label': 'Confidence threshold' }}
              error={submitted && !confidenceOk ? 'Enter a value from 1 to 100.' : undefined}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isNaN(n)) return;
                setDraft({ ...draft, confidenceThreshold: n });
              }}
            />
          </div>

          <div>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-h5 text-text-primary">Matchers</h3>
                <p className="mt-1 text-caption text-text-secondary">
                  Attributes compared on the account and the identity. Priority is the order chained
                  mode tries them.
                </p>
              </div>
              <Button
                variant="secondary"
                size="xs"
                startIcon={<AddOutlined />}
                disabled={!canAddMatcher}
                onClick={() =>
                  setDraft({ ...draft, strategies: addCorrelationStrategy(draft.strategies) })
                }
              >
                Add
              </Button>
            </div>
            {submitted && enabledMatchers === 0 ? (
              <p className="mb-3 text-caption text-danger">Enable at least one matcher.</p>
            ) : null}
            <SettingsStack>
              {draft.strategies.map((strategy) => {
                const taken = usedKinds(strategy.id);
                const meta = CORRELATION_STRATEGY_OPTIONS.find((o) => o.value === strategy.kind);
                return (
                  <div key={strategy.id} className="space-y-3 rounded-md bg-subtle px-4 py-3">
                    <Select
                      size="sm"
                      fullWidth
                      label="Match On"
                      options={CORRELATION_STRATEGY_OPTIONS.map((o) => ({
                        value: o.value,
                        label: o.label,
                        disabled: taken.has(o.value),
                      }))}
                      value={strategy.kind}
                      helperText={meta?.description}
                      onChange={(kind) =>
                        setDraft({
                          ...draft,
                          strategies: draft.strategies.map((s) =>
                            s.id === strategy.id
                              ? { ...s, kind: kind as CorrelationStrategyKind }
                              : s,
                          ),
                        })
                      }
                    />
                    <div className="flex items-end gap-3">
                      <div className="w-[120px]">
                        <Input
                          size="sm"
                          label="Priority"
                          type="number"
                          value={String(strategy.priority)}
                          inputProps={{ min: 1, max: 99, 'aria-label': 'Priority' }}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isNaN(n)) return;
                            setDraft({
                              ...draft,
                              strategies: draft.strategies.map((s) =>
                                s.id === strategy.id ? { ...s, priority: Math.max(1, n) } : s,
                              ),
                            });
                          }}
                        />
                      </div>
                      <div className="flex h-10 flex-1 items-center justify-end gap-2 pb-0.5">
                        <Switch
                          checked={strategy.enabled}
                          onChange={(_, checked) =>
                            setDraft({
                              ...draft,
                              strategies: draft.strategies.map((s) =>
                                s.id === strategy.id ? { ...s, enabled: checked } : s,
                              ),
                            })
                          }
                          inputProps={{ 'aria-label': `Enable ${meta?.label ?? 'matcher'}` }}
                        />
                        <Tooltip title="Remove Matcher">
                          <button
                            type="button"
                            aria-label="Remove Matcher"
                            disabled={draft.strategies.length === 1}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                strategies: draft.strategies.filter((s) => s.id !== strategy.id),
                              })
                            }
                            className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-surface-hover hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:opacity-40"
                          >
                            <DeleteOutline sx={{ fontSize: 18 }} />
                          </button>
                        </Tooltip>
                      </div>
                    </div>
                  </div>
                );
              })}
            </SettingsStack>
          </div>

          <div>
            <h3 className="mb-4 text-h5 text-text-primary">Match Handling</h3>
            <SettingsStack>
              <SettingsRow
                surface="subtle"
                title="Enable Automatic Account Linking"
                description="Link the account when a match is at or above the threshold."
              >
                <Switch
                  checked={draft.autoLink}
                  onChange={(_, checked) => setDraft({ ...draft, autoLink: checked })}
                  inputProps={{ 'aria-label': 'Enable automatic account linking' }}
                />
              </SettingsRow>
              <SettingsRow
                surface="subtle"
                title="Allow Manual Correlation Overrides"
                description="Admins can still link or unlink accounts after automatic matching."
              >
                <Switch
                  checked={draft.manualOverride}
                  onChange={(_, checked) => setDraft({ ...draft, manualOverride: checked })}
                  inputProps={{ 'aria-label': 'Allow manual correlation overrides' }}
                />
              </SettingsRow>
              <SettingsRow
                surface="subtle"
                title="Create Identities for Unmatched Accounts"
                description="If no matcher succeeds, create a new identity from the account."
              >
                <Switch
                  checked={draft.autoCreate}
                  onChange={(_, checked) => setDraft({ ...draft, autoCreate: checked })}
                  inputProps={{ 'aria-label': 'Create identities for unmatched accounts' }}
                />
              </SettingsRow>
            </SettingsStack>
          </div>

          {presetApplicationId && (
            <div>
              <div className="mb-1 flex items-start justify-between gap-3">
                <h3 className="text-h5 text-text-primary">Match Preview</h3>
                <Button
                  variant="secondary"
                  size="xs"
                  loading={previewing}
                  disabled={enabledMatchers === 0 || accountTotal === 0}
                  onClick={runPreview}
                >
                  {preview ? 'Preview Again' : 'Preview Matches'}
                </Button>
              </div>
              <p className="mb-4 text-caption text-text-secondary">
                {accountTotal === 0
                  ? 'Available once accounts have been imported from this application.'
                  : `Runs this rule against the ${accountTotal.toLocaleString()} accounts imported so far. Nothing is linked.`}
              </p>
              {preview && preview.of !== previewKey && (
                <div className="mb-3">
                  <InfoBanner
                    tone="warning"
                    title="Out of Date"
                    description="The rule changed after this preview. Preview again to see what it does now."
                  />
                </div>
              )}
              {preview && (
                <>
                  <Card padding="none">
                    <InfoRowGroup>
                      <InfoRow
                        label="Would Link Automatically"
                        value={`${preview.result.autoLinked.toLocaleString()}${pct(preview.result.autoLinked, preview.result.total)}`}
                      />
                      <InfoRow
                        label="Would Need Review"
                        value={`${preview.result.needsReview.toLocaleString()}${pct(preview.result.needsReview, preview.result.total)}`}
                      />
                      <InfoRow
                        label="No Match"
                        value={`${preview.result.noMatch.toLocaleString()}${pct(preview.result.noMatch, preview.result.total)}`}
                      />
                    </InfoRowGroup>
                  </Card>
                  {preview.result.matchedBy.length > 0 && (
                    <p className="mt-2 text-caption text-text-secondary">
                      Matched by{' '}
                      {preview.result.matchedBy
                        .map((m) => `${correlationStrategyLabel(m.kind)} ${m.count.toLocaleString()}`)
                        .join(' · ')}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
            </>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}
