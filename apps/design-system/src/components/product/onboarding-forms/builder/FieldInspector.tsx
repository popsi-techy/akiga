"use client";

import * as React from "react";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import DragIndicator from "@mui/icons-material/DragIndicator";
import {
  Button,
  Checkbox,
  Input,
  SegmentedControl,
  Select,
  SettingsRow,
  Switch,
  Tooltip,
} from "@ds/components";
import {
  FORM_FIELD_TYPES,
  fieldTypeLabel,
  hasOptions,
  hasPlaceholder,
  isFullWidth,
  type DateRule,
  type SectionIcon,
  type FileKind,
  type FormField,
  type FormFieldType,
} from "@/data/onboarding-forms";
import { FieldTypeIcon } from "./fieldMeta";
import { SECTION_ICONS, SectionIconGlyph } from "../FormSections";

const num = (v: string): number | undefined =>
  v.trim() === "" || Number.isNaN(Number(v)) ? undefined : Number(v);

/**
 * The options of a dropdown, multi-select or radio group, edited in place: type, Enter for the
 * next one, Backspace on an empty one to remove it, drag the handle to reorder.
 */
function OptionsEditor({
  options,
  onChange,
}: {
  options: string[];
  onChange: (next: string[]) => void;
}) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  const [focusAt, setFocusAt] = React.useState<number | null>(null);
  const [dragFrom, setDragFrom] = React.useState<number | null>(null);
  const [overAt, setOverAt] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (focusAt === null) return;
    refs.current[focusAt]?.focus();
    setFocusAt(null);
  }, [focusAt, options.length]);

  const seen = new Map<string, number>();
  options.forEach((o) => {
    const k = o.trim().toLowerCase();
    if (k) seen.set(k, (seen.get(k) ?? 0) + 1);
  });

  const set = (i: number, v: string) =>
    onChange(options.map((o, j) => (j === i ? v : o)));
  const insertAfter = (i: number) => {
    const next = [...options];
    next.splice(i + 1, 0, "");
    onChange(next);
    setFocusAt(i + 1);
  };
  const remove = (i: number) => {
    onChange(options.filter((_, j) => j !== i));
    setFocusAt(Math.max(0, i - 1));
  };
  const reorder = (from: number, to: number) => {
    if (from === to) return;
    const next = [...options];
    const [x] = next.splice(from, 1);
    next.splice(to > from ? to - 1 : to, 0, x);
    onChange(next);
  };

  return (
    <div>
      <p className="mb-1.5 text-body-sm-strong text-text-primary">
        Options
        <span aria-hidden className="ml-0.5 text-danger">
          *
        </span>
      </p>
      <ul className="flex flex-col gap-1">
        {options.map((o, i) => {
          const dup = o.trim() && (seen.get(o.trim().toLowerCase()) ?? 0) > 1;
          return (
            <li
              key={i}
              onDragOver={(e) => {
                if (dragFrom === null) return;
                e.preventDefault();
                const r = e.currentTarget.getBoundingClientRect();
                setOverAt(e.clientY > r.top + r.height / 2 ? i + 1 : i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null && overAt !== null)
                  reorder(dragFrom, overAt);
                setDragFrom(null);
                setOverAt(null);
              }}
              className={`relative flex items-center gap-1 ${dragFrom === i ? "opacity-40" : ""}`}
            >
              {overAt === i && dragFrom !== null ? (
                <span
                  aria-hidden
                  className="absolute -top-[3px] left-6 right-8 h-0.5 rounded-full bg-brand"
                />
              ) : null}
              {overAt === i + 1 &&
              i === options.length - 1 &&
              dragFrom !== null ? (
                <span
                  aria-hidden
                  className="absolute -bottom-[3px] left-6 right-8 h-0.5 rounded-full bg-brand"
                />
              ) : null}
              <span
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", o);
                  setDragFrom(i);
                }}
                onDragEnd={() => {
                  setDragFrom(null);
                  setOverAt(null);
                }}
                aria-hidden
                className="grid h-8 w-5 shrink-0 cursor-grab place-items-center text-icon-subtle active:cursor-grabbing"
              >
                <DragIndicator sx={{ fontSize: 16 }} />
              </span>
              <input
                ref={(el) => {
                  refs.current[i] = el;
                }}
                value={o}
                aria-label={`Option ${i + 1}`}
                placeholder={`Option ${i + 1}`}
                onChange={(e) => set(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    insertAfter(i);
                  } else if (
                    e.key === "Backspace" &&
                    !o &&
                    options.length > 1
                  ) {
                    e.preventDefault();
                    remove(i);
                  }
                }}
                onPaste={(e) => {
                  // A pasted list becomes one option per line.
                  const text = e.clipboardData.getData("text");
                  if (!text.includes("\n")) return;
                  e.preventDefault();
                  const lines = text
                    .split(/\r?\n/)
                    .map((l) => l.trim())
                    .filter(Boolean);
                  const next = [...options];
                  next.splice(i, o ? 1 : 1, ...(o ? [o, ...lines] : lines));
                  onChange(next);
                }}
                className={`h-8 min-w-0 flex-1 rounded-md bg-surface px-2.5 text-body-sm text-text-primary outline-none ring-1 transition-shadow placeholder:text-text-disabled focus:ring-2 ${
                  dup
                    ? "ring-[var(--ds-color-status-danger-border)] focus:ring-danger"
                    : "ring-border hover:ring-border-strong focus:ring-brand"
                }`}
              />
              <Tooltip title="Remove Option">
                <button
                  type="button"
                  aria-label={`Remove ${o || `option ${i + 1}`}`}
                  disabled={options.length <= 1}
                  onClick={() => remove(i)}
                  className="grid h-8 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover disabled:opacity-40"
                >
                  <CloseOutlined sx={{ fontSize: 16 }} />
                </button>
              </Tooltip>
            </li>
          );
        })}
      </ul>
      {[...seen.values()].some((n) => n > 1) ? (
        <p role="alert" className="mt-1.5 text-caption text-danger">
          Two options are the same. Requesters could not tell them apart.
        </p>
      ) : null}
      <div className="mt-2 flex items-center justify-between">
        <Button
          variant="tertiary"
          size="sm"
          startIcon={<AddOutlined />}
          onClick={() => insertAfter(options.length - 1)}
        >
          Add Option
        </Button>
        <span className="text-caption text-text-tertiary">
          Enter adds the next one. Paste a list to add many.
        </span>
      </div>
    </div>
  );
}

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-border-subtle px-5 py-4">
      <h3 className="mb-3 text-overline uppercase text-text-tertiary">
        {title}
      </h3>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

