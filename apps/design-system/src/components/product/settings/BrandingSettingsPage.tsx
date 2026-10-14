"use client";

import * as React from "react";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import {
  Button,
  Input,
  SegmentedControl,
  SettingsInfoBanner,
  SettingsPage,
  SettingsSection,
  Switch,
  useToast,
} from "@ds/components";
import {
  BRANDING_IMAGE_TYPES,
  BRANDING_MAX_BYTES,
  DEFAULT_BRANDING,
  DEFAULT_LOGO_SRC,
  FAVICON_IMAGE_TYPES,
  assetFileName,
  faviconSrc,
  getBranding,
  saveBranding,
  type Branding,
} from "@/data/branding";
import { getSystemSettingsSection } from "@/data/system-settings-catalog";
import { BrandMark } from "../BrandMark";
import { MINIORANGE_LOGO_SRC } from "../email-templates/BaseEmailTemplatePreview";
import {
  SettingsDenied,
  same,
  useAdminSettings,
  useSettingsCrumbs,
} from "./SettingsChrome";

const SECTION = getSystemSettingsSection("branding")!;

/**
 * Branding — a small brand studio.
 *
 * Everything fits one screen, no page scroll: a narrow column of the four brand inputs on
 * the left (the name, then one drop row per mark), and a large canvas on the right with IGA
 * open in a browser window, so every mark is judged where it will actually be seen.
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
      <SettingsPage
        width="full"
        title={SECTION.title}
        description={SECTION.pageDescription}
      >
        <p className="text-body-sm text-text-secondary">Loading settings…</p>
      </SettingsPage>
    );
  }

  const dirty = !same(value, saved);
  const nameOk = value.productName.trim() !== "";
  const monogramOk = Boolean(value.monogram.image);

  const save = () => {
    if (!nameOk || !monogramOk) return;
    setSaved(saveBranding({ ...value, productName: value.productName.trim() }));
    toast.success("Branding saved. The navigation shows it now.");
  };

  const isDefault = same(value, DEFAULT_BRANDING);

  return (
    <SettingsPage
      width="full"
      title={SECTION.title}
      description={SECTION.pageDescription}
    >
      <SettingsSection
        id="branding"
        title="Branding"
        onReset={() => setValue(saved)}
        resetDisabled={!dirty}
        onRestoreDefaults={() => setValue(DEFAULT_BRANDING)}
        restoreDefaultsDisabled={isDefault}
        onSave={save}
        saveDisabled={!dirty || !nameOk || !monogramOk}
      >
        {/* One screen: the grid takes the height left under the app bar and section header. */}
        <div className="grid gap-6 lg:h-[calc(100vh-196px)] lg:min-h-[480px] lg:grid-cols-[480px_minmax(0,1fr)]">
          <div className="flex min-h-0 flex-col gap-5">
          <BrandingFields
            value={value}
            onChange={setValue}
            onError={(m) => toast.error(m)}
          />
          </div>

          <BrandCanvas branding={value} />
        </div>
      </SettingsSection>
    </SettingsPage>
  );
}

/**
 * The brand inputs: product name, then logo, monogram and favicon.
 * Shared by Branding and Branding v2 so the two pages edit the same marks.
 */
