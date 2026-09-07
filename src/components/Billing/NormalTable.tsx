import React, { useState } from "react";
import {
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Printer,
  FileText,
  Clock,
  BarChart3,
  Ticket,
  Banknote,
  Check,
  X,
  PauseCircle,
  Undo2,
  Eye,
} from "lucide-react";
import ReportExpandedDetails from "../reports/ReportExpandedDetails";
import { useLanguage } from "../../i18n";

export type Column<T> = {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
  /** CSS width (e.g. "20%", "160px") — used with `fixedLayout` to keep columns evenly distributed. */
  width?: string;
  /** Custom renderer for this column's cell in the totals row (showTotal). Falls back to the raw `.toLocaleString()` behavior when omitted. */
  renderTotal?: (total: number) => React.ReactNode;
  /** Text alignment for both the header cell and body cells (default: left). */
  align?: "left" | "center" | "right";
};

export type TableActions = {
  print?: boolean;
  edit?: boolean;
  delete?: boolean;
  receipt?: boolean;
  transaction?: boolean;
  report?: boolean;
  voucher?: boolean;
  payment?: boolean;
  returnSale?: boolean;
  view?: boolean;
  accept?: boolean;
  reject?: boolean;
  suspend?: boolean;
};

type Props<T> = {
  columns: Column<T>[];
  data: T[];
  expandable?: boolean;
  /** When provided, renders this instead of the default info/details tab UI for expanded rows. */
  renderExpanded?: (row: T) => React.ReactNode;
  /**
   * Fires once, the moment a row is expanded open (not on collapse, not on
   * re-clicks of an already-open row). Optional — every existing caller
   * that doesn't pass it behaves exactly as before. Lets a caller lazy-load
   * data (e.g. Stock's per-product ledger movements) into `row.details`
   * instead of eagerly fetching it for every row up front.
   */
  onRowExpand?: (row: T, index: number) => void;
  actions?: TableActions;
  showActions?: boolean;
  showTotal?: boolean;
  totalKeys?: (keyof T)[];
  pagination?: boolean;
  fillHeight?: boolean;
  onActionClick?: (type: string, row: any) => void;
  /** Even column widths via table-layout: fixed, driven by each Column's `width`. */
  fixedLayout?: boolean;
  /** CSS width for the ACTIONS column, only used with fixedLayout. */
  actionsWidth?: string;
};

