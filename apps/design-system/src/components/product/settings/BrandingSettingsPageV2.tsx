'use client';

import * as React from 'react';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Button, Menu, Select, useToast } from '@ds/components';
import {
  DEFAULT_BRANDING,
  getBranding,
  saveBranding,
  type Branding,
} from '@/data/branding';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { BrandCanvas, BrandingFields } from './BrandingSettingsPage';
import { SettingsDenied, same, useAdminSettings, useSettingsCrumbs } from './SettingsChrome';

const SECTION = getSystemSettingsSection('branding-v2')!;

/**
 * Branding v2 — the same marks as Branding, in the layout a saved custom report uses:
 * the editor docked on the left, the preview filling the right, both headers on one bar.
 * The preview shows the saved branding: an edit reaches it only on Save Changes, so the
 * preview always matches what the navigation shows.
 */
export function BrandingSettingsPageV2() {
  useSettingsCrumbs(SECTION.title);
  const allowed = useAdminSettings();
  const toast = useToast();
  const [value, setValue] = React.useState<Branding | null>(null);
  const [saved, setSaved] = React.useState<Branding | null>(null);
  const [screen, setScreen] = React.useState<'dashboard' | 'dashboard-collapsed' | 'login'>('dashboard');

  React.useEffect(() => {
    const b = getBranding();
    setValue(b);
    setSaved(b);
  }, []);

  if (!allowed) return <SettingsDenied />;
  if (!value || !saved) {
    return <p className="text-body-sm text-text-secondary">Loading settings…</p>;
  }

  const dirty = !same(value, saved);
  const nameOk = value.productName.trim() !== '';
  const monogramOk =
    Boolean(value.monogram.image);
  const isDefault = same(value, DEFAULT_BRANDING);

  const save = () => {
    if (!nameOk || !monogramOk) return;
    setSaved(saveBranding({ ...value, productName: value.productName.trim() }));
    toast.success('Branding saved. The navigation shows it now.');
  };

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+var(--ds-space-12))] min-h-0 overflow-hidden">
      <div className="flex w-[440px] shrink-0 flex-col overflow-hidden border-r border-border">
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-canvas px-6">
          <h1 className="min-w-0 truncate text-h4 text-text-primary">Branding</h1>
          <div className="flex shrink-0 items-center gap-2">
            <div className="inline-flex h-8 items-stretch overflow-hidden rounded-md border border-border bg-surface">
              <button
                type="button"
                disabled={!dirty}
                onClick={() => setValue(saved)}
                title="Reset to Last Saved"
                className="inline-flex items-center gap-1.5 px-2.5 text-body-sm-medium text-text-primary transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:text-text-disabled"
              >
                <RestartAltOutlined sx={{ fontSize: 16 }} />
                Reset
              </button>
              <span aria-hidden className="w-px bg-border" />
              <Menu
                ariaLabel="Reset options"
                items={[
                  {
                    label: 'Reset to Default',
                    disabled: isDefault,
                    onClick: () => setValue(DEFAULT_BRANDING),
                  },
                ]}
                trigger={
                  <button
                    type="button"
                    aria-label="Reset Options"
                    className="grid w-8 place-items-center text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                  >
                    <ExpandMore sx={{ fontSize: 18 }} />
                  </button>
                }
              />
            </div>
            <Button size="sm" disabled={!dirty || !nameOk || !monogramOk} onClick={save}>
              Save Changes
            </Button>
          </div>
        </div>

        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
          <div className="flex w-full flex-col gap-5 px-6 py-6">
            <BrandingFields value={value} onChange={setValue} onError={(m) => toast.error(m)} />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-canvas px-6">
          <h2 className="min-w-0 truncate text-h4 text-text-primary">Preview</h2>
          {/* Which screen to judge the brand on — the console (expanded with the logo, or collapsed to
              the monogram), or the sign-in page users see first. */}
          <div className="w-52 shrink-0">
            <Select
              size="sm"
              ariaLabel="Preview screen"
              value={screen}
              onChange={(v) => setScreen(v as 'dashboard' | 'dashboard-collapsed' | 'login')}
              options={[
                { value: 'dashboard', label: 'Dashboard' },
                { value: 'dashboard-collapsed', label: 'Dashboard (Monogram)' },
                { value: 'login', label: 'Login' },
              ]}
            />
          </div>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden bg-subtle">
          <BrandCanvas branding={saved} presentation="pane" screen={screen} />
        </div>
      </div>
    </div>
  );
}
