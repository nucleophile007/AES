"use client";

import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GPA_SCALES, GpaEntry, GpaScale, validateGpaInput } from "@/lib/college-prep-dossier";

export const newRowId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const controlClass =
  "flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

export function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs font-medium text-slate-600">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </Label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-red-600">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

type BaseProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string | null;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
};

export function TextField({
  type = "text",
  maxLength,
  inputMode,
  ...props
}: BaseProps & { type?: "text" | "date" | "tel" | "url" | "email"; maxLength?: number; inputMode?: "numeric" | "decimal" | "tel" }) {
  return (
    <FieldShell {...props}>
      <Input
        id={props.id}
        type={type}
        value={props.value}
        maxLength={maxLength}
        inputMode={inputMode}
        disabled={props.disabled}
        placeholder={props.placeholder}
        aria-invalid={Boolean(props.error)}
        onChange={(event) => props.onChange(event.target.value)}
        className={cn("h-9 text-sm", props.error && "border-red-300 focus-visible:ring-red-300")}
      />
    </FieldShell>
  );
}

export function TextAreaField({ maxLength, rows = 3, ...props }: BaseProps & { maxLength?: number; rows?: number }) {
  return (
    <FieldShell {...props}>
      <Textarea
        id={props.id}
        rows={rows}
        value={props.value}
        maxLength={maxLength}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
        className="text-sm"
      />
    </FieldShell>
  );
}

export function SelectField({
  options,
  ...props
}: BaseProps & { options: ReadonlyArray<string | { value: string; label: string }> }) {
  return (
    <FieldShell {...props}>
      <select
        id={props.id}
        className={cn(controlClass, props.error && "border-red-300")}
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => props.onChange(event.target.value)}
      >
        <option value="">Select…</option>
        {options.map((option) => {
          const value = typeof option === "string" ? option : option.value;
          const label = typeof option === "string" ? option : option.label;
          return (
            <option key={value} value={value}>
              {label}
            </option>
          );
        })}
      </select>
    </FieldShell>
  );
}

/** GPA value + scale (out of 4, out of 5, or percentage). */
export function GpaField({
  id,
  label,
  value,
  onChange,
  required,
  hint,
}: {
  id: string;
  label: string;
  value: GpaEntry;
  onChange: (value: GpaEntry) => void;
  required?: boolean;
  hint?: string;
}) {
  const error = validateGpaInput(value.value, value.scale);
  return (
    <FieldShell id={id} label={label} required={required} error={error} hint={hint}>
      <div className="flex gap-2">
        <Input
          id={id}
          inputMode="decimal"
          value={value.value}
          placeholder={value.scale === "100" ? "e.g. 92.5" : "e.g. 3.85"}
          aria-invalid={Boolean(error)}
          onChange={(event) => onChange({ ...value, value: event.target.value })}
          className={cn("h-9 w-28 shrink-0 text-sm", error && "border-red-300")}
        />
        <select
          aria-label={`${label} scale`}
          className={cn(controlClass, "min-w-0")}
          value={value.scale}
          onChange={(event) => onChange({ ...value, scale: event.target.value as GpaScale | "" })}
        >
          <option value="">Scale…</option>
          {GPA_SCALES.map((scale) => (
            <option key={scale.value} value={scale.value}>
              {scale.label}
            </option>
          ))}
        </select>
      </div>
    </FieldShell>
  );
}

