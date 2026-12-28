import React, { useEffect, useState } from "react";
import {
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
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
  Ban,
  Landmark,
  ArrowUpRight,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import ReportExpandedDetails from "../reports/ReportExpandedDetails";
import { useLanguage } from "../../i18n";
import TouchButton from "../common/TouchButton";
import { computeColumnTotals } from "../../utils/tableTotals";
import { numberLocale } from "../../utils/currency";

export type Column<T> = {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
  /** CSS width (e.g. "20%", "160px") — used with `fixedLayout` to keep columns evenly distributed. */
  width?: string;
  /** Custom renderer for this column's cell in the totals row (showTotal). Falls back to the raw `.toLocaleString()` behavior when omitted. */
  renderTotal?: (total: number, rows?: T[]) => React.ReactNode;
  /** Text alignment for both the header cell and body cells (default: left). */
  align?: "left" | "center" | "right";
  /** Allow sorting on this column when NormalTable is wired with `onSort`. */
  sortable?: boolean;
  /** Progressive disclosure: omit this column entirely from the mobile card
   * view below md: (desktop table is unaffected). For low-priority columns
   * (e.g. Country) that clutter a stacked card but are fine in a wide table. */
  hideOnMobile?: boolean;
  /** Optional placement inside responsive management cards. */
  cardRole?: "title" | "subtitle" | "status" | "metric" | "detail";
};

export type TableActions = {
  print?: boolean;
  cancel?: boolean;
  deposit?: boolean;
  present?: boolean;
  clearCheque?: boolean;
  unclearCheque?: boolean;
  edit?: boolean;
  delete?: boolean;
  receipt?: boolean;
  transaction?: boolean;
  report?: boolean;
  voucher?: boolean;
  payment?: boolean;
  returnSale?: boolean;
  view?: boolean;
  /** Button text for `view` when it does more than show (default "View"). */
  viewLabel?: string;
  /** Icon-only eye button: opens a read-only detail view (fires onActionClick("eye", row)). */
  eye?: boolean;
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
  /** Rows for which this returns true are left out of the footer totals (still listed). */
  excludeFromTotals?: (row: T) => boolean;
  /** Precomputed totals map overriding computeColumnTotals when provided. */
  customTotals?: Record<string, number | string>;
  pagination?: boolean;
  fillHeight?: boolean;
  onActionClick?: (type: string, row: any) => void;
  /** Even column widths via table-layout: fixed, driven by each Column's `width`. */
  fixedLayout?: boolean;
  /** CSS width for the ACTIONS column, only used with fixedLayout. */
  actionsWidth?: string;
  /** Show responsive row cards below xl while preserving desktop table behavior. */
  cardsBelowDesktop?: boolean;
  /** While true and there are no rows yet, show "Loading…" instead of the empty-state illustration. */
  loading?: boolean;
  /** Optional text under the empty-state illustration, e.g. "No Super Admins yet". */
  emptyMessage?: string;
  sortKey?: keyof T | string | null;
  sortOrder?: "asc" | "desc";
  onSort?: (key: keyof T | string, label: string) => void;
  sortAnnouncement?: string;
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
  excludeFromTotals,
  customTotals,
  pagination = false,
  fillHeight = true,
  onActionClick,
  fixedLayout = false,
  actionsWidth,
  cardsBelowDesktop = false,
  loading = false,
  emptyMessage,
  sortKey = null,
  sortOrder = "asc",
  onSort,
  sortAnnouncement = "",
}: Props<T>) {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [openRow, setOpenRow] = useState<string | number | null>(null);
  const [activeTab, setActiveTab] = useState<"info" | "details">("info");

  const safeData = data ?? [];
  const shouldFillHeight = fillHeight;
  const showExpandColumn = expandable && !showActions;
  const renderedColumnCount =
    columns.length + (showActions ? 1 : 0) + (showExpandColumn ? 1 : 0);
  const tabletTableWidthClass =
    renderedColumnCount <= 4
      ? "md:min-w-[640px]"
      : renderedColumnCount <= 6
        ? "md:min-w-[760px]"
        : renderedColumnCount <= 8
          ? "md:min-w-[900px]"
          : "md:min-w-[1050px]";

  const start = (page - 1) * limit;

  const paginatedData = pagination
    ? safeData.slice(start, start + limit)
    : safeData;

  const totalPages = Math.max(1, Math.ceil(safeData.length / limit));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const totals: Record<string, number | string> =
    customTotals
      ? customTotals
      : showTotal && totalKeys
        ? computeColumnTotals(safeData, totalKeys, excludeFromTotals)
        : {};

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

  // Shared by the desktop <td> and the mobile card <td> so the render/
  // fallback logic can't drift between the two layouts.
  const cellValue = (col: Column<T>, row: T) =>
    col.render
      ? col.render(row)
      : col.key in row
        ? row[col.key as keyof T] == null
          ? "-"
          : String(row[col.key as keyof T])
        : "";

  // Mobile card list hides progressive-disclosure columns entirely (per
  // Column.hideOnMobile) -- desktop table below still shows every column.
  const responsiveColumns = cardsBelowDesktop
    ? columns
    : columns.filter((col) => !col.hideOnMobile);
  const [responsivePrimaryColumn, ...responsiveSecondaryColumns] =
    responsiveColumns;

  const cardTitleColumn =
    responsiveColumns.find((col) => col.cardRole === "title") ??
    responsivePrimaryColumn;
  const cardStatusColumn = responsiveColumns.find(
    (col) => col.cardRole === "status",
  );
  const cardSubtitleColumns = responsiveColumns.filter(
    (col) => col.cardRole === "subtitle",
  );
  const cardMetricColumns = responsiveColumns.filter(
    (col) => col.cardRole === "metric",
  );
  const cardDetailColumns = responsiveColumns.filter(
    (col) =>
      col !== cardTitleColumn &&
      col !== cardStatusColumn &&
      col.cardRole !== "subtitle" &&
      col.cardRole !== "metric",
  );

  const spansResponsiveCard = (col: Column<T>) => {
    const name = `${String(col.key)} ${col.label}`.toLowerCase();
    return /(company|email|address|description|permission|role|remarks|details)/.test(
      name,
    );
  };

  // Actions markup shared between the desktop row's centered action cell
  // and the mobile card's action row -- same buttons, same handlers, only
  // the wrapping cell's layout differs.
  const renderRowActions = (row: T, i: number) => {
    const rowKey = getRowKey(row, i);
    const editLockRow = row as T & {
      canEdit?: boolean;
      isEditLocked?: boolean;
    };

    return (
      <>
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
            onClick={() => onActionClick?.("transaction", row)}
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
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("print", row)}
            title={t("Print")}
            aria-label={t("Print")}
            className="text-gray-600 hover:text-blue-600"
          >
            <Printer className="icon" />
          </TouchButton>
        )}

        {actions.returnSale && (
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("returnSale", row)}
            title={getReturnActionTitle(row)}
            aria-label={getReturnActionTitle(row)}
            className="text-gray-600 hover:text-blue-600"
          >
            <Undo2 className="icon" />
          </TouchButton>
        )}

        {actions.view && (row as T & { canView?: boolean }).canView !== false && (
          <button
            type="button"
            onClick={() => {
              onActionClick?.("view", row);
              if (expandable) {
                const isOpen = openRow === rowKey;
                setOpenRow(isOpen ? null : rowKey);
                setActiveTab("details");
                if (!isOpen) onRowExpand?.(row, i);
              }
            }}
            className="min-h-11 rounded-md bg-[#0146AD] px-5 py-2 text-xs font-semibold text-white hover:bg-[#003f98]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Eye size={14} />
              {t(actions.viewLabel ?? "View")}
            </span>
          </button>
        )}

        {actions.eye && (
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("eye", row)}
            title={t("View details")}
            aria-label={t("View details")}
            className="text-gray-600 hover:text-blue-600"
          >
            <Eye className="icon" />
          </TouchButton>
        )}

        {actions.edit &&
          editLockRow?.canEdit !== false &&
          !editLockRow?.isEditLocked && (
            <TouchButton
              type="button"
              onClick={() => onActionClick?.("edit", row)}
              title={t("Edit")}
              aria-label={t("Edit")}
              className="text-gray-600 hover:text-blue-600"
            >
              <Pencil className="icon" />
            </TouchButton>
          )}

        {actions.accept && (
          <button
            type="button"
            onClick={() => onActionClick?.("accept", row)}
            title={t("Accept")}
            aria-label={t("Accept")}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-green-200 bg-green-50 text-green-700 transition hover:bg-green-100 hover:text-green-800 xl:min-h-0 xl:min-w-0"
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
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 transition hover:bg-red-100 hover:text-red-800 xl:min-h-0 xl:min-w-0"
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

        {actions.deposit && (row as any)?.canDeposit && (
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("deposit", row)}
            title="Deposit Cheque"
            aria-label="Deposit Cheque"
            className="text-emerald-600 hover:text-emerald-800"
          >
            <Landmark className="icon" />
          </TouchButton>
        )}

        {actions.present && (row as any)?.canPresent && (
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("present", row)}
            title="Mark Presented"
            aria-label="Mark Presented"
            className="text-indigo-600 hover:text-indigo-800"
          >
            <ArrowUpRight className="icon" />
          </TouchButton>
        )}

        {actions.clearCheque && (row as any)?.canClear && (
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("clearCheque", row)}
            title="Clear Cheque"
            aria-label="Clear Cheque"
            className="text-emerald-600 hover:text-emerald-800"
          >
            <CheckCircle2 className="icon" />
          </TouchButton>
        )}

        {actions.unclearCheque && (row as any)?.canUnclear && (
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("unclearCheque", row)}
            title="Un-clear Cheque"
            aria-label="Un-clear Cheque"
            className="text-amber-600 hover:text-amber-800"
          >
            <RotateCcw className="icon" />
          </TouchButton>
        )}

        {actions.cancel &&
          (row as any)?.isCancelled !== true &&
          (row as any)?.status !== "Cancelled" &&
          (row as any)?.status !== "reversed" &&
          (row as any)?.canCancel !== false && (
            <TouchButton
              type="button"
              onClick={() => onActionClick?.("cancel", row)}
              title={t("Cancel")}
              aria-label={t("Cancel")}
              className="text-red-500 hover:text-red-700"
            >
              <Ban className="icon" />
            </TouchButton>
          )}

        {actions.delete && (
          <TouchButton
            type="button"
            onClick={() => onActionClick?.("delete", row)}
            title={t("Delete")}
            aria-label={t("Delete")}
            className="text-red-500 hover:text-red-700"
          >
            <Trash2 className="icon" />
          </TouchButton>
        )}

        {expandable && !actions.view && (
          <button
            type="button"
            onClick={() => {
              const isOpen = openRow === rowKey;
              setOpenRow(isOpen ? null : rowKey);

              if (!isOpen) {
                setActiveTab("info");
                onRowExpand?.(row, i);
              }
            }}
            className="inline-flex min-h-11 min-w-11 items-center justify-center xl:min-h-0 xl:min-w-0"
          >
            {openRow === rowKey ? (
              <ChevronUp className="icon" />
            ) : (
              <ChevronDown className="icon" />
            )}
          </button>
        )}
      </>
    );
  };

  return (
    <div
      className={`min-w-0 w-full overflow-hidden rounded-lg border border-gray-300 bg-white print:overflow-visible print:rounded-none print:border-0 ${
        shouldFillHeight
          ? "flex min-h-0 flex-1 flex-col md:min-h-[calc(100dvh-335px)]"
          : ""
      }`}
    >
      {onSort && (
        <div role="status" aria-live="polite" className="sr-only">
          {sortAnnouncement}
        </div>
      )}
      <div
        className={`${shouldFillHeight ? "min-h-0 w-full min-w-0 flex-1 overflow-y-auto overflow-x-hidden" : "w-full min-w-0 overflow-x-hidden"} md:overflow-x-auto xl:overflow-auto print:overflow-visible`}
      >
        <table
          className={`hidden text-sm ${cardsBelowDesktop ? "xl:table xl:min-w-full" : `md:table ${tabletTableWidthClass} xl:min-w-full`} xl:text-xs print:w-full print:min-w-0 print:table print:border-collapse ${fixedLayout ? "table-fixed" : ""}`}
        >
          <thead className="sticky top-0 z-10 bg-[#0146AD] text-white print:static print:bg-white print:text-black">
            <tr>
              {showExpandColumn && <th className="th w-10 print:hidden" />}

              {columns.map((col) => {
                const isSortable = Boolean(col.sortable && onSort);
                const isSorted = isSortable && sortKey === col.key;
                const justifyClass =
                  col.align === "right"
                    ? "justify-end text-right"
                    : col.align === "center"
                      ? "justify-center text-center"
                      : "text-left";
                return (
                  <th
                    key={String(col.key)}
                    scope="col"
                    aria-sort={
                      isSorted
                        ? sortOrder === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className={`th md:text-sm xl:text-xs print:border print:border-black ${
                      isSortable ? "p-0" : alignClass(col.align)
                    }`}
                    style={
                      fixedLayout && col.width ? { width: col.width } : undefined
                    }
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => onSort!(col.key, col.label)}
                        className={`flex min-h-9 w-full items-center gap-1 whitespace-nowrap px-3 py-2 font-medium uppercase hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${justifyClass}`}
                      >
                        <span>{t(col.label)}</span>
                        {isSorted && (
                          <span className="shrink-0 print:hidden" aria-hidden="true">
                            {sortOrder === "asc" ? (
                              <ArrowUp size={12} />
                            ) : (
                              <ArrowDown size={12} />
                            )}
                          </span>
                        )}
                      </button>
                    ) : (
                      t(col.label)
                    )}
                  </th>
                );
              })}

              {showActions && (
                <th
                  className="th text-center md:text-sm xl:text-xs print:hidden"
                  style={
                    fixedLayout && actionsWidth
                      ? { width: actionsWidth }
                      : undefined
                  }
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
                  colSpan={
                    columns.length +
                    (showActions ? 1 : 0) +
                    (showExpandColumn ? 1 : 0)
                  }
                  className="py-10"
                >
                  {loading ? (
                    <div className="text-center text-sm text-slate-400">Loading…</div>
                  ) : (
                    <TableEmptyIllustration message={emptyMessage} />
                  )}
                </td>
              </tr>
            )}

            {showTotal && totalKeys && !(loading && safeData.length === 0) && (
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
                          ? col.renderTotal(Number(totals[key] ?? 0), safeData)
                          : totals[key]?.toLocaleString(numberLocale())}
                      </td>
                    );
                  }

                  return (
                    <td key={key} className={`td ${alignClass(col.align)}`} />
                  );
                })}

                {showActions && <td className="td" />}
              </tr>
            )}

            {paginatedData.length > 0 &&
              paginatedData.map((row, i) => {
                const isSummaryRow = Boolean(
                  (row as { isSummary?: boolean }).isSummary,
                );
                const rowKey = getRowKey(row, i);
                const cellClass = isSummaryRow
                  ? "px-3 py-3 text-xs align-middle md:text-sm xl:text-xs"
                  : "td md:text-sm xl:text-xs";

                return (
                  <React.Fragment key={rowKey}>
                    <tr
                      className={`${isSummaryRow ? "border-b border-gray-200 bg-white" : "border-b border-gray-300 hover:bg-gray-50"} print:break-inside-avoid`}
                    >
                      {showExpandColumn && (
                        <td className={`${cellClass} text-center print:hidden`}>
                          {(row as any).isSummary ? null : (
                            <button
                              type="button"
                              onClick={() => {
                                const isOpen = openRow === rowKey;
                                setOpenRow(isOpen ? null : rowKey);

                                if (!isOpen) {
                                  setActiveTab("info");
                                }
                              }}
                              title={
                                openRow === rowKey
                                  ? t("Hide details")
                                  : t("Show details")
                              }
                              aria-label={
                                openRow === rowKey
                                  ? t("Hide details")
                                  : t("Show details")
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md p-1 text-slate-600 hover:bg-slate-100 hover:text-[#0146AD]"
                            >
                              {openRow === rowKey ? (
                                <ChevronUp className="icon" />
                              ) : (
                                <ChevronDown className="icon" />
                              )}
                            </button>
                          )}
                        </td>
                      )}

                      {columns.map((col) => (
                        <td
                          key={String(col.key)}
                          className={`${cellClass} print:border print:border-black print:text-black ${alignClass(col.align)}`}
                        >
                          {cellValue(col, row)}
                        </td>
                      ))}

                      {showActions && (
                        <td className={`${cellClass} print:hidden`}>
                          {!isSummaryRow && (
                            <div className="flex items-center justify-center gap-2 text-[11px] text-gray-600">
                              {renderRowActions(row, i)}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>

                    {expandable && openRow === rowKey && (
                      <tr className="border-b border-gray-300 bg-white">
                        <td
                          colSpan={
                            columns.length +
                            (showActions ? 1 : 0) +
                            (showExpandColumn ? 1 : 0)
                          }
                          className="max-w-0 px-4 py-3"
                        >
                          {renderExpanded ? renderExpanded(row) : null}
                          {!renderExpanded &&
                            "info" in row &&
                            "details" in row && (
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

        {/* Mobile card list -- md:hidden, mirrors the <table> above row for
            row. Real <table>/<tr>/<td> kept (not divs) for the same reason
            as components/common/table.tsx: tabular semantics preserved,
            only the visual layout changes via CSS. The first non-hidden
            column becomes the card's bold primary line (matches whatever
            each caller put first -- name, id, whatever); the rest stack
            underneath as label/value rows via data-label +
            before:content-[attr(data-label)]. Column.hideOnMobile columns
            (e.g. Country) are dropped entirely, not just visually hidden --
            progressive disclosure, not a hidden overflow. Actions and the
            expand/detail panel reuse the exact same renderRowActions /
            renderExpanded logic as the desktop table above. */}
        <table
          className={`block w-full min-w-0 ${cardsBelowDesktop ? "xl:hidden" : "md:hidden"} print:hidden`}
        >
          <thead className="hidden">
            <tr>
              {responsiveColumns.map((col) => (
                <th key={String(col.key)}>{t(col.label)}</th>
              ))}
            </tr>
          </thead>

          <tbody
            className={`w-full min-w-0 gap-3 p-3 ${cardsBelowDesktop ? "grid grid-cols-1 min-[960px]:grid-cols-2" : "flex flex-col"}`}
          >
            {paginatedData.length === 0 && (
              <tr className={cardsBelowDesktop ? "col-span-full" : ""}>
                <td className="py-10">
                  {loading ? (
                    <div className="text-center text-sm text-slate-400">Loading…</div>
                  ) : (
                    <TableEmptyIllustration message={emptyMessage} />
                  )}
                </td>
              </tr>
            )}

            {showTotal && totalKeys && !(loading && safeData.length === 0) && (
              <tr className={`rounded-xl border border-slate-300 bg-slate-100 p-3 shadow-sm ${cardsBelowDesktop ? "col-span-full" : "block w-full"}`}>
                <td className="block w-full">
                  <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                    {t("TOTAL")}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {columns
                      .filter((col) => totalKeys.includes(col.key as any))
                      .map((col) => {
                        const key = col.key as string;
                        return (
                          <div key={`mobile-total-${key}`} className="min-w-0">
                            <p className="text-[11px] font-medium text-slate-500">{t(col.label)}</p>
                            <div className="text-sm font-semibold text-slate-900">
                              {col.renderTotal
                                ? col.renderTotal(Number(totals[key] ?? 0), safeData)
                                : totals[key]?.toLocaleString(numberLocale())}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </td>
              </tr>
            )}

            {cardsBelowDesktop &&
              paginatedData.length > 0 &&
              paginatedData.map((row, i) => {
                const isSummaryRow = Boolean(
                  (row as { isSummary?: boolean }).isSummary,
                );

                return (
                  <tr
                    key={`${getRowKey(row, i)}-responsive`}
                    className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                  >
                    <td className="flex min-w-0 items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3.5">
                      <div className="min-w-0">
                        <p className="break-words text-base font-semibold text-slate-900">
                          {cardTitleColumn
                            ? cellValue(cardTitleColumn, row)
                            : "-"}
                        </p>
                        {cardSubtitleColumns.length > 0 && (
                          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
                            {cardSubtitleColumns.map((col, index) => (
                              <React.Fragment key={String(col.key)}>
                                {index > 0 && (
                                  <span
                                    aria-hidden="true"
                                    className="text-slate-300"
                                  >
                                    •
                                  </span>
                                )}
                                <span className="min-w-0 break-words">
                                  {cellValue(col, row)}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>
                        )}
                      </div>
                      {cardStatusColumn && (
                        <div className="shrink-0">
                          {cellValue(cardStatusColumn, row)}
                        </div>
                      )}
                    </td>

                    {cardMetricColumns.length > 0 && (
                      <td className="mx-4 mt-3 grid min-w-0 grid-cols-2 gap-2 rounded-lg bg-blue-50/60 p-2.5 min-[420px]:grid-cols-3">
                        {cardMetricColumns.map((col) => (
                          <div
                            key={String(col.key)}
                            className="min-w-0 text-center"
                          >
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                              {t(col.label)}
                            </p>
                            <div className="mt-1 min-w-0 break-words text-sm font-semibold text-slate-800">
                              {cellValue(col, row)}
                            </div>
                          </div>
                        ))}
                      </td>
                    )}

                    {cardDetailColumns.length > 0 && (
                      <td className="grid min-w-0 grid-cols-1 gap-x-5 gap-y-3 px-4 py-3 min-[360px]:grid-cols-2">
                        {cardDetailColumns.map((col) => (
                          <div
                            key={String(col.key)}
                            className={`min-w-0 ${spansResponsiveCard(col) ? "col-span-full" : ""}`}
                          >
                            <p className="text-xs font-medium text-slate-500">
                              {t(col.label)}
                            </p>
                            <div className="mt-0.5 min-w-0 break-words text-sm font-medium text-slate-800 [&>*]:max-w-full">
                              {cellValue(col, row)}
                            </div>
                          </div>
                        ))}
                      </td>
                    )}

                    {showActions && !isSummaryRow && (
                      <td className="mt-auto flex min-h-14 flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-white px-4 py-2 text-sm text-slate-600">
                        {renderRowActions(row, i)}
                      </td>
                    )}

                    {expandable && openRow === getRowKey(row, i) && (
                      <td className="block w-full min-w-0 border-t border-blue-100 bg-blue-50/30 p-3 sm:p-4">
                        {renderExpanded ? renderExpanded(row) : null}
                        {!renderExpanded &&
                          "info" in row &&
                          "details" in row && (
                            <ReportExpandedDetails
                              row={row}
                              activeTab={activeTab}
                              onTabChange={setActiveTab}
                            />
                          )}
                      </td>
                    )}
                  </tr>
                );
              })}

            {!cardsBelowDesktop &&
              paginatedData.length > 0 &&
              paginatedData.map((row, i) => {
                const isSummaryRow = Boolean((row as any).isSummary);

                const rowKey = getRowKey(row, i);
                return (
                  <React.Fragment key={`${rowKey}-mobile`}>
                    <tr
                      className={`w-full min-w-0 rounded-lg border border-gray-200 bg-white p-3 shadow-sm ${cardsBelowDesktop ? "grid grid-cols-1 gap-x-5 min-[360px]:grid-cols-2 lg:grid-cols-3" : "flex flex-col"}`}
                    >
                      {responsivePrimaryColumn && (
                        <td
                          className={`flex items-center justify-between gap-2 pb-2 text-sm font-semibold text-gray-900 ${cardsBelowDesktop ? "col-span-full" : ""}`}
                        >
                          <span className="min-w-0 break-words">
                            {cellValue(responsivePrimaryColumn, row)}
                          </span>
                          {showExpandColumn && !isSummaryRow && (
                            <button
                              type="button"
                              onClick={() => {
                                const isOpen = openRow === rowKey;
                                setOpenRow(isOpen ? null : rowKey);
                                if (!isOpen) setActiveTab("info");
                              }}
                              title={
                                openRow === rowKey
                                  ? t("Hide details")
                                  : t("Show details")
                              }
                              aria-label={
                                openRow === rowKey
                                  ? t("Hide details")
                                  : t("Show details")
                              }
                              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-[#0146AD]"
                            >
                              {openRow === rowKey ? (
                                <ChevronUp className="icon" />
                              ) : (
                                <ChevronDown className="icon" />
                              )}
                            </button>
                          )}
                        </td>
                      )}

                      {responsiveSecondaryColumns.map((col) => (
                        <td
                          key={String(col.key)}
                          data-label={t(col.label)}
                          className={`min-w-0 border-t border-gray-100 py-2 text-sm text-gray-700 before:block before:text-xs before:font-medium before:text-gray-500 before:content-[attr(data-label)] [&>*]:max-w-full ${cardsBelowDesktop && spansResponsiveCard(col) ? "col-span-full" : ""}`}
                        >
                          <div className="mt-1 min-w-0 break-words">
                            {cellValue(col, row)}
                          </div>
                        </td>
                      ))}

                      {showActions && !isSummaryRow && (
                        <td
                          className={`flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-2 text-sm text-gray-600 ${cardsBelowDesktop ? "col-span-full" : ""}`}
                        >
                          {renderRowActions(row, i)}
                        </td>
                      )}
                    </tr>

                    {expandable && openRow === rowKey && (
                      <tr className="w-full min-w-0">
                        <td className="-mt-3 block w-full min-w-0 rounded-b-lg border border-t-0 border-gray-200 bg-white p-3">
                          {renderExpanded ? renderExpanded(row) : null}
                          {!renderExpanded &&
                            "info" in row &&
                            "details" in row && (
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
        <div className="flex flex-wrap items-center justify-end gap-1 border-t border-gray-300 bg-white px-2 py-2 pr-24 text-xs text-gray-600 sm:gap-2 sm:px-3 sm:pr-24 print:hidden">
          <span>{t("Items")}</span>

          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="h-11 rounded border border-gray-300 px-2 text-xs xl:h-auto xl:py-1 xl:text-[11px]"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={50}>50</option>
          </select>

          <button
            type="button"
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page === 1}
            className="min-h-11 min-w-11 rounded px-2 py-1 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent xl:min-h-0 xl:min-w-0"
          >
            {"<"}
          </button>

          {totalPages > 1 && page > 1 && (
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              className="min-h-11 min-w-11 rounded px-2 py-1 hover:bg-gray-200 xl:min-h-0 xl:min-w-0"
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
              className="min-h-11 min-w-11 rounded px-2 py-1 hover:bg-gray-200 xl:min-h-0 xl:min-w-0"
            >
              {page + 1}
            </button>
          )}

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            disabled={page === totalPages}
            className="min-h-11 min-w-11 rounded px-2 py-1 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent xl:min-h-0 xl:min-w-0"
          >
            {">"}
          </button>
        </div>
      )}
    </div>
  );
}

function TableEmptyIllustration({ message }: { message?: string }) {
  return (
    <div className="flex h-full min-h-80 flex-col items-center justify-center gap-3 py-10">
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
      {message && <p className="text-center text-sm text-slate-500">{message}</p>}
    </div>
  );
}
