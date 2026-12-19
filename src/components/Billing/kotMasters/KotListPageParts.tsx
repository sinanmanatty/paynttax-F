import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, FileText, Filter, X } from "lucide-react";

import type { Column } from "../NormalTable";
import Select from "../../common/Select";
import { backdropDismiss } from "../../../utils/backdropDismiss";
import { currencyMark, formatMoney } from "../../../utils/currency";

type PageShellProps = {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
};

type SelectOption = {
  label: string;
  value: string;
};

type MergeKotRow = {
  id: number;
  kot_no: string;
  kot_date: string;
  status: string;
  order_type?: string | null;
  employee_name?: string | null;
  table_no?: string | null;
  grand_total: number;
  merged?: boolean;
};

type MergeKOTModalProps = {
  open: boolean;
  rows: MergeKotRow[];
  onClose: () => void;
  onMerge: (selectedIds: number[]) => void | Promise<void>;
};

type KotSelectProps = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  widthClassName?: string;
  activeBorder?: boolean;
};

type KotCheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

type FilterActionsProps = {
  onShow: () => void;
  onClear: () => void;
  extraAction?: ReactNode;
};

type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

// Extends the shared Column<T> (NormalTable.tsx) with per-column width and
// text-alignment — added so header cells can be sized to their actual
// content instead of splitting the row evenly under `table-fixed`, and so
// a header's alignment always matches its own column's cell content
// (previously every header was left-aligned by default even for columns
// whose cell content centered itself, e.g. Status badges / Net Amount —
// header and data visually didn't line up).
export type KotColumn<T> = Column<T> & {
  widthClassName?: string;
  align?: "left" | "center" | "right";
};

type DataTableProps<T> = {
  columns: KotColumn<T>[];
  rows: T[];
  renderActions?: (row: T) => ReactNode;
  renderExpandedRow?: (row: T) => ReactNode;
  minHeightClassName?: string;
  emptyState?: ReactNode;
};

const ALIGN_CLASS: Record<"left" | "center" | "right", string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

export function KotListPageShell({
  title,
  description,
  actions,
  children,
  contentClassName = "p-4",
}: PageShellProps) {
  return (
    <div className="space-y-3">
      <section className="min-h-[calc(100vh-100px)] overflow-hidden rounded-xl bg-white shadow">
        <header className="flex items-start justify-between border-b border-slate-200 px-4 py-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          </div>

          {actions && <div className="flex items-center gap-3">{actions}</div>}
        </header>

        <div className={contentClassName}>{children}</div>
      </section>
    </div>
  );
}

