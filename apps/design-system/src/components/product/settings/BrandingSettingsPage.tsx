'use client';

import * as React from 'react';
import UploadOutlined from '@mui/icons-material/FileUploadOutlined';
import {
  Button,
  Input,
  SegmentedControl,
  SettingsPage,
  SettingsRow,
  SettingsSection,
  SettingsStack,
  useToast,
} from '@ds/components';
import {
  BRANDING_IMAGE_TYPES,
  BRANDING_MAX_BYTES,
  DEFAULT_BRANDING,
  getBranding,
  normalizeMonogramLetter,
  saveBranding,
  type Branding,
} from '@/data/branding';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { BrandMark } from '../BrandMark';
import { SettingsDenied, same, useAdminSettings, useSettingsCrumbs } from './SettingsChrome';

const SECTION = getSystemSettingsSection('branding')!;

/**
 * Branding — the logo, monogram and product name the navigation shows.
 *
 * The form sits beside a live preview of the sidebar header, open and collapsed, on the
 * sidebar's own dark background: a logo is judged where it will be seen, not on the white
 * of a settings page.
 */
export function BrandingSettingsPage() {
  useSettingsCrumbs(SECTION.title);
  const allowed = useAdminSettings();
  const toast = useToast();
  const [value, setValue] = React.useState<Branding | null>(null);
  const [saved, setSaved] = React.useState<Branding | null>(null);

  React.useEffect(() => {
    const b = getBranding();
    setValue(b);
    setSaved(b);
  }, []);

  if (!allowed) return <SettingsDenied />;
  if (!value || !saved) {
    return (
      <SettingsPage title={SECTION.title} description={SECTION.pageDescription}>
        <p className="text-body-sm text-text-secondary">Loading settings…</p>
      </SettingsPage>
    );
  }

  const dirty = !same(value, saved);
  const nameOk = value.productName.trim() !== '';
  const monogramOk = value.monogram.mode === 'letter' ? value.monogram.letter !== '' : Boolean(value.monogram.image);

  const save = () => {
    if (!nameOk || !monogramOk) return;
    setSaved(saveBranding({ ...value, productName: value.productName.trim() }));
    toast.success('Branding saved. The navigation shows it now.');
  };

  const isDefault = same(value, DEFAULT_BRANDING);

  return (
    <SettingsPage title={SECTION.title} description={SECTION.pageDescription}>
      <SettingsSection
        id="branding"
        title="Brand"
        onReset={() => setValue(saved)}
        resetDisabled={!dirty}
        onSave={save}
        saveDisabled={!dirty || !nameOk || !monogramOk}
      >
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <SettingsStack>
            <SettingsRow
              surface="subtle"
              align="start"
              title="Logo"
              description="Shown at the top of the open navigation. A wide PNG or SVG with a transparent background reads best; it is fitted to 180 × 32 px."
            >
              <ImagePicker
                label="logo"
                image={value.logo}
                onPick={(logo) => setValue({ ...value, logo })}
                onError={(m) => toast.error(m)}
              />
            </SettingsRow>

            <SettingsRow
              surface="subtle"
              align="start"
              title="Monogram"
              description="The square shown when the navigation is collapsed, and beside the product name when there is no logo."
            >
              <div className="flex flex-col items-end gap-3">
                <SegmentedControl<'letter' | 'image'>
                  size="sm"
                  ariaLabel="Monogram type"
                  value={value.monogram.mode}
                  onChange={(mode) => setValue({ ...value, monogram: { ...value.monogram, mode } })}
                  options={[
                    { value: 'letter', label: 'Letters' },
                    { value: 'image', label: 'Image' },
                  ]}
                />
                {value.monogram.mode === 'letter' ? (
                  <div className="w-[96px]">
                    <Input
                      size="sm"
                      aria-label="Monogram letters"
                      placeholder="e.g. I"
                      value={value.monogram.letter}
                      onChange={(e) =>
                        setValue({ ...value, monogram: { ...value.monogram, letter: normalizeMonogramLetter(e.target.value) } })
                      }
                      error={value.monogram.letter === '' ? 'Required' : undefined}
                    />
                  </div>
                ) : (
                  <ImagePicker
                    label="monogram"
                    square
                    image={value.monogram.image}
                    onPick={(image) => setValue({ ...value, monogram: { ...value.monogram, image } })}
                    onError={(m) => toast.error(m)}
                  />
                )}
              </div>
            </SettingsRow>

            <SettingsRow
              surface="subtle"
              title="Product name"
              description="Beside the monogram when there is no logo, and as the logo's alternative text."
            >
              <div className="w-[200px]">
                <Input
                  size="sm"
                  aria-label="Product name"
                  placeholder="Enter a name e.g. Identity Governance"
                  value={value.productName}
                  inputProps={{ maxLength: 40 }}
                  onChange={(e) => setValue({ ...value, productName: e.target.value })}
                  error={nameOk ? undefined : 'Required'}
                />
              </div>
            </SettingsRow>
          </SettingsStack>

          <BrandPreview branding={value} onRestore={isDefault ? undefined : () => setValue(DEFAULT_BRANDING)} />
        </div>
      </SettingsSection>
    </SettingsPage>
  );
}

