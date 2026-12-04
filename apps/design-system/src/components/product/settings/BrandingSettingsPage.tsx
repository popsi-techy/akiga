"use client";

import * as React from "react";
import AddOutlined from "@mui/icons-material/AddOutlined";
import AttachFileOutlined from "@mui/icons-material/AttachFileOutlined";
import AutorenewOutlined from "@mui/icons-material/AutorenewOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import DeleteOutlineOutlined from "@mui/icons-material/DeleteOutlineOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import {
  Input,
  Meter,
  SettingsInfoBanner,
  SettingsPage,
  SettingsSection,
  Switch,
  Tooltip,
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
        label="Product Name"
        required
        placeholder="Enter a name e.g. Identity Governance"
        value={value.productName}
        inputProps={{ maxLength: 40 }}
        onChange={(e) => onChange({ ...value, productName: e.target.value })}
        error={nameOk ? undefined : "Required"}
      />

      <div>
        <p className="mb-2 text-overline uppercase text-text-tertiary">
          Brand Assets
        </p>
        <div className="mb-3">
          <SettingsInfoBanner>
            Use a transparent background. Keep each file under 512 KB.
          </SettingsInfoBanner>
        </div>
        <div className="space-y-2">
          <AssetCard
            title="Logo"
            description="Shown at the top of the navigation. PNG or SVG, 180 × 32 px."
            // The stored default is the white-text mark for the dark sidebar; in this
            // white box, show its light-background twin.
            thumb={
              value.logo === DEFAULT_LOGO_SRC ? MINIORANGE_LOGO_SRC : value.logo
            }
            image={value.logo}
            fileName={assetFileName(value.logo, value.logoName)}
            fileBytes={value.logoBytes}
            onPick={(logo, name, bytes) =>
              onChange({ ...value, logo, logoName: name, logoBytes: bytes })
            }
            onError={onError}
          />
          <AssetCard
            title="Monogram"
            description="Shown when the navigation is collapsed."
            thumb={value.monogram.image}
            image={value.monogram.image}
            fileName={assetFileName(
              value.monogram.image,
              value.monogram.fileName,
            )}
            fileBytes={value.monogram.fileBytes}
            onPick={(image, name, bytes) =>
              onChange({
                ...value,
                monogram: {
                  ...value.monogram,
                  mode: "image",
                  image,
                  fileName: name,
                  fileBytes: bytes,
                },
              })
            }
            onError={onError}
          />
          <AssetCard
            title="Favicon"
            description="Shown in the browser tab. PNG, SVG or ICO, 32 × 32 px."
            thumb={
              value.faviconUsesMonogram ? faviconSrc(value) : value.favicon
            }
            image={
              value.faviconUsesMonogram ? faviconSrc(value) : value.favicon
            }
            fileName={
              value.faviconUsesMonogram
                ? assetFileName(value.monogram.image, value.monogram.fileName)
                : assetFileName(value.favicon, value.faviconName)
            }
            fileBytes={
              value.faviconUsesMonogram
                ? value.monogram.fileBytes
                : value.faviconBytes
            }
            types={FAVICON_IMAGE_TYPES}
            hideFile={value.faviconUsesMonogram}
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
                  Same as Monogram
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
  presentation = "studio",
  screen = "dashboard",
}: {
  branding: Branding;
  /**
   * Which screen the window shows: the console dashboard (`dashboard-collapsed` folds the
   * navigation to the monogram), or the sign-in page.
   */
  screen?: "dashboard" | "dashboard-collapsed" | "login";
  /**
   * `studio` is the dotted card with a live-preview label.
   * `pane` is the window filling a preview column.
   */
  presentation?: "studio" | "pane";
}) {
  const favicon = faviconSrc(branding);
  const name = branding.productName.trim() || "IGA";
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
        <span className="absolute left-5 top-4 z-10 rounded-pill bg-surface px-2.5 py-1 text-caption-medium text-text-secondary shadow-sm">
          Live Preview
        </span>
      )}

      {/* The window: centered and whole in the pane; in the studio card it runs off the
          right and bottom edges. */}
      <div
        aria-hidden
        className={`absolute flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface ${pane ? "inset-8" : "bottom-[-24px] left-10 right-[-24px] top-14"}`}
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
              {screen === "login" ? "Sign In" : "Dashboard"} · {name}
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
              <span className="text-text-primary">iga.xecurify.com</span>
              {screen === "login" ? "/login" : "/dashboard"}
            </span>
          </div>
        </div>

        {/* The app */}
        {screen === "login" ? (
          <LoginPreview branding={branding} name={name} />
        ) : (
          <DashboardScreen branding={branding} collapsed={screen === "dashboard-collapsed"} />
        )}
      </div>
    </section>
  );
}