export function SubSection({ title, description, children, action }: { title: string; description?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Editable table: desktop shows a real table; on phones each row becomes a stacked card.
// ---------------------------------------------------------------------------

export type TableColumn<Row> = {
  key: keyof Row & string;
  label: string;
  width?: string;
  type?: "text" | "date" | "select" | "number";
  options?: ReadonlyArray<string | { value: string; label: string }>;
  placeholder?: string;
  maxLength?: number;
  readOnly?: boolean;
  /** Return an error message for this cell, or null. */
  validate?: (value: string, row: Row) => string | null;
};

export function EditableTable<Row extends { id: string }>({
  idPrefix,
  rows,
  columns,
  onChange,
  createRow,
  addLabel,
  limit,
  emptyText = "Nothing added yet.",
}: {
  idPrefix: string;
  rows: Row[];
  columns: TableColumn<Row>[];
  onChange: (rows: Row[]) => void;
  createRow: () => Row;
  addLabel: string;
  limit: number;
  emptyText?: string;
}) {
  const update = (id: string, key: string, value: string) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, [key]: value } : row)));
  const remove = (id: string) => onChange(rows.filter((row) => row.id !== id));
  const atLimit = rows.length >= limit;

  const renderControl = (row: Row, column: TableColumn<Row>, rowIndex: number, compact: boolean) => {
    const value = String(row[column.key] ?? "");
    const error = column.validate?.(value, row) ?? null;
    const controlId = `${idPrefix}-${row.id}-${column.key}`;
    const ariaLabel = `${column.label}, row ${rowIndex + 1}`;
    const control =
      column.type === "select" ? (
        <select
          id={controlId}
          aria-label={ariaLabel}
          className={cn(controlClass, "h-8 px-2", error && "border-red-300")}
          value={value}
          onChange={(event) => update(row.id, column.key, event.target.value)}
        >
          <option value="">—</option>
          {column.options?.map((option) => {
            const v = typeof option === "string" ? option : option.value;
            const l = typeof option === "string" ? option : option.label;
            return (
              <option key={v} value={v}>
                {l}
              </option>
            );
          })}
        </select>
      ) : (
        <Input
          id={controlId}
          aria-label={ariaLabel}
          type={column.type === "date" ? "date" : "text"}
          inputMode={column.type === "number" ? "decimal" : undefined}
          value={value}
          readOnly={column.readOnly}
          tabIndex={column.readOnly ? -1 : undefined}
          maxLength={column.maxLength}
          placeholder={column.placeholder}
          aria-invalid={Boolean(error)}
          onChange={(event) => update(row.id, column.key, event.target.value)}
          className={cn("h-8 px-2 text-sm", column.readOnly && "bg-slate-50 text-slate-600", error && "border-red-300")}
        />
      );
    return (
      <div className="min-w-0">
        {compact && <p className="mb-1 text-[11px] font-medium text-slate-500">{column.label}</p>}
        {control}
        {error && <p className="mt-0.5 text-[10px] font-medium leading-tight text-red-600">{error}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center text-sm text-slate-500">{emptyText}</p>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 md:block">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {columns.map((column) => (
                    <th key={column.key} scope="col" style={{ width: column.width }} className="px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {column.label}
                    </th>
                  ))}
                  <th scope="col" className="w-10 px-2 py-2">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={row.id} className="border-t border-slate-100 align-top">
                    {columns.map((column) => (
                      <td key={column.key} className="px-2 py-1.5">
                        {renderControl(row, column, rowIndex, false)}
                      </td>
                    ))}
                    <td className="px-1 py-1.5">
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-400 hover:text-red-600" onClick={() => remove(row.id)} aria-label={`Remove row ${rowIndex + 1}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone cards */}
          <div className="space-y-2 md:hidden">
            {rows.map((row, rowIndex) => (
              <div key={row.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">#{rowIndex + 1}</span>
                  <Button variant="ghost" size="sm" className="h-7 px-2 text-slate-400 hover:text-red-600" onClick={() => remove(row.id)} aria-label={`Remove row ${rowIndex + 1}`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {columns.map((column) => (
                    <div key={column.key} className={cn(columns.length % 2 === 1 && column === columns[0] && "col-span-2")}>
                      {renderControl(row, column, rowIndex, true)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      <Button variant="outline" size="sm" disabled={atLimit} onClick={() => onChange([...rows, createRow()])}>
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        {atLimit ? `Limit of ${limit} reached` : addLabel}
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Validators for inline errors (the server also enforces these)
// ---------------------------------------------------------------------------

export function rangeError(value: string, min: number, max: number, opts: { integer?: boolean } = {}): string | null {
  const v = value.trim();
  if (!v) return null;
  if (!/^\d+(\.\d+)?$/.test(v)) return "Numbers only";
  const n = Number(v);
  if (opts.integer && !Number.isInteger(n)) return "Whole number";
  if (n < min || n > max) return `${min}–${max}`;
  return null;
}

// ---------------------------------------------------------------------------
// Card list: for rows with long text fields (activities, research projects).
// ---------------------------------------------------------------------------

export function CardList<Row extends { id: string }>({
  rows,
  onChange,
  createRow,
  addLabel,
  limit,
  itemLabel,
  renderRow,
  emptyText = "Nothing added yet.",
}: {
  rows: Row[];
  onChange: (rows: Row[]) => void;
  createRow: () => Row;
  addLabel: string;
  limit: number;
  itemLabel: (row: Row, index: number) => string;
  renderRow: (row: Row, update: (patch: Partial<Row>) => void, index: number) => React.ReactNode;
  emptyText?: string;
}) {
  const atLimit = rows.length >= limit;
  return (
    <div className="space-y-3">
      {rows.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center text-sm text-slate-500">{emptyText}</p>
      )}
      {rows.map((row, index) => (
        <div key={row.id} className="rounded-lg border border-slate-200 bg-slate-50/40 p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-sm font-semibold text-slate-800">{itemLabel(row, index)}</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2 text-slate-400 hover:text-red-600"
              onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
              aria-label={`Remove ${itemLabel(row, index)}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
          {renderRow(row, (patch) => onChange(rows.map((r) => (r.id === row.id ? { ...r, ...patch } : r))), index)}
        </div>
      ))}
      <Button variant="outline" size="sm" disabled={atLimit} onClick={() => onChange([...rows, createRow()])}>
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        {atLimit ? `Limit of ${limit} reached` : addLabel}
      </Button>
    </div>
  );
}