/** The sidebar header as it will look — open and collapsed — before anything is saved. */
function BrandPreview({ branding, onRestore }: { branding: Branding; onRestore?: () => void }) {
  return (
    <aside aria-label="Preview" className="self-start rounded-xl border border-border bg-subtle p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-body-sm-strong text-text-primary">Preview</h3>
        {onRestore && (
          <Button variant="tertiary" size="xs" onClick={onRestore}>
            Restore default
          </Button>
        )}
      </div>
      <div className="flex items-stretch gap-3">
        <PreviewFrame caption="Navigation open" className="flex-1">
          <div className="flex h-12 items-center gap-2.5 px-4">
            <BrandMark branding={branding} collapsed={false} />
          </div>
        </PreviewFrame>
        <PreviewFrame caption="Collapsed">
          <div className="flex h-12 w-[64px] items-center justify-center">
            <BrandMark branding={branding} collapsed />
          </div>
        </PreviewFrame>
      </div>
      <p className="mt-3 text-caption text-text-secondary">
        The navigation is dark, so the logo should read on a dark background.
      </p>
    </aside>
  );
}

function PreviewFrame({ caption, className = '', children }: { caption: string; className?: string; children: React.ReactNode }) {
  return (
    <figure className={['m-0 min-w-0', className].join(' ')}>
      <div className="overflow-hidden rounded-lg" style={{ background: 'var(--ds-color-background-sidebar)' }}>
        {children}
      </div>
      <figcaption className="mt-1.5 text-caption text-text-tertiary">{caption}</figcaption>
    </figure>
  );
}

/**
 * Upload / replace / remove for one image. The file becomes a data URL; wrong types and
 * files over the cap are refused with a message rather than silently dropped.
 */
function ImagePicker({
  label,
  image,
  square = false,
  onPick,
  onError,
}: {
  label: string;
  image: string | null;
  square?: boolean;
  onPick: (dataUrl: string | null) => void;
  onError: (message: string) => void;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const read = (file: File) => {
    if (!BRANDING_IMAGE_TYPES.includes(file.type)) {
      onError('Use a PNG, SVG, JPG or WebP image.');
      return;
    }
    if (file.size > BRANDING_MAX_BYTES) {
      onError(`That image is ${Math.round(file.size / 1024)} KB. Keep it under ${BRANDING_MAX_BYTES / 1024} KB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onPick(String(reader.result));
    reader.readAsDataURL(file);
  };
  return (
    <div className="flex items-center gap-3">
      {image && (
        // On the sidebar's dark ground, like the preview: a light logo vanishes on white.
        <span
          className={['grid place-items-center overflow-hidden rounded-md border border-border', square ? 'h-10 w-10' : 'h-10 w-[120px] px-2'].join(' ')}
          style={{ background: 'var(--ds-color-background-sidebar)' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={`Current ${label}`} className="max-h-8 max-w-full object-contain" />
        </span>
      )}
      <input
        ref={input}
        type="file"
        accept={BRANDING_IMAGE_TYPES.join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) read(file);
        }}
      />
      <Button variant="secondary" size="xs" startIcon={<UploadOutlined sx={{ fontSize: 16 }} />} onClick={() => input.current?.click()}>
        {image ? 'Replace' : 'Upload'}
      </Button>
      {image && (
        <Button variant="tertiary" size="xs" onClick={() => onPick(null)}>
          Remove
        </Button>
      )}
    </div>
  );
}