export function BrandingFields({
  value,
  onChange,
  onError,
}: {
  value: Branding;
  onChange: (next: Branding) => void;
  onError: (message: string) => void;
}) {
  const nameOk = value.productName.trim() !== "";
  return (
    <>
            <Input
              label="Product name"
              required
              placeholder="Enter a name e.g. Identity Governance"
              value={value.productName}
              inputProps={{ maxLength: 40 }}
              onChange={(e) =>
                onChange({ ...value, productName: e.target.value })
              }
              error={nameOk ? undefined : "Required"}
            />

            <div>
              <p className="mb-2 text-overline uppercase text-text-tertiary">
                Brand assets
              </p>
              <div className="mb-3">
                <SettingsInfoBanner>
                  Use a transparent background. Browse or drop an image · max 512 KB.
                </SettingsInfoBanner>
              </div>
              <div className="space-y-2">
                <AssetCard
                  title="Logo"
                  description="Shown at the top of the navigation. PNG or SVG, 180 × 32 px."
                  // The stored default is the white-text mark for the dark sidebar; in this
                  // white box, show its light-background twin.
                  thumb={
                    value.logo === DEFAULT_LOGO_SRC
                      ? MINIORANGE_LOGO_SRC
                      : value.logo
                  }
                  image={value.logo}
                  fileName={assetFileName(value.logo, value.logoName)}
                  fileBytes={value.logoBytes}
                  onPick={(logo, name, bytes) => onChange({ ...value, logo, logoName: name, logoBytes: bytes })}
                  onError={onError}
                />
                <AssetCard
                  title="Monogram"
                  description="Shown when the navigation is collapsed."
                  thumb={value.monogram.image}
                  image={value.monogram.image}
                  fileName={assetFileName(value.monogram.image, value.monogram.fileName)}
                  fileBytes={value.monogram.fileBytes}
                  onPick={(image, name, bytes) =>
                    onChange({
                      ...value,
                      monogram: { ...value.monogram, mode: "image", image, fileName: name, fileBytes: bytes },
                    })
                  }
                  onError={onError}
                />
                <AssetCard
                  title="Favicon"
                  description="Shown in the browser tab. PNG, SVG or ICO, 32 × 32 px."
                  thumb={value.faviconUsesMonogram ? faviconSrc(value) : value.favicon}
                  image={value.faviconUsesMonogram ? faviconSrc(value) : value.favicon}
                  fileName={
                    value.faviconUsesMonogram
                      ? assetFileName(value.monogram.image, value.monogram.fileName)
                      : assetFileName(value.favicon, value.faviconName)
                  }
                  fileBytes={value.faviconUsesMonogram ? value.monogram.fileBytes : value.faviconBytes}
                  types={FAVICON_IMAGE_TYPES}
                  onPick={(favicon, name, bytes) =>
                    onChange({
                      ...value,
                      favicon,
                      faviconName: name,
                      faviconBytes: bytes,
                      faviconUsesMonogram: false,
                    })
                  }
                  onError={onError}
                  below={
                    <label className="mt-3 flex cursor-pointer items-center gap-2">
                      <Switch
                        checked={value.faviconUsesMonogram}
                        onChange={(_, on) =>
                          onChange({ ...value, faviconUsesMonogram: on })
                        }
                      />
                      <span className="text-body-sm text-text-primary">
                        Same as monogram
                      </span>
                    </label>
                  }
                />
              </div>
            </div>
    </>
  );
}

/* ─────────────────────────── The canvas ─────────────────────────── */

/**
 * A dotted canvas with IGA open in a browser window, cropped at the right and bottom so it
 * reads as a real window rather than a diagram. Window buttons, tabs and the address bar
 * carry the favicon and name; the app shows the logo in a sidebar with an active item, a
 * top bar, and a dashboard sketched in skeletons.
 */