/**
 * The console's dashboard as the brand previews draw it: the sidebar with the tenant's mark,
 * a top bar, three stat cards and a pie chart filling the rest. Shared by the
 * Branding preview and the Appearance theme cards, so both show the same product.
 *
 * `tone` repaints it for the dark theme in neutral greys and near-black, with every skeleton
 * and stroke in white at low opacity. These greys are not Design System tokens: there is no
 * dark theme palette yet, and this is an illustration of one, so it is a deliberate exception.
 */
export function DashboardScreen({
  branding,
  tone = "light",
  collapsed = false,
}: {
  branding: Branding;
  tone?: "light" | "dark";
  /** The sidebar as a narrow rail: the monogram and icon squares, no labels. */
  collapsed?: boolean;
}) {
  const dark = tone === "dark";
  // Illustration-only greys (see above): page #18181B, bar and cards a step lighter, rail near-black.
  const page = dark ? "bg-[#141416]" : "bg-canvas";
  const bar = dark ? "border-white/[0.08] bg-[#1C1C1F]" : "border-border-subtle bg-surface";
  const card = dark ? "border-white/[0.10] bg-[#212125]" : "border-border-subtle bg-surface";
  const rail = dark ? "#0C0C0E" : "var(--ds-color-background-sidebar)";
  const strong = dark ? "bg-white/25" : "bg-[var(--ds-color-border-default)]";
  const faint = dark ? "bg-white/[0.12]" : "bg-[var(--ds-color-border-subtle)]";
  const line = dark ? "rgba(255,255,255,0.45)" : "var(--ds-color-border-strong)";
  const pieMid = dark ? "rgba(255,255,255,0.25)" : "var(--ds-color-border-default)";
  const pieLight = dark ? "rgba(255,255,255,0.12)" : "var(--ds-color-border-subtle)";
  return (
    <div className="flex min-h-0 flex-1">
      <div
        className={`flex shrink-0 flex-col py-4 ${collapsed ? "w-[60px] items-center px-2" : "w-[188px] px-3"}`}
        style={{ background: rail }}
      >
        <div className={`flex h-8 items-center ${collapsed ? "justify-center [&_img]:max-h-[26px]" : "px-2 [&_img]:max-h-[26px] [&_img]:max-w-[150px]"}`}>
          <BrandMark branding={branding} collapsed={collapsed} />
        </div>
        <div className="mt-5 space-y-1">
          {/* Neutral skeletons only — the brand's own marks are the one colour in the window. */}
          {[{ w: 64, active: true }, { w: 78 }, { w: 56 }, { w: 70 }].map((item, i) => (
            <div
              key={i}
              className={`flex h-8 items-center gap-2.5 rounded-md ${collapsed ? "w-9 justify-center" : "px-2"} ${item.active ? "bg-white/[0.06]" : ""}`}
            >
              <span
                className="h-3 w-3 rounded-[3px]"
                style={{ background: item.active ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.16)" }}
              />
              {collapsed ? null : (
                <span
                  className="h-1.5 rounded-pill"
                  style={{ width: item.w, background: item.active ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.14)" }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className={`flex min-w-0 flex-1 flex-col ${page}`}>
        {/* Top bar */}
        <div className={`flex h-12 shrink-0 items-center justify-between border-b px-5 ${bar}`}>
          <span className={`h-2 w-28 rounded-pill ${strong}`} />
          <span className={`h-7 w-7 rounded-pill ${faint}`} />
        </div>
        {/* The dashboard fills the window: the chart takes whatever height is left. */}
        <div className="flex min-h-0 flex-1 flex-col p-5 pb-9">
          <p className={`text-body-strong ${dark ? "text-text-inverse" : "text-text-primary"}`}>Dashboard</p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[0.62, 0.48, 0.74].map((v, i) => (
              <div key={i} className={`rounded-lg border p-3 ${card}`}>
                <span className={`block h-1.5 w-12 rounded-pill ${faint}`} />
                <span className={`mt-2.5 block h-2.5 rounded-pill ${strong}`} style={{ width: `${v * 100}%` }} />
              </div>
            ))}
          </div>
          {/* Two donut sketches side by side, drawn like the DS DonutChart: a ring of three arcs
              in the skeleton greys with a gap between them, legend bars beside it. A square
              viewBox keeps each ring round. */}
          <div className="mt-3 grid min-h-[120px] flex-1 grid-cols-2 gap-3">
            {[
              [0.45, 0.3, 0.25],
              [0.6, 0.25, 0.15],
            ].map((shares, n) => (
              <div key={n} className={`flex min-w-0 flex-col rounded-lg border px-4 pb-4 pt-4 ${card}`}>
                <span className={`block h-1.5 w-16 rounded-pill ${faint}`} />
                <div className="mt-3 flex min-h-0 flex-1 items-center gap-3">
                  <svg viewBox="0 0 40 40" className="h-full max-h-24 min-h-0 w-auto shrink-0">
                    <g transform="rotate(-90 20 20)">
                      {shares.reduce<{ arcs: React.ReactNode[]; at: number }>(
                        (acc, share, k) => {
                          const c = 2 * Math.PI * 16;
                          const len = share * c;
                          acc.arcs.push(
                            <circle
                              key={k}
                              cx="20"
                              cy="20"
                              r="16"
                              fill="none"
                              stroke={[line, pieMid, pieLight][k]}
                              strokeWidth="5"
                              strokeDasharray={`${len - 1.2} ${c - len + 1.2}`}
                              strokeDashoffset={-acc.at}
                            />,
                          );
                          acc.at += len;
                          return acc;
                        },
                        { arcs: [], at: 0 },
                      ).arcs}
                    </g>
                  </svg>
                  <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                    {[line, pieMid, pieLight].map((fill, k) => (
                      <div key={k} className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: fill }} />
                        <span className={`block h-1.5 rounded-pill ${faint}`} style={{ width: `${[80, 60, 45][k]}%` }} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The sign-in screen as the preview draws it: the same half-and-half as the real login page —
 * the illustration on the left, the form on the right — with the tenant's monogram and product
 * name on the form, since that is where a user meets the brand before anything else.
 */
function LoginPreview({
  branding,
  name,
}: {
  branding: Branding;
  name: string;
}) {
  const field = (label: string) => (
    <div>
      <span className="block text-caption-medium text-text-primary">
        {label}
      </span>
      <span className="mt-1 block h-8 rounded-md border border-border bg-surface" />
    </div>
  );
  return (
    <div className="grid min-h-0 flex-1 grid-cols-2">
      <div className="relative min-h-0 overflow-hidden bg-subtle">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/login-illustration.svg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
      <div className="flex min-h-0 items-center justify-center bg-surface px-8">
        <div className="w-full max-w-[240px]">
          <div className="flex justify-center [&_img]:max-h-9 [&_img]:max-w-9">
            <BrandMark branding={branding} collapsed />
          </div>
          <p className="mt-4 text-center text-body-strong text-text-primary">
            Sign in to {name}
          </p>
          <p className="mt-1 text-center text-caption text-text-secondary">
            Enter the ID and password provided to you.
          </p>
          <div className="mt-5 space-y-3">
            {field("ID")}
            {field("Password")}
            {/* A neutral bar, not a coloured button: the brand's marks are the one colour on screen. */}
            <span className="block h-8 rounded-md bg-[var(--ds-color-border-default)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Asset cards ─────────────────────────── */

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 10) return `${kb.toFixed(1)} KB`;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/** Same 420ms finish the access-request attachment bar uses once the file is read. */
function animateProgress(
  from: number,
  to: number,
  onTick: (value: number) => void,
): Promise<void> {
  const start = performance.now();
  const duration = 420;
  return new Promise((resolve) => {
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      onTick(from + (to - from) * t);
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

/**
 * One brand mark. Empty, it is the attach row (paperclip, Attach, or drop).
 * With a file, it is the attachment file row: preview, name, size, and icon actions.
 */
const builtInBytes = new Map<string, number>();

/** Uploaded files carry their size. A built-in mark is a static file, so read that size once. */
function useAssetBytes(
  src: string | null,
  known?: number | null,
): number | null {
  const [measured, setMeasured] = React.useState<number | null>(() =>
    src && !src.startsWith("data:") ? (builtInBytes.get(src) ?? null) : null,
  );
  React.useEffect(() => {
    if (typeof known === "number" || !src || src.startsWith("data:")) return;
    const cached = builtInBytes.get(src);
    if (cached != null) {
      setMeasured(cached);
      return;
    }
    let cancel = false;
    fetch(src)
      .then((res) =>
        res.ok ? res.blob() : Promise.reject(new Error("missing")),
      )
      .then((blob) => {
        builtInBytes.set(src, blob.size);
        if (!cancel) setMeasured(blob.size);
      })
      .catch(() => {
        if (!cancel) setMeasured(null);
      });
    return () => {
      cancel = true;
    };
  }, [src, known]);
  return typeof known === "number" ? known : measured;
}

function AssetCard({
  title,
  description,
  thumb,
  image,
  fileName,
  fileBytes,
  types = BRANDING_IMAGE_TYPES,
  hideFile = false,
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
  /** The mark follows another asset, so the file row would only repeat it. */
  hideFile?: boolean;
  /** Extra control under the description, such as the favicon's monogram switch. */
  below?: React.ReactNode;
  onPick: (
    dataUrl: string | null,
    fileName: string | null,
    bytes: number | null,
  ) => void;
  onError: (message: string) => void;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  const [over, setOver] = React.useState(false);
  const knownBytes = useAssetBytes(image, fileBytes);
  const [upload, setUpload] = React.useState<{
    name: string;
    bytes: number;
    progress: number;
    preview: string;
  } | null>(null);
  const uploadGen = React.useRef(0);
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
    const gen = ++uploadGen.current;
    const preview = URL.createObjectURL(file);
    setUpload({ name: file.name, bytes: file.size, progress: 8, preview });
    const reader = new FileReader();
    reader.onprogress = (e) => {
      if (gen !== uploadGen.current || !e.lengthComputable) return;
      const pct = Math.max(8, Math.round((e.loaded / e.total) * 80));
      setUpload((current) =>
        current ? { ...current, progress: pct } : current,
      );
    };
    reader.onload = () => {
      void (async () => {
        if (gen !== uploadGen.current) return;
        await animateProgress(80, 100, (value) => {
          if (gen === uploadGen.current) {
            setUpload((current) =>
              current ? { ...current, progress: value } : current,
            );
          }
        });
        if (gen !== uploadGen.current) return;
        onPick(String(reader.result), file.name, file.size);
        URL.revokeObjectURL(preview);
        setUpload(null);
      })();
    };
    reader.readAsDataURL(file);
  };
  const cancelUpload = () => {
    uploadGen.current += 1;
    setUpload((current) => {
      if (current) URL.revokeObjectURL(current.preview);
      return null;
    });
  };
  const set = Boolean(image) || upload !== null;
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

  return (
    <div className="rounded-xl bg-subtle p-4">
      <p className="text-body-strong text-text-primary">{title}</p>
      <p className="mt-0.5 text-caption text-text-secondary">{description}</p>
      {below}
      {hideFile ? null : (
        <>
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
            <div
              className={`mt-3 rounded-md border bg-surface p-2.5 ${over ? "border-[var(--ds-color-status-info-fill)]" : "border-border"}`}
              {...drop}
            >
              <div className="flex min-h-[50px] items-center gap-1.5 rounded-md bg-subtle px-2 py-2">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  {(upload?.preview ?? thumb) ? (
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center bg-surface p-1"
                      style={{ borderRadius: "var(--ds-radius-avatar)" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- the uploaded mark, same role as an attachment thumbnail */}
                      <img
                        src={upload?.preview ?? thumb ?? ""}
                        alt=""
                        className="h-full w-full object-contain"
                      />
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span
                      className="block truncate text-body-sm-medium text-text-primary"
                      title={upload?.name ?? fileName ?? undefined}
                    >
                      {upload?.name ?? fileName ?? "Uploaded Image"}
                    </span>
                    <span className="block truncate tabular-nums text-caption text-text-tertiary">
                      {typeof (upload?.bytes ?? knownBytes) === "number" ? (
                        <>
                          {formatFileSize(
                            (upload?.bytes ?? knownBytes) as number,
                          )}
                          <span aria-hidden> • </span>
                        </>
                      ) : null}
                      {upload ? (
                        `${Math.round(upload.progress)}%`
                      ) : (
                        <span className="text-success">Uploaded</span>
                      )}
                    </span>
                    {upload ? (
                      <span className="mt-1 block">
                        <Meter value={upload.progress} tone="success" ariaLabel={`Uploading ${upload.name}`} />
                      </span>
                    ) : null}
                  </span>
                </div>
                {upload ? null : (
                  <Tooltip title={`Replace ${title.toLowerCase()}`}>
                    <button
                      type="button"
                      onClick={() => input.current?.click()}
                      aria-label={`Replace ${title.toLowerCase()}`}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-sm text-icon-subtle transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                    >
                      <AutorenewOutlined sx={{ fontSize: 16 }} />
                    </button>
                  </Tooltip>
                )}
                <Tooltip
                  title={
                    upload
                      ? `Cancel ${upload.name}`
                      : `Remove ${title.toLowerCase()}`
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      upload ? cancelUpload() : onPick(null, null, null)
                    }
                    aria-label={
                      upload
                        ? `Cancel ${upload.name}`
                        : `Remove ${title.toLowerCase()}`
                    }
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-sm text-icon-subtle transition-colors hover:bg-surface-hover hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                  >
                    <DeleteOutlineOutlined sx={{ fontSize: 16 }} />
                  </button>
                </Tooltip>
              </div>
            </div>
          ) : (
            <div
              className={`mt-3 flex min-h-[72px] items-center justify-center gap-2 rounded-md border bg-surface px-3 ${over ? "border-[var(--ds-color-status-info-fill)]" : "border-border"}`}
              {...drop}
            >
              <AttachFileOutlined
                sx={{ fontSize: 18 }}
                className={over ? "text-info" : "text-icon-subtle"}
                aria-hidden
              />
              <span
                className={`text-body-sm ${over ? "text-info" : "text-text-primary"}`}
              >
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  className={`text-body-sm-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle ${over ? "text-info" : "text-text-link"}`}
                >
                  {over ? "Drop Here" : "Attach"}
                </button>
                {over ? " to attach" : " or drag and drop file"}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