export default function NormalTable<T extends object>({
  columns,
  data,
  expandable = false,
  renderExpanded,
  onRowExpand,
  actions = { print: false, edit: true, delete: true },
  showActions = true,
  showTotal = false,
  totalKeys = [],
  pagination = false,
  fillHeight = true,
  onActionClick,
  fixedLayout = false,
  actionsWidth,
}: Props<T>) {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"info" | "details">("info");

  const safeData = data ?? [];
  const shouldFillHeight = fillHeight;
  const showExpandColumn = expandable && !showActions;

  const start = (page - 1) * limit;

  const paginatedData = pagination
    ? safeData.slice(start, start + limit)
    : safeData;

  const totalPages = Math.max(1, Math.ceil(safeData.length / limit));

  const parseAmount = (val: any) =>
    Number(String(val).replace(/[^0-9.-]/g, "") || 0);

  const totals: Record<string, number> = {};

  if (showTotal && totalKeys) {
    totalKeys.forEach((key) => {
      totals[key as string] = safeData.reduce(
        (sum, row: any) => sum + (row.isSummary ? 0 : parseAmount(row[key])),
        0,
      );
    });
  }

  const getRowKey = (row: T, index: number) => {
    const rowWithId = row as { id?: string | number; _id?: string | number };
    return rowWithId.id ?? rowWithId._id ?? `${start}-${index}`;
  };

  const alignClass = (align?: "left" | "center" | "right") =>
    align === "right" ? "text-right" : align === "center" ? "text-center" : "";

  const getReturnActionTitle = (row: any) => {
    if (row.purchaseReturnNo) return "Open Purchase Return";
    if (row.salesReturnNo) return "Open Sales Return";
    return row.purchaseNo ? "Return Purchase" : "Return Sale";
  };

  return (
    <div
      className={`w-full overflow-hidden rounded-lg border border-gray-300 bg-white print:overflow-visible print:rounded-none print:border-0 ${shouldFillHeight ? "flex min-h-[calc(100vh-335px)] flex-col" : ""
        }`}
    >
      <div className={`${shouldFillHeight ? "min-h-0 w-full flex-1 overflow-auto" : "w-full overflow-auto"} print:overflow-visible`}>
        <table className={`min-w-full text-xs print:w-full print:border-collapse ${fixedLayout ? "table-fixed" : ""}`}>
          <thead className="sticky top-0 z-10 bg-[#0146AD] text-white print:static print:bg-white print:text-black">
            <tr>
              {showExpandColumn && <th className="th w-10 print:hidden" />}

              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className={`th print:border print:border-black ${alignClass(col.align)}`}
                  style={fixedLayout && col.width ? { width: col.width } : undefined}
                >
                  {t(col.label)}
                </th>
              ))}

              {showActions && (
                <th
                  className="th text-center print:hidden"
                  style={fixedLayout && actionsWidth ? { width: actionsWidth } : undefined}
                >
                  {t("ACTIONS")}
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {paginatedData.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + (showActions ? 1 : 0) + (showExpandColumn ? 1 : 0)}
                  className="py-10"
                >
                  <TableEmptyIllustration />
                </td>
              </tr>
            )}

            {showTotal && totalKeys && (
              <tr className="border-b border-gray-300 bg-gray-300 font-semibold">
                {showExpandColumn && <td className="td" />}

                {columns.map((col, i) => {
                  const key = col.key as string;

                  if (i === 0) {
                    return (
                      <td key={key} className="td">
                        {t("TOTAL")}
                      </td>
                    );
                  }

                  if (totalKeys.includes(key as any)) {
                    return (
                      <td key={key} className={`td ${alignClass(col.align)}`}>
                        {col.renderTotal
                          ? col.renderTotal(totals[key] ?? 0)
                          : totals[key]?.toLocaleString()}
                      </td>
                    );
                  }

                  return <td key={key} className={`td ${alignClass(col.align)}`} />;
                })}

                {showActions && <td className="td" />}
              </tr>
            )}

            {paginatedData.length > 0 &&
              paginatedData.map((row, i) => {
                const isSummaryRow = Boolean((row as any).isSummary);
                const cellClass = isSummaryRow ? "px-3 py-3 text-xs align-middle" : "td";
                const editLockRow = row as T & { canEdit?: boolean; isEditLocked?: boolean };

                return (
                  <React.Fragment key={getRowKey(row, i)}>
                    <tr className={`${isSummaryRow ? "border-b border-gray-200 bg-white" : "border-b border-gray-300 hover:bg-gray-50"} print:break-inside-avoid`}>
                      {showExpandColumn && (
                        <td className={`${cellClass} text-center print:hidden`}>
                          {(row as any).isSummary ? null : (
                            <button
                              type="button"
                              onClick={() => {
                                const isOpen = openRow === i;
                                setOpenRow(isOpen ? null : i);

                                if (!isOpen) {
                                  setActiveTab("info");
                                }
                              }}
                              title={openRow === i ? t("Hide details") : t("Show details")}
                              aria-label={openRow === i ? t("Hide details") : t("Show details")}
                              className="inline-flex items-center justify-center rounded-md p-1 text-slate-600 hover:bg-slate-100 hover:text-[#0146AD]"
                            >
                              {openRow === i ? (
                                <ChevronUp className="icon" />
                              ) : (
                                <ChevronDown className="icon" />
                              )}
                            </button>
                          )}
                        </td>
                      )}

                      {columns.map((col) => (
                        <td key={String(col.key)} className={`${cellClass} print:border print:border-black print:text-black ${alignClass(col.align)}`}>
                          {col.render
                            ? col.render(row)
                            : col.key in row
                              ? row[col.key as keyof T] == null
                                ? "-"
                                : String(row[col.key as keyof T])
                              : ""}
                        </td>
                      ))}

                      {showActions && (
                        <td className={`${cellClass} print:hidden`}>
                          {(row as any).isSummary ? null : (
                            <div className="flex items-center justify-center gap-2 text-[11px] text-gray-600">
                              {actions.receipt && (
                                <div
                                  onClick={() => onActionClick?.("receipt", row)}
                                  className="flex cursor-pointer flex-col items-center hover:text-blue-600"
                                >
                                  <FileText size={16} />
                                  <span>{t("Receipt")}</span>
                                </div>
                              )}

                              {actions.payment && (
                                <div
                                  onClick={() => onActionClick?.("payment", row)}
                                  className="flex cursor-pointer flex-col items-center hover:text-blue-600"
                                >
                                  <Banknote size={16} />
                                  <span>{t("Payment")}</span>
                                </div>
                              )}

                              {actions.transaction && (
                                <div
                                  onClick={() =>
                                    onActionClick?.("transaction", row)
                                  }
                                  className="flex cursor-pointer flex-col items-center hover:text-blue-600"
                                >
                                  <Clock size={16} />
                                  <span>{t("Transaction")}</span>
                                </div>
                              )}

                              {actions.report && (
                                <div
                                  onClick={() => onActionClick?.("report", row)}
                                  className="flex cursor-pointer flex-col items-center hover:text-blue-600"
                                >
                                  <BarChart3 size={16} />
                                  <span>{t("Report")}</span>
                                </div>
                              )}

                              {actions.voucher && (
                                <div
                                  onClick={() => onActionClick?.("voucher", row)}
                                  className="flex cursor-pointer flex-col items-center hover:text-blue-600"
                                >
                                  <Ticket size={16} />
                                  <span>{t("Voucher")}</span>
                                </div>
                              )}

                              {actions.print && (
                                <Printer
                                  onClick={() => onActionClick?.("print", row)}
                                  className="icon cursor-pointer hover:text-blue-600"
                                />
                              )}

                              {actions.returnSale && (
                                <span
                                  title={getReturnActionTitle(row)}
                                  aria-label={getReturnActionTitle(row)}
                                  className="inline-flex cursor-pointer hover:text-blue-600"
                                >
                                  <Undo2
                                    onClick={() => onActionClick?.("returnSale", row)}
                                    className="icon"
                                  />
                                </span>
                              )}

                              {actions.view && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onActionClick?.("view", row);
                                    if (expandable) {
                                      const isOpen = openRow === i;
                                      setOpenRow(isOpen ? null : i);
                                      setActiveTab("details");
                                      if (!isOpen) onRowExpand?.(row, i);
                                    }
                                  }}
                                  className="rounded-md bg-[#0146AD] px-5 py-2 text-xs font-semibold text-white hover:bg-[#003f98]"
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <Eye size={14} />
                                    {t("View")}
                                  </span>
                                </button>
                              )}

                              {actions.edit &&
                                editLockRow?.canEdit !== false &&
                                !editLockRow?.isEditLocked && (
                                <Pencil
                                  onClick={() => onActionClick?.("edit", row)}
                                  className="icon cursor-pointer hover:text-blue-600"
                                />
                              )}

                              {actions.accept && (
                                <button
                                  type="button"
                                  onClick={() => onActionClick?.("accept", row)}
                                  title={t("Accept")}
                                  aria-label={t("Accept")}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-green-200 bg-green-50 text-green-700 transition hover:bg-green-100 hover:text-green-800"
                                >
                                  <Check size={15} strokeWidth={2.4} />
                                </button>
                              )}

                              {actions.reject && (
                                <button
                                  type="button"
                                  onClick={() => onActionClick?.("reject", row)}
                                  title={t("Reject")}
                                  aria-label={t("Reject")}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 transition hover:bg-red-100 hover:text-red-800"
                                >
                                  <X size={15} strokeWidth={2.4} />
                                </button>
                              )}

                              {actions.suspend && (
                                <div
                                  onClick={() => onActionClick?.("suspend", row)}
                                  className="flex cursor-pointer flex-col items-center text-orange-600 hover:text-orange-700"
                                >
                                  <PauseCircle size={16} />
                                  <span>{t("Suspend")}</span>
                                </div>
                              )}

                              {actions.delete && (
                                <Trash2
                                  onClick={() => onActionClick?.("delete", row)}
                                  className="icon cursor-pointer text-red-500 hover:text-red-700"
                                />
                              )}

                              {expandable && !actions.view && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const isOpen = openRow === i;
                                    setOpenRow(isOpen ? null : i);

                                    if (!isOpen) {
                                      setActiveTab("info");
                                      onRowExpand?.(row, i);
                                    }
                                  }}
                                >
                                  {openRow === i ? (
                                    <ChevronUp className="icon" />
                                  ) : (
                                    <ChevronDown className="icon" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>

                    {expandable && openRow === i && (
                      <tr className="border-b border-gray-300 bg-white">
                        <td
                          colSpan={columns.length + (showActions ? 1 : 0) + (showExpandColumn ? 1 : 0)}
                          className="px-4 py-3"
                        >
                          {renderExpanded ? renderExpanded(row) : null}
                          {!renderExpanded && "info" in row && "details" in row && (
                            <ReportExpandedDetails
                              row={row}
                              activeTab={activeTab}
                              onTabChange={setActiveTab}
                            />
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="flex items-center justify-end gap-2 border-t border-gray-300 bg-white px-3 py-2 text-[11px] text-gray-600 print:hidden">
          <span>{t("Items")}</span>

          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border border-gray-300 px-2 py-1 text-[11px]"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={50}>50</option>
          </select>

          <button
            type="button"
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page === 1}
            className="rounded px-2 py-1 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {"<"}
          </button>

          {totalPages > 1 && page > 1 && (
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              className="rounded px-2 py-1 hover:bg-gray-200"
            >
              {page - 1}
            </button>
          )}

          <span className="rounded bg-gray-200 px-2 py-1 font-medium">
            {page}
          </span>

          {totalPages > 1 && page < totalPages && (
            <button
              type="button"
              onClick={() => setPage(page + 1)}
              className="rounded px-2 py-1 hover:bg-gray-200"
            >
              {page + 1}
            </button>
          )}

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            disabled={page === totalPages}
            className="rounded px-2 py-1 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {">"}
          </button>
        </div>
      )}
    </div>
  );
}

function TableEmptyIllustration() {
  return (
    <div className="flex h-full min-h-80 items-center justify-center py-10">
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

        <div className="absolute left-48.5 top-34.75 h-5 w-14 rounded-full bg-orange-300/70" />
        <div className="absolute left-43.75 top-38.5 h-3.5 w-8 rounded-full bg-orange-300/70" />
      </div>
    </div>
  );
}