export function BrandCanvas({
  branding,
  collapsed: collapsedProp,
  onCollapsedChange,
  presentation = "studio",
}: {
  branding: Branding;
  /** Controlled when the preview chrome lives outside the canvas (Branding v2). */
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /**
   * `studio` is the dotted card with its own controls.
   * `pane` is the window only, filling a preview column that already has a header.
   */
  presentation?: "studio" | "pane";
}) {
  const favicon = faviconSrc(branding);
  const name = branding.productName.trim() || "IGA";
  // Preview the navigation open (logo) or collapsed (monogram), as the admin toggles it.
  const [collapsedState, setCollapsedState] = React.useState(false);
  const collapsed = collapsedProp ?? collapsedState;
  const setCollapsed = (next: boolean) => {
    if (collapsedProp === undefined) setCollapsedState(next);
    onCollapsedChange?.(next);
  };
  const pane = presentation === "pane";
  return (
    <section
      aria-label={pane ? undefined : "Preview"}
      className={
        pane
          ? "relative h-full min-h-0 overflow-hidden"
          : "relative min-h-[420px] overflow-hidden rounded-2xl border border-border bg-subtle"
      }
      style={
        pane
          ? undefined
          : {
              backgroundImage:
                "radial-gradient(var(--ds-color-border-default) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
            }
      }
    >
      {pane ? null : (
        <>
          <span className="absolute left-5 top-4 z-10 rounded-pill bg-surface px-2.5 py-1 text-caption-medium text-text-secondary shadow-sm">
            Live preview
          </span>
          <div className="absolute right-4 top-3 z-10 rounded-md bg-surface shadow-sm">
            <SegmentedControl<"open" | "collapsed">
              size="sm"
              ariaLabel="Navigation in preview"
              value={collapsed ? "collapsed" : "open"}
              onChange={(v) => setCollapsed(v === "collapsed")}
              options={[
                { value: "open", label: "Expanded" },
                { value: "collapsed", label: "Collapsed" },
              ]}
            />
          </div>
        </>
      )}

      {/* The window: inset from the top-left, running off the right and bottom edges. */}
      <div
        aria-hidden
        className={`absolute flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface ${pane ? "bottom-[-28px] left-8 right-[-28px] top-8" : "bottom-[-24px] left-10 right-[-24px] top-14"}`}
        style={{
          boxShadow:
            "0 30px 60px -20px rgba(16,24,40,0.28), 0 12px 24px -12px rgba(16,24,40,0.16)",
        }}
      >
        {/* Title bar with tabs */}
        <div className="flex shrink-0 items-end gap-2 bg-[color-mix(in_srgb,var(--ds-color-background-subtle)_65%,var(--ds-color-border-default))] pl-4 pt-2.5">
          <div className="mb-3 mr-2 flex items-center gap-1.5">
            {(["danger", "warning", "success"] as const).map((t) => (
              <span
                key={t}
                className="h-2.5 w-2.5 rounded-pill"
                style={{ background: `var(--ds-color-status-${t}-fill)` }}
              />
            ))}
          </div>
          <div className="relative flex h-9 w-[220px] items-center gap-2 rounded-t-[10px] bg-surface px-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={favicon}
              alt=""
              className="h-4 w-4 shrink-0 object-contain"
            />
            <span className="min-w-0 flex-1 truncate text-caption-medium text-text-primary">
              Dashboard · {name}
            </span>
            <CloseOutlined
              sx={{ fontSize: 13 }}
              className="shrink-0 text-icon-subtle"
            />
          </div>
          <AddOutlined
            sx={{ fontSize: 16 }}
            className="mb-2.5 ml-1 text-icon-subtle"
          />
        </div>

        {/* Address bar */}
        <div className="flex shrink-0 items-center gap-3 border-b border-border-subtle px-4 py-2">
          <div className="flex gap-2.5 text-icon-subtle">
            <span className="h-2 w-2 rotate-45 border-b-2 border-l-2 border-current" />
            <span className="h-2 w-2 -rotate-[135deg] border-b-2 border-l-2 border-current opacity-50" />
          </div>
          <div className="flex h-8 max-w-[460px] flex-1 items-center gap-2 rounded-pill bg-subtle px-3.5">
            <LockOutlined sx={{ fontSize: 13 }} className="text-icon-subtle" />
            <span className="truncate text-caption text-text-secondary">
              <span className="text-text-primary">iga.yourcompany.com</span>
              /dashboard
            </span>
          </div>
        </div>

        {/* The app */}
        <div className="flex min-h-0 flex-1">
          <div
            className={`flex shrink-0 flex-col py-4 transition-[width] duration-200 ${collapsed ? "w-[64px] items-center px-2" : "w-[188px] px-3"}`}
            style={{ background: "var(--ds-color-background-sidebar)" }}
          >
            <div
              className={`flex h-8 items-center [&_img]:max-h-[26px] [&_img]:max-w-[150px] ${collapsed ? "justify-center" : "px-2"}`}
            >
              <BrandMark branding={branding} collapsed={collapsed} />
            </div>
            <div className="mt-5 space-y-1">
              {/* Neutral skeletons only — the brand's own marks are the one colour in the window. */}
              {[{ w: 64, active: true }, { w: 78 }, { w: 56 }, { w: 70 }].map(
                (item, i) => (
                  <div
                    key={i}
                    className={`flex h-8 items-center gap-2.5 rounded-md ${collapsed ? "w-8 justify-center" : "px-2"} ${item.active ? "bg-white/[0.06]" : ""}`}
                  >
                    <span
                      className="h-3 w-3 rounded-[3px]"
                      style={{
                        background: item.active
                          ? "rgba(255,255,255,0.45)"
                          : "rgba(255,255,255,0.16)",
                      }}
                    />
                    {!collapsed && (
                      <span
                        className="h-1.5 rounded-pill"
                        style={{
                          width: item.w,
                          background: item.active
                            ? "rgba(255,255,255,0.55)"
                            : "rgba(255,255,255,0.14)",
                        }}
                      />
                    )}
                  </div>
                ),
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col bg-canvas">
            {/* Top bar */}
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle bg-surface px-5">
              <span className="h-2 w-28 rounded-pill bg-[var(--ds-color-border-default)]" />
              <span className="h-7 w-7 rounded-pill bg-[var(--ds-color-border-subtle)]" />
            </div>
            {/* Dashboard */}
            {/* The dashboard fills the window: the chart takes whatever height is left. */}
            <div className="flex min-h-0 flex-1 flex-col p-5 pb-9">
              <p className="text-body-strong text-text-primary">Dashboard</p>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[0.62, 0.48, 0.74].map((v, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-border-subtle bg-surface p-3"
                  >
                    <span className="block h-1.5 w-12 rounded-pill bg-[var(--ds-color-border-subtle)]" />
                    <span
                      className="mt-2.5 block h-2.5 rounded-pill bg-[var(--ds-color-border-default)]"
                      style={{ width: `${v * 100}%` }}
                    />
                  </div>
                ))}
              </div>
              {/* A line-and-area sketch: drawn in a stretchable viewBox with a non-scaling stroke,
                  so it reads the same on any width, unlike fixed-width bars that drift apart. */}
              <div className="mt-3 flex min-h-[120px] flex-1 flex-col rounded-lg border border-border-subtle bg-surface px-4 pb-4 pt-4">
                <span className="block h-1.5 w-20 rounded-pill bg-[var(--ds-color-border-subtle)]" />
                <svg
                  viewBox="0 0 100 40"
                  preserveAspectRatio="none"
                  className="mt-3 min-h-0 w-full flex-1"
                >
                  {[10, 20, 30].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      x2="100"
                      y1={y}
                      y2={y}
                      stroke="var(--ds-color-border-subtle)"
                      strokeWidth="1"
                      strokeDasharray="2 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  <path
                    d="M0 30 C 10 26, 16 18, 26 20 S 42 30, 52 22 S 68 8, 78 12 S 92 20, 100 14 L 100 40 L 0 40 Z"
                    fill="var(--ds-color-background-subtle)"
                  />
                  <path
                    d="M0 30 C 10 26, 16 18, 26 20 S 42 30, 52 22 S 68 8, 78 12 S 92 20, 100 14"
                    fill="none"
                    stroke="var(--ds-color-border-strong)"
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── Asset cards ─────────────────────────── */

/** Same dashed well the access-request attachment dropzone draws. */
const DASHED_OUTLINE_MASK =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='100%25' height='100%25' rx='6' ry='6' fill='none' stroke='%23000' stroke-width='2' stroke-dasharray='6 2'/%3E%3C/svg%3E\")";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 10) return `${kb.toFixed(1)} KB`;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * One brand mark. Empty, it is a browse and drop target. With a file, the preview,
 * name, size, Replace and Remove stay visible — nothing is hover-only.
 */
function AssetCard({
  title,
  description,
  thumb,
  image,
  fileName,
  fileBytes,
  types = BRANDING_IMAGE_TYPES,
  below,
  onPick,
  onError,
}: {
  title: string;
  description: string;
  /** What the preview shows — may differ from the stored image (a light-background logo). */
  thumb: string | null;
  image: string | null;
  /** Uploaded file name, or the built-in file's name. Null when nothing is set. */
  fileName: string | null;
  /** Size in bytes, when the file was uploaded. */
  fileBytes?: number | null;
  types?: string[];
  /** Extra control under the description, such as the favicon's monogram switch. */
  below?: React.ReactNode;
  onPick: (dataUrl: string | null, fileName: string | null, bytes: number | null) => void;
  onError: (message: string) => void;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);
  const read = (file: File) => {
    if (!types.includes(file.type)) {
      onError(
        types.length > BRANDING_IMAGE_TYPES.length
          ? "Use a PNG, SVG, JPG, WebP or ICO image."
          : "Use a PNG, SVG, JPG or WebP image.",
      );
      return;
    }
    if (file.size > BRANDING_MAX_BYTES) {
      onError(
        `That image is ${Math.round(file.size / 1024)} KB. Keep it under ${BRANDING_MAX_BYTES / 1024} KB.`,
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onPick(String(reader.result), file.name, file.size);
    reader.readAsDataURL(file);
  };
  const set = Boolean(image);
  const drop = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) read(file);
    },
  };

  const acceptLabel =
    types.length > BRANDING_IMAGE_TYPES.length
      ? "PNG, SVG, JPG, WebP or ICO"
      : "PNG, SVG, JPG or WebP";

  return (
    <div className="rounded-xl bg-subtle p-4">
      <p className="text-body-strong text-text-primary">{title}</p>
      <p className="mt-0.5 text-caption text-text-secondary">{description}</p>
      {below}
      <input
        ref={input}
        type="file"
        accept={types.join(",")}
        className="sr-only"
        aria-label={`Choose ${title.toLowerCase()} file`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) read(file);
        }}
      />
      {set ? (
        <div className="mt-3 flex items-center gap-3 rounded-md border border-border bg-surface p-3" {...drop}>
          <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-md border border-dashed border-border bg-canvas">
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="" className="max-h-12 max-w-12 object-contain" />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-body-strong text-text-primary" title={fileName ?? undefined}>
              {fileName ?? "Uploaded image"}
            </p>
            {typeof fileBytes === "number" ? (
              <p className="text-caption text-text-secondary">{formatFileSize(fileBytes)}</p>
            ) : null}
            <div className="mt-1 flex items-center gap-3">
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => onPick(null, null, null)}
                className="text-body-sm-medium text-danger hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`relative mt-3 flex flex-col items-center justify-center overflow-hidden rounded-md bg-surface px-4 py-6 text-center ${over ? "ring-1 ring-inset ring-[var(--ds-color-status-info-fill)]" : ""}`}
          {...drop}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: over
                ? "var(--ds-color-status-info-fill)"
                : "var(--ds-color-border-default)",
              maskImage: DASHED_OUTLINE_MASK,
              WebkitMaskImage: DASHED_OUTLINE_MASK,
            }}
          />
          {over ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundColor:
                  "color-mix(in srgb, var(--ds-color-status-info-fill) 12%, transparent)",
              }}
            />
          ) : null}
          <div className="relative flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- same static mark as the access-request dropzone */}
            <img
              src="/illustrations/attach-inbox.png"
              alt=""
              width={32}
              height={32}
              draggable={false}
              className="shrink-0 object-contain"
            />
            <Button variant="secondary" size="xs" onClick={() => input.current?.click()}>
              Browse
            </Button>
          </div>
          <div className="relative mt-3 flex flex-col items-center gap-1">
            <span className={`text-body-sm ${over ? "text-info" : "text-text-secondary"}`}>
              {over ? "Drop here to attach" : "or drag and drop file here"}
            </span>
            <span className="text-caption text-text-tertiary">
              {`${acceptLabel} (max ${Math.round(BRANDING_MAX_BYTES / 1024)}KB)`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