const FILE_KINDS: { value: FileKind; label: string }[] = [
  { value: "pdf", label: "PDF" },
  { value: "word", label: "Word" },
  { value: "image", label: "Image" },
];

/**
 * The selected field's settings, beside the form rather than instead of it. Only what applies to
 * the field's type shows: options for a list, lengths for text, a range for a number.
 */
export function FieldInspector({
  field,
  autoFocusLabel,
  onChange,
  onClose,
  onDuplicate,
  onRemove,
}: {
  field: FormField;
  /** A field just added: put the cursor in its label so typing names it. */
  autoFocusLabel: boolean;
  onChange: (patch: Partial<FormField>) => void;
  onClose: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const labelRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (!autoFocusLabel) return;
    const t = window.setTimeout(() => {
      labelRef.current?.focus();
      labelRef.current?.select();
    }, 60);
    return () => window.clearTimeout(t);
  }, [autoFocusLabel, field.id]);

  const changeType = (type: FormFieldType) => {
    const patch: Partial<FormField> = { type };
    if (hasOptions(type) && !(field.options ?? []).length)
      patch.options = ["Option 1", "Option 2"];
    if (!hasOptions(type)) patch.options = undefined;
    if (!hasPlaceholder(type)) patch.placeholder = undefined;
    if (type !== "text" && type !== "long-text")
      Object.assign(patch, { minLength: undefined, maxLength: undefined });
    if (type !== "number")
      Object.assign(patch, { min: undefined, max: undefined });
    if (type === "file" && !field.fileKinds)
      Object.assign(patch, {
        fileKinds: ["pdf", "word", "image"],
        maxFiles: 1,
      });
    onChange(patch);
  };

  const isText = field.type === "text" || field.type === "long-text";
  const isDate = field.type === "date" || field.type === "date-range";
  // A section is a heading, not a question: only its words can change.
  const section = field.type === "section";

  return (
    <aside
      aria-label="Field Settings"
      className="flex w-[340px] shrink-0 flex-col border-l border-border bg-surface"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-3 border-b border-border px-5 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand">
          <FieldTypeIcon type={field.type} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body-strong text-text-primary">
            {field.label.trim() ||
              (section ? "Untitled Section" : "Untitled Field")}
          </p>
          <p className="text-caption text-text-tertiary">
            {fieldTypeLabel(field.type)}
          </p>
        </div>
        <Tooltip title="Close (Esc)">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Field Settings"
            className="grid h-8 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover"
          >
            <CloseOutlined sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
      </div>

      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-4 px-5 py-4">
          <Input
            inputRef={labelRef}
            label={
              section
                ? "Heading"
                : field.type === "checkbox"
                  ? "Statement"
                  : "Label"
            }
            required
            placeholder={
              section
                ? "Enter a heading e.g. Engagement"
                : field.type === "checkbox"
                  ? "Enter what they agree to e.g. I have read the vendor code of conduct"
                  : "Enter a label e.g. PO Number"
            }
            value={field.label}
            error={
              !field.label.trim()
                ? section
                  ? "Enter a heading."
                  : "Enter a label."
                : undefined
            }
            onChange={(e) => onChange({ label: e.target.value })}
          />
          {section ? null : (
            <Select
              label="Field Type"
              options={FORM_FIELD_TYPES.filter(
                (t) => t.value !== "section",
              ).map((t) => ({
                value: t.value,
                label: t.label,
                group: t.group,
                icon: <FieldTypeIcon type={t.value} size={16} />,
              }))}
              value={field.type}
              onChange={(v) => changeType(v as FormFieldType)}
              fullWidth
            />
          )}
          {hasOptions(field.type) ? (
            <OptionsEditor
              options={field.options?.length ? field.options : [""]}
              onChange={(options) => onChange({ options })}
            />
          ) : null}
          {hasPlaceholder(field.type) ? (
            <Input
              label="Example"
              placeholder="Enter an example e.g. PO-48213"
              hint="Shown inside the empty field, after “Enter …”."
              value={field.placeholder ?? ""}
              onChange={(e) => onChange({ placeholder: e.target.value })}
            />
          ) : null}
          {section ? (
            <Select
              label="Icon"
              options={(Object.keys(SECTION_ICONS) as SectionIcon[]).map((k) => ({
                value: k,
                label: SECTION_ICONS[k].label,
                icon: <SectionIconGlyph icon={k} size={16} />,
              }))}
              value={field.icon ?? "details"}
              onChange={(v) => onChange({ icon: v as SectionIcon })}
              hint="Shown beside the heading, like Person and Access in the request."
              fullWidth
            />
          ) : null}
          <Input
            label={section ? "Hint" : "Help Text"}
            placeholder={
              section
                ? "Enter a hint e.g. Ask the staffing agency for these"
                : "Enter a hint e.g. Ask the staffing agency for it"
            }
            hint={
              section
                ? "Shown from an info icon beside the heading. The fields below it, up to the next section, belong to it."
                : "Shown under the field, to tell requesters what to enter or where to find it."
            }
            multiline
            minRows={2}
            value={field.helpText ?? ""}
            onChange={(e) => onChange({ helpText: e.target.value })}
          />
        </div>

        {section ? null : (
          <>
            <Group title="Answer">
              <SettingsRow
                title="Required"
                description="Requesters cannot send the request without it."
              >
                <Switch
                  checked={field.required}
                  onChange={(_, on) => onChange({ required: on })}
                  inputProps={{ "aria-label": "Required" }}
                />
              </SettingsRow>
              {isText ? (
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Shortest"
                    type="number"
                    placeholder="e.g. 2"
                    value={field.minLength?.toString() ?? ""}
                    onChange={(e) =>
                      onChange({ minLength: num(e.target.value) })
                    }
                    endAdornment={
                      <span className="text-caption text-text-tertiary">
                        chars
                      </span>
                    }
                  />
                  <Input
                    label="Longest"
                    type="number"
                    placeholder="e.g. 120"
                    value={field.maxLength?.toString() ?? ""}
                    error={
                      field.minLength != null &&
                      field.maxLength != null &&
                      field.minLength > field.maxLength
                        ? "Below the shortest."
                        : undefined
                    }
                    onChange={(e) =>
                      onChange({ maxLength: num(e.target.value) })
                    }
                    endAdornment={
                      <span className="text-caption text-text-tertiary">
                        chars
                      </span>
                    }
                  />
                </div>
              ) : null}
              {field.type === "number" ? (
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Lowest"
                    type="number"
                    placeholder="e.g. 0"
                    value={field.min?.toString() ?? ""}
                    onChange={(e) => onChange({ min: num(e.target.value) })}
                  />
                  <Input
                    label="Highest"
                    type="number"
                    placeholder="e.g. 160"
                    value={field.max?.toString() ?? ""}
                    error={
                      field.min != null &&
                      field.max != null &&
                      field.min > field.max
                        ? "Below the lowest."
                        : undefined
                    }
                    onChange={(e) => onChange({ max: num(e.target.value) })}
                  />
                </div>
              ) : null}
              {isDate ? (
                <Select
                  label="Days Allowed"
                  options={[
                    { value: "any", label: "Any Day" },
                    {
                      value: "future",
                      label: "Today or Later",
                      description: "For start dates and deadlines",
                    },
                    {
                      value: "past",
                      label: "Today or Earlier",
                      description: "For dates of birth and past events",
                    },
                  ]}
                  value={field.dateRule ?? "any"}
                  onChange={(v) => onChange({ dateRule: v as DateRule })}
                  fullWidth
                />
              ) : null}
              {field.type === "file" ? (
                <>
                  <div>
                    <p className="mb-1.5 text-body-sm-strong text-text-primary">
                      File Types
                    </p>
                    <div className="flex flex-wrap gap-x-5 gap-y-2">
                      {FILE_KINDS.map((k) => {
                        const kinds = field.fileKinds ?? [];
                        const on = kinds.includes(k.value);
                        return (
                          <Checkbox
                            key={k.value}
                            label={k.label}
                            checked={on}
                            disabled={on && kinds.length === 1}
                            onChange={(next) =>
                              onChange({
                                fileKinds: next
                                  ? [...kinds, k.value]
                                  : kinds.filter((x) => x !== k.value),
                              })
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                  <Select
                    label="Files Allowed"
                    options={[1, 3, 5, 10].map((n) => ({
                      value: String(n),
                      label: n === 1 ? "One File" : `Up to ${n} Files`,
                    }))}
                    value={String(field.maxFiles ?? 1)}
                    onChange={(v) => onChange({ maxFiles: Number(v) })}
                    fullWidth
                  />
                </>
              ) : null}
            </Group>

            <Group title="Layout">
              <div>
                <p className="mb-1.5 text-body-sm-strong text-text-primary">
                  Width
                </p>
                <SegmentedControl
                  variant="compact"
                  ariaLabel="Width"
                  value={isFullWidth(field) ? "full" : "half"}
                  onChange={(v) => onChange({ width: v as "half" | "full" })}
                  options={[
                    { value: "half", label: "Half Row" },
                    { value: "full", label: "Full Row" },
                  ]}
                />
              </div>
            </Group>
          </>
        )}

        <p className="px-5 pb-4 text-caption text-text-tertiary">
          Changing or removing a field never changes a submitted request. It
          keeps the version it was sent on.
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3">
        <Button
          variant="tertiary"
          size="sm"
          startIcon={<ContentCopyOutlined />}
          onClick={onDuplicate}
        >
          Duplicate
        </Button>
        <Button
          variant="tertiary"
          size="sm"
          startIcon={<DeleteOutline />}
          onClick={onRemove}
        >
          {section ? "Remove Section" : "Remove Field"}
        </Button>
      </div>
    </aside>
  );
}