export function KotSelect({
  label,
  value,
  options,
  onChange,
  widthClassName = "w-[170px]",
  activeBorder = false,
}: KotSelectProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-900">
        {label}
      </span>
      <Select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`h-9 ${widthClassName} rounded-md border bg-white px-3 text-sm text-slate-900 outline-none ${
          activeBorder ? "border-[#0072bc]" : "border-slate-300"
        }`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

export function KotCheckbox({ label, checked, onChange }: KotCheckboxProps) {
  return (
    <label className="flex h-9 items-center gap-2 text-sm text-slate-900">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-[#0072bc]"
      />
      {label}
    </label>
  );
}

export function KotFilterActions({
  onShow,
  onClear,
  extraAction,
}: FilterActionsProps) {
  return (
    <div className="ml-auto flex items-center gap-2">
      <button
        type="button"
        onClick={onShow}
        className="flex min-h-11 items-center gap-2 rounded-md bg-[#087bc1] px-4 text-sm font-semibold text-white"
      >
        <Filter size={16} fill="currentColor" />
        Show
      </button>
      <button
        type="button"
        onClick={onClear}
        className="min-h-11 rounded-md border border-[#8ebce1] bg-white px-5 text-sm font-semibold text-[#006fba]"
      >
        Clear
      </button>
      {extraAction}
    </div>
  );
}

export function KotDataTable<T extends { id: number }>({
  columns,
  rows,
  renderActions,
  renderExpandedRow,
  minHeightClassName = "min-h-[120px]",
  emptyState,
}: DataTableProps<T>) {
  return (
    <div className={minHeightClassName}>
      <div className="overflow-x-auto">
      <table className="rt-cards w-full min-w-[640px] table-fixed text-left text-xs">
        <thead className="bg-slate-50 font-semibold text-slate-500">
          <tr className="border-b border-slate-200">
            {columns.map((column) => (
              <th
                key={String(column.key)}
                className={`px-4 py-3 ${column.widthClassName ?? ""} ${
                  ALIGN_CLASS[column.align ?? "left"]
                }`}
              >
                {toTitleLabel(column.label)}
              </th>
            ))}
            {renderActions && (
              // Percentage width (2026-08-24, explicit user spec), not a
              // fixed 80px anymore — see the column-width comment in
              // KotListPage.tsx (kotColumns) for the full 8-column split
              // that sums to 100%. pr-4 in addition to the shared px-4 so
              // the icons never touch the table's right edge.
              <th className="w-[14%] px-4 py-3 pr-4 text-right">
                Actions
              </th>
            )}
          </tr>
        </thead>

        <tbody>
          {rows.length === 0 && emptyState ? (
            <tr>
              <td colSpan={columns.length + (renderActions ? 1 : 0)}>
                {emptyState}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const expandedRow = renderExpandedRow?.(row);

              return (
                <Fragment key={row.id}>
                  <tr className="border-b border-slate-100 text-xs text-slate-700">
                    {columns.map((column) => (
                      <td
                        key={String(column.key)}
                        className={`px-4 py-3 ${column.widthClassName ?? ""} ${
                          ALIGN_CLASS[column.align ?? "left"]
                        }`}
                      >
                        {column.render
                          ? column.render(row)
                          : String((row as any)[column.key as string] ?? "")}
                      </td>
                    ))}
                    {renderActions && (
                      <td className="w-[14%] px-4 py-3 pr-4 text-right">
                        {renderActions(row)}
                      </td>
                    )}
                  </tr>

                  {expandedRow && (
                    <tr>
                      <td colSpan={columns.length + (renderActions ? 1 : 0)}>
                        {expandedRow}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}

export function KotPagination({
  page,
  totalPages,
  onPageChange,
}: PaginationProps) {
  return (
    <div className="mt-3 flex items-center justify-end gap-5 pr-4 text-slate-400">
      <label className="relative">
        <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500">
          Items
        </span>
        <Select
          value={10}
          disabled
          className="h-9 w-16 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
        >
          <option>10</option>
        </Select>
      </label>

      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.max(1, page - 1))}
        className="inline-flex min-h-11 min-w-11 items-center justify-center disabled:opacity-40"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        className="inline-flex min-h-11 min-w-11 items-center justify-center disabled:opacity-40"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}

export function KotEmptyPlaceholder({ heightClassName = "min-h-[390px]" }) {
  return (
    <div className={`flex ${heightClassName} items-center justify-center`}>
      <div className="flex flex-col items-center justify-center gap-2">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
          <FileText className="text-gray-400" size={22} />
        </div>
        <p className="text-sm font-medium text-slate-800">No records found</p>
        <p className="text-center text-sm text-slate-400">
          There is no data to display at the moment
        </p>
      </div>
    </div>
  );
}

export function KotEmptyIllustration({ heightClassName = "min-h-[390px]" }) {
  return (
    <div className={`flex ${heightClassName} items-center justify-center`}>
      <div className="relative h-44 w-64">
        <div className="absolute left-10 top-6 h-32 w-40 rounded-[48%] bg-blue-100/80" />
        <div className="absolute left-24 top-5 h-28 w-20 rounded-r-xl bg-slate-200" />
        <div className="absolute left-20 top-5 h-32 w-28 rounded-xl border-4 border-slate-200 bg-white shadow-sm">
          <div className="absolute left-6 top-8 h-1 w-16 rounded bg-[#2e64b7]" />
          <div className="absolute left-6 top-14 h-1 w-16 rounded bg-[#2e64b7]" />
          <div className="absolute left-6 top-20 h-1 w-9 rounded bg-[#2e64b7]" />
          <div className="absolute left-6 top-26 h-1 w-8 rounded bg-[#2e64b7]" />
          <div className="absolute -bottom-3 -left-6 h-8 w-20 rounded-b-2xl bg-slate-200" />
          <div className="absolute -bottom-3 right-0 h-8 w-12 rounded-b-2xl bg-slate-200" />
        </div>
        <div className="absolute left-33.25 top-19 flex h-20 w-20 items-center justify-center rounded-full border-4 border-[#2e64b7] bg-blue-50">
          <X className="text-[#2e64b7]" size={32} strokeWidth={3} />
        </div>
        <div className="absolute left-48.5 top-34.75 h-5 w-14 rotate-45 rounded-full bg-[#2e64b7]" />
        <div className="absolute left-9 top-28 text-3xl font-semibold text-slate-200">
          ×
        </div>
        <div className="absolute right-4 top-12 h-3 w-3 rounded-full border-4 border-slate-200" />
      </div>
    </div>
  );
}

export function toTitleLabel(label: string) {
  return label
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function MergeKOTModal({
  open,
  rows,
  onClose,
  onMerge,
}: MergeKOTModalProps) {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setSearch("");
      setSelectedIds([]);
      setLoading(false);
    }
  }, [open]);

  const activeKots = useMemo(() => {
    return rows.filter((row) => {
      const status = row.status?.toLowerCase();

      return status !== "cancelled" && !row.merged;
    });
  }, [rows]);

  const filteredKots = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return activeKots;

    return activeKots.filter((row) => {
      return (
        row.kot_no?.toLowerCase().includes(value) ||
        row.table_no?.toLowerCase().includes(value) ||
        row.order_type?.toLowerCase().includes(value)
      );
    });
  }, [activeKots, search]);

  const toggleKot = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleMerge = async () => {
    if (selectedIds.length < 2) return;

    try {
      setLoading(true);
      await onMerge(selectedIds);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-999 flex items-center justify-center bg-slate-900/20 px-4 backdrop-blur-[3px]">
      <div className="w-full max-w-190 overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-[15px] font-bold text-[#23395f]">
            Merge Kitchen Order Tickets (KOTs)
          </h2>
        </div>

        <div className="px-6 py-5">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by KOT No., Tables, or Order Type..."
            className="h-11 w-full rounded-md border border-slate-300 px-4 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-[#087bc1] focus:ring-1 focus:ring-[#087bc1]"
          />

          <div className="mt-6 min-h-30">
            {filteredKots.length === 0 ? (
              <div className="flex min-h-30 items-center justify-center text-sm text-slate-500">
                No active KOTs available to merge.
              </div>
            ) : (
              <div className="max-h-75 space-y-3 overflow-y-auto pr-1">
                {filteredKots.map((kot) => {
                  const checked = selectedIds.includes(kot.id);

                  return (
                    <button
                      key={kot.id}
                      type="button"
                      onClick={() => toggleKot(kot.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                        checked
                          ? "border-[#087bc1] bg-blue-50"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleKot(kot.id)}
                          onClick={(event) => event.stopPropagation()}
                          className="h-5 w-5 rounded accent-[#087bc1]"
                        />

                        <div>
                          <p className="text-sm font-semibold text-[#23395f]">
                            {kot.kot_no}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {kot.table_no || "No table"} {" • "}
                            {kot.order_type || "No order type"}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-semibold text-[#23395f]">
                          {currencyMark()} {formatMoney(Number(kot.grand_total || 0))}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {new Date(kot.kot_date).toLocaleString()}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-5 border-t border-slate-200 px-6 py-5">
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-bold text-[#23395f] hover:text-[#087bc1]"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={selectedIds.length < 2 || loading}
            onClick={handleMerge}
            className={`rounded-md px-5 py-2.5 text-sm font-bold transition ${
              selectedIds.length < 2 || loading
                ? "cursor-not-allowed bg-slate-100 text-slate-400"
                : "bg-[#10b981] text-white hover:bg-[#059669]"
            }`}
          >
            {loading ? "Merging..." : "Merge KOTs"}
          </button>
        </div>
      </div>
    </div>
  );
}
