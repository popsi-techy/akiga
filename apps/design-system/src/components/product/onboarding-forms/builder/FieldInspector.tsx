"use client";

import * as React from "react";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import DragIndicator from "@mui/icons-material/DragIndicator";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import FormatListBulletedOutlined from "@mui/icons-material/FormatListBulletedOutlined";
import {
  Button,
  Checkbox,
  Input,
  Modal,
  SegmentedControl,
  Select,
  SettingsRow,
  SettingsStack,
  Switch,
  TextAction,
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

/** Past this many options the list scrolls in a fixed box and gets a search. */
const LONG_LIST = 8;

/**
 * The options of a dropdown, multi-select or radio group, edited in place: type, Enter for the
 * next one, Backspace on an empty one to remove it, drag the handle to reorder. It scales to
 * hundreds: past a handful the list scrolls in a fixed box with a search over it, and Edit as
 * List opens every option as plain text, one per line, to paste, sort or rework in bulk.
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
  const [query, setQuery] = React.useState("");
  const [bulk, setBulk] = React.useState<string | null>(null);
  const long = options.length > LONG_LIST;
  const q = long ? query.trim().toLowerCase() : "";
  // Original positions, so editing a filtered row edits the right option.
  const shown = options.map((o, i) => ({ o, i })).filter(({ o }) => !q || o.toLowerCase().includes(q));
  const bulkLines = (bulk ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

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
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="text-body-sm-strong text-text-primary">
          Options
          <span aria-hidden className="ml-0.5 text-danger">
            *
          </span>
          {long ? <span className="ml-1.5 text-caption tabular-nums text-text-tertiary">{options.length}</span> : null}
        </p>
        <TextAction size="caption" onClick={() => setBulk(options.filter((o) => o.trim()).join("\n"))}>
          Edit as List
        </TextAction>
      </div>
      {long ? (
        <div className="mb-2">
          <Input
            size="sm"
            aria-label="Search options"
            placeholder="Search options"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 16 }} />}
          />
        </div>
      ) : null}
      <ul className={`flex flex-col gap-1 ${long ? "ds-scroll max-h-[264px] overflow-y-auto pr-1" : ""}`}>
        {q && !shown.length ? (
          <li className="py-2 text-caption text-text-secondary">No option matches “{query.trim()}”.</li>
        ) : null}
        {shown.map(({ o, i }) => {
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
                draggable={!q}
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
          onClick={() => {
            setQuery("");
            insertAfter(options.length - 1);
          }}
        >
          Add Option
        </Button>
        <span className="text-caption text-text-tertiary">
          Enter adds the next one.
        </span>
      </div>

      <Modal
        open={bulk !== null}
        onClose={() => setBulk(null)}
        icon={<FormatListBulletedOutlined sx={{ fontSize: 22 }} />}
        title="Edit Options as List"
        subtitle="One option per line. Paste from a spreadsheet to add many at once."
        width={520}
        footer={
          <>
            <Button variant="secondary" onClick={() => setBulk(null)}>
              Cancel
            </Button>
            <Button
              disabled={!bulkLines.length}
              onClick={() => {
                onChange(bulkLines.filter((l, i) => bulkLines.findIndex((x) => x.toLowerCase() === l.toLowerCase()) === i));
                setQuery("");
                setBulk(null);
              }}
            >
              Apply {bulkLines.length} {bulkLines.length === 1 ? "Option" : "Options"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <Input
            aria-label="Options, one per line"
            multiline
            minRows={12}
            maxRows={18}
            placeholder={"Pune\nBengaluru\nRemote"}
            value={bulk ?? ""}
            onChange={(e) => setBulk(e.target.value)}
          />
          <div className="flex items-center justify-between">
            <span className="text-caption text-text-secondary">
              {bulkLines.length} {bulkLines.length === 1 ? "option" : "options"}
              {new Set(bulkLines.map((l) => l.toLowerCase())).size < bulkLines.length ? ". Repeated lines are kept once." : ""}
            </span>
            <TextAction
              size="caption"
              onClick={() => setBulk([...bulkLines].sort((a, b) => a.localeCompare(b)).join("\n"))}
            >
              Sort A to Z
            </TextAction>
          </div>
        </div>
      </Modal>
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

  // Help text is opt-in: a switch first, the text box only once it is on.
  const [helpOn, setHelpOn] = React.useState(Boolean(field.helpText));
  React.useEffect(() => setHelpOn(Boolean(field.helpText)), [field.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
          {section ? (
            <Input
              label="Hint"
              placeholder="Enter a hint e.g. Ask the staffing agency for these"
              hint="Shown from an info icon beside the heading. The fields below it, up to the next section, belong to it."
              multiline
              minRows={2}
              value={field.helpText ?? ""}
              onChange={(e) => onChange({ helpText: e.target.value })}
            />
          ) : (
            <SettingsStack>
              <SettingsRow
                surface="subtle"
                title="Help Text"
                description="Shown from an info icon beside the label."
                nested={
                  helpOn ? (
                    <Input
                      aria-label="Help text"
                      placeholder="Enter a hint e.g. Ask the staffing agency for it"
                      multiline
                      minRows={2}
                      value={field.helpText ?? ""}
                      onChange={(e) => onChange({ helpText: e.target.value })}
                    />
                  ) : null
                }
              >
                <Switch
                  checked={helpOn}
                  onChange={(_, on) => {
                    setHelpOn(on);
                    if (!on) onChange({ helpText: undefined });
                  }}
                  inputProps={{ "aria-label": "Help text" }}
                />
              </SettingsRow>
            </SettingsStack>
          )}
        </div>

        {section ? null : (
          <>
            <Group title="Answer">
              <SettingsStack>
                <SettingsRow
                  surface="subtle"
                  title="Required"
                  description="Requesters cannot send the request without it."
                >
                  <Switch
                    checked={field.required}
                    onChange={(_, on) => onChange({ required: on })}
                    inputProps={{ "aria-label": "Required" }}
                  />
                </SettingsRow>
              </SettingsStack>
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
