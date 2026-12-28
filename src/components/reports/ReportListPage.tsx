import { useNavigate } from "react-router-dom";
import { Fragment, useMemo, useState, type ReactNode } from "react";

import Layout from "../layout/Layout";
import Breadcrumb from "../common/Breadcrumb";
import MineWhiteBody from "../common/mineWhiteBody";
import BillingHeaderCard from "../Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../Billing/SearchAndNavigateRow";
import NormalTable, {
  type Column,
  type TableActions,
} from "../Billing/NormalTable";
import { useTableFilter } from "../hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { useLanguage } from "../../i18n";
import PrinterTypeDialog from "../print/PrinterTypeDialog";
import { returnReprintFields } from "../../utils/returnReprint";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { createBasePrintSnapshot } from "../../utils/printCompanyProfile";
import { computeColumnTotals, parseTableAmount } from "../../utils/tableTotals";

export type ReportPageConfig = {
  /** Used for Breadcrumb and BillingHeaderCard type */
  breadcrumbType: string;
  /** Print modal title */
  title: string;
  /** Optional badge shown next to the page title */
  docNo?: string;
  /** Print subtitle for full-table print */
  subtitle: string;
  /** Print subtitle for single-row print (defaults to subtitle) */
  subtitleSingle?: string;
  /** Static columns array or factory that returns one */
  columns: Column<any>[] | (() => Column<any>[]);
  /** Static data array or factory that returns one */
  data: any[] | (() => any[]);
  /** Key used for date-range filtering */
  dateKey?: string;
  /** Column key that gets format:"date" in printColumns (defaults to dateKey ?? "date") */
  dateColumnKey?: string;
  /** Column keys formatted as currency with right-align in print */
  amountKeys?: string[];
  /** Column keys formatted as number with right-align in print (e.g. taxPercent) */
  numberKeys?: string[];
  /** Column keys shown in the NormalTable totals row and computed for print */
  totalKeys?: string[];
  /** Rows for which this returns true are left out of footer and print totals (still listed). */
  excludeFromTotals?: (row: any) => boolean;
  /** Custom total computation returning custom display strings/values for print totals */
  computeCustomTotals?: (rows: any[]) => Record<string, number | string>;
  /** Navigates to this route when create button is clicked */
  createRoute?: string;
  expandable?: boolean;
  renderExpanded?: (row: any) => React.ReactNode;
  actions?: TableActions;
  onActionClick?: (type: string, row: any) => void;
  onFilterChange?: (filters: any) => void;
  /** Builds the print snapshot for one row from persisted data (e.g. a
   *  server re-read). When absent the row's own formatted values are used. */
  buildPrintData?: (row: any) => Promise<Record<string, unknown>>;
  initialFilters?: { fromDate?: string; toDate?: string };
  serverDateFilter?: boolean;
  /** Optional extra filter UI rendered alongside the built-in date filter. */
  filtersSlot?: ReactNode | ((rows: any[]) => ReactNode);
  pagination?: boolean;
  loading?: boolean;
  loadingMessage?: string;
  errorMessage?: string | null;
  emptyMessage?: string;
  renderBody?: (rows: any[]) => ReactNode;
  footer?: ReactNode | ((rows: any[]) => ReactNode);
  /** Render inside another page (no Layout / Breadcrumb): used by per-record detail pages. */
  embedded?: boolean;
};

const reportPrintTypes: Record<string, "invoice" | "purchase" | "sales_return" | "purchase_return" | "service_invoice"> = {
  sales_report: "invoice",
  service_report: "service_invoice",
  purchase_report: "purchase",
  sales_return_report: "sales_return",
  purchase_return_report: "purchase_return",
};

const documentTitles: Record<string, string> = {
  invoice: "Tax Invoice",
  purchase: "Purchase Invoice",
  sales_return: "Sales Return",
  purchase_return: "Purchase Return",
  service_invoice: "Service Invoice",
};

function numberValue(value: unknown) {
  return Number(String(value ?? "").replace(/[^0-9.-]/g, "") || 0);
}

function fieldValue(row: any, labels: string[]) {
  const info = Array.isArray(row?.info) ? row.info : [];
  const found = info.find((item: any) =>
    labels.some((label) =>
      String(item?.label || "").trim().toLowerCase() === label.toLowerCase(),
    ),
  );
  return found?.value;
}

export async function buildInvoicePrintData(row: any, printType: string) {
  const details = Array.isArray(row?.details) ? row.details : [];
  const invoiceNo =
    row.invoiceNo ||
    row.salesNo ||
    row.purchaseNo ||
    row.salesReturnNo ||
    row.purchaseReturnNo ||
    fieldValue(row, ["Invoice No", "Purchase No", "Return No"]) ||
    "";
  const invoiceDate =
    row.invoiceDate ||
    row.salesDate ||
    row.purchaseDate ||
    row.salesReturnDate ||
    row.purchaseReturnDate ||
    fieldValue(row, ["Invoice Date", "Purchase Date", "Return Date"]) ||
    "";

  const base = await createBasePrintSnapshot({
    documentTitle: documentTitles[printType] || "Invoice",
    invoiceNo,
    invoiceDate,
    // The report details carry "-" when a bill has no due date; that is a placeholder, not a date.
    dueDate: /\d/.test(fieldValue(row, ["Due Date"])) ? fieldValue(row, ["Due Date"]) : invoiceDate,
    // Issuing branch from the report row; rows without one (documents saved before branches
    // existed) print the company letterhead.
    branchId: typeof row?.branchId === "number" ? row.branchId : null,
  });

  return {
    ...base,
    customerName:
      row.customerName ||
      row.supplierName ||
      row.vendor ||
      fieldValue(row, ["Customer Name", "Vendor Name", "Supplier"]) ||
      "",
    customerPhone: fieldValue(row, ["Phone Number", "Phone"]) || "",
    // report rows have no "Address" field at all (see
    // reportsRepository.get_sales_report's `info` array — TRN No/Phone/
    // Email/Area, never Address), so this always fell through to TRN No.
    // Same bug as billingPage.tsx's buildPrintSnapshot; left blank until a
    // real address source exists.
    customerAddress: "",
    paymentMode: row.payMode || fieldValue(row, ["Payment Mode"]) || "",
    salesman: fieldValue(row, ["Employee"]) || "",
    items: details.map((item: any) => ({
      name: item.itemName || item.product || "",
      description: item.itemCode || item.code || "",
      // Sales Return / Purchase Return report rows store `quantity` as a
      // compound "<value> <unit>" string (e.g. "1.0 Sq.Centimetre") rather
      // than a plain number like Purchase/Sales report rows' `qty`. Passing
      // that straight into numberValue() left the unit's own "." (e.g. the
      // one in "Sq.Centimetre") in the stripped string, producing "1.0."
      // -> NaN in the printed Qty column. Take only the leading numeric
      // token before falling back to numberValue. item.qty (Purchase/Sales
      // report path) is unaffected — it's already a clean number.
      qty: numberValue(
        item.qty ??
          (typeof item.quantity === "string"
            ? item.quantity.split(/\s+/)[0]
            : item.quantity),
      ),
      price: numberValue(item.rate ?? item.rateExcl ?? item.rateIncl),
      tax: numberValue(item.tax),
      total: numberValue(item.netAmount ?? item.net ?? item.total),
      // Sales Return reprint only (2026-09-24): the report row now carries
      // the persisted taxableBase (repository/reportsRepository.py::
      // get_sales_return_report -- same taxable_base column every line
      // has, margin or normal). Forward it so a reprinted return shows the
      // real taxable value, not the print component's qty*price fallback
      // (which would show the sale value, wrong for a margin line). Other
      // report/document types (invoice, purchase, ...) reprinted through
      // this same function are unaffected -- their rows carry no
      // taxableBase field, so this stays undefined for them exactly as
      // before.
      ...(printType === "sales_return" && item.taxableBase !== undefined
        ? { taxableAmount: numberValue(item.taxableBase), taxAmount: numberValue(item.taxAmount) }
        : {}),
    })),
    // Sales Report ("invoice") reprint: the report's Net Value is ex-tax AFTER discounts and EXCLUDES POS
    // Additional Charges, Collected Fees and the signed Round Off. The templates print Subtotal - Discount + Tax +
    // Adjustment = Total, so Subtotal = Net Value + Additional Charges + Collected Fees + Discount (discount is added back once, then the Discount row
    // takes it off once) and the signed Round Off is passed as `adjustment`. Every other document type is unchanged.
    subtotal:
      printType === "invoice"
        ? numberValue(row.netValue ?? fieldValue(row, ["Net Value", "Sub Total"])) +
          numberValue(fieldValue(row, ["Additional Charges"])) +
          numberValue(fieldValue(row, ["Collected Fees"])) +
          numberValue(fieldValue(row, ["Discount", "Discount Amount"]))
        : numberValue(row.netValue ?? fieldValue(row, ["Net Value", "Sub Total"])),
    ...(printType === "invoice" && numberValue(fieldValue(row, ["Round Off"])) !== 0
      ? { adjustment: numberValue(fieldValue(row, ["Round Off"])) }
      : {}),
    taxAmount: numberValue(row.taxAmount ?? fieldValue(row, ["Tax Amount"])),
    discount: numberValue(fieldValue(row, ["Discount", "Discount Amount"])),
    total: numberValue(row.netAmount ?? fieldValue(row, ["Net Amount", "Grand Total"])),
    amountInWords: "",
    terms: "",
    // Return documents: own number/date, original-invoice reference, saved
    // gross/currency/status (no-op for every other document type).
    ...returnReprintFields(row, printType),
    // Purchase / Purchase Return reprint (ACC-06G): Net Value is ex-tax AFTER the discount, so Subtotal = Net Value +
    // Discount (discount deducted once) and the signed Adjustment / Round Off is carried; Subtotal - Discount + Tax +
    // Adjustment then equals the saved Net Amount. Placed last so it also wins over the return Gross override.
    ...(printType === "purchase" || printType === "purchase_return" ? purchasePrintTotals(row) : {}),
  };
}

function purchasePrintTotals(row: any) {
  const discount = numberValue(fieldValue(row, ["Discount", "Discount Amount"]));
  const adjustment = numberValue(fieldValue(row, ["Adjustment", "Round Off"]));
  return {
    subtotal:
      numberValue(row.netValue ?? fieldValue(row, ["Net Value", "Sub Total"])) +
      numberValue(fieldValue(row, ["Additional Charges"])) +
      discount,
    ...(adjustment !== 0 ? { adjustment } : {}),
  };
}

export default function ReportListPage({ config }: { config: ReportPageConfig }) {
  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();
  const [printRow, setPrintRow] = useState<any | null>(null);

  const resolvedColumns: Column<any>[] =
    typeof config.columns === "function" ? config.columns() : config.columns;

  const resolvedData: any[] =
    typeof config.data === "function" ? config.data() : config.data;

  const { filteredData, applyFilter } = useTableFilter(resolvedData);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [sortAnnouncement, setSortAnnouncement] = useState("");

  const filterColumns = resolvedColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: t(col.label as string) }));

  const dateColKey = config.dateColumnKey ?? config.dateKey ?? "date";
  const amountKeys = config.amountKeys ?? [];
  const numberKeys = config.numberKeys ?? [];
  const totalKeys = config.totalKeys ?? [];

  const handleSort = (key: keyof any | string, label: string) => {
    const colKey = String(key);
    const nextOrder = sortKey === colKey && sortOrder === "asc" ? "desc" : "asc";
    setSortKey(colKey);
    setSortOrder(nextOrder);
    setSortAnnouncement(`Sorted by ${t(label)} ${nextOrder === "asc" ? "ascending" : "descending"}`);
  };

  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;
    const isNumeric = amountKeys.includes(sortKey) || numberKeys.includes(sortKey);
    const isDate = sortKey === dateColKey || sortKey === config.dateKey;
    const dir = sortOrder === "asc" ? 1 : -1;
    return [...filteredData].sort((a, b) => {
      const av = a?.[sortKey];
      const bv = b?.[sortKey];
      if (isNumeric) {
        return (parseTableAmount(av) - parseTableAmount(bv)) * dir;
      }
      if (isDate) {
        const at = Date.parse(String(av ?? "")) || 0;
        const bt = Date.parse(String(bv ?? "")) || 0;
        if (at !== bt) return (at - bt) * dir;
      }
      return String(av ?? "").localeCompare(String(bv ?? ""), undefined, {
        numeric: true,
        sensitivity: "base",
      }) * dir;
    });
  }, [filteredData, sortKey, sortOrder, amountKeys, numberKeys, dateColKey, config.dateKey]);

  const printColumns = resolvedColumns
    .filter((col) => col.key && col.label)
    .map((col) => {
      const key = col.key as string;
      const isAmount = amountKeys.includes(key);
      const isNumber = numberKeys.includes(key);
      const isDate = key === dateColKey;
      return {
        key,
        label: t(col.label as string),
        align: isAmount || isNumber ? ("right" as const) : ("left" as const),
        format: isDate
          ? ("date" as const)
          : isAmount
            ? ("currency" as const)
            : isNumber
              ? ("number" as const)
              : ("text" as const),
      };
    });

  const totals = config.computeCustomTotals
    ? config.computeCustomTotals(sortedData)
    : totalKeys.length > 0
      ? computeColumnTotals(sortedData, totalKeys, config.excludeFromTotals)
      : undefined;

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: t(config.title),
      subtitle: t(config.subtitle),
      columns: printColumns,
      rows: sortedData,
      ...(totals ? { totals } : {}),
    });
  };

  const csvCell = (value: unknown) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const handleExportCsv = () => {
    const header = printColumns.map((c) => csvCell(t(c.label))).join(",");
    const lines = sortedData.map((row) =>
      printColumns.map((c) => csvCell(row[c.key])).join(","),
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${config.breadcrumbType || "report"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSelectedPrint = async (printMode: PrintMode) => {
    if (!printRow) return;
    const documentPrintType = reportPrintTypes[config.breadcrumbType];

    if (documentPrintType) {
      let snapshot: Record<string, unknown>;
      try {
        snapshot = config.buildPrintData
          ? await config.buildPrintData(printRow)
          : await buildInvoicePrintData(printRow, documentPrintType);
      } catch (error) {
        // buildPrintData reports its own error; never open a print of nothing.
        if (config.buildPrintData) { setPrintRow(null); return; }
        throw error;
      }
      openPrintForm(documentPrintType, { ...snapshot, _printMode: printMode });
      setPrintRow(null);
      return;
    }

    openPrintForm("report", {
      title: t(config.title),
      subtitle: t(config.subtitleSingle ?? config.subtitle),
      columns: printColumns,
      rows: [printRow],
      printedAt: new Date().toLocaleString(),
      _printMode: printMode,
    });
    setPrintRow(null);
  };

  const actions = config.actions ?? { print: true };
  const showActions = Object.values(actions).some(Boolean);

  // Fragment is a stable component type, so an embedded page never remounts its children between renders.
  const Shell: React.ComponentType<{ children: ReactNode }> = config.embedded ? Fragment : Layout;
  const embedded = Boolean(config.embedded);

  return (
    <Shell>
      <div className={embedded ? "flex min-w-0 flex-col" : "flex min-h-[calc(100vh-96px)] min-w-0 flex-col space-y-3"}>
        {!embedded && <Breadcrumb type={config.breadcrumbType as any} />}

        <MineWhiteBody>
          <div className={embedded ? "flex min-w-0 flex-col" : "flex min-h-[calc(100vh-112px)] min-w-0 flex-col"}>
            <BillingHeaderCard
              type={config.breadcrumbType as any}
              title={t(config.title)}
              docNo={config.docNo}
              onCreateClick={
                config.createRoute ? () => navigate(config.createRoute!) : undefined
              }
              onPrintClick={handlePrintReport}
              onAction={(action) => {
                if (action === "export") handleExportCsv();
              }}
            />

            <SearchAndNavigateRow
              columns={filterColumns}
              showDate
              initialFromDate={config.initialFilters?.fromDate}
              initialToDate={config.initialFilters?.toDate}
              onFilter={(filters) => {
                config.onFilterChange?.(filters);
                applyFilter({
                  ...filters,
                  dateKey: config.serverDateFilter ? undefined : config.dateKey ?? "date",
                });
              }}
            />

            {config.filtersSlot ? (
              <div className="px-4 pt-3">
                {typeof config.filtersSlot === "function"
                  ? config.filtersSlot(sortedData)
                  : config.filtersSlot}
              </div>
            ) : null}

            <div className="flex min-h-0 min-w-0 w-full flex-1 p-4">
              <div className="relative min-h-[260px] min-w-0 w-full">
                {config.errorMessage && (
                  <div className="mb-3 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                    {t(config.errorMessage)}
                  </div>
                )}
                {config.renderBody ? (
                  config.renderBody(sortedData)
                ) : (
                  <NormalTable
                    columns={resolvedColumns}
                    data={sortedData}
                    loading={config.loading}
                    sortKey={sortKey}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                    sortAnnouncement={sortAnnouncement}
                    expandable={config.expandable}
                    renderExpanded={config.renderExpanded}
                    showActions={showActions}
                    pagination={config.pagination ?? true}
                    cardsBelowDesktop
                    actions={actions}
                    onActionClick={(type, row) => {
                      if (type === "print") {
                        setPrintRow(row);
                        return;
                      }
                      config.onActionClick?.(type, row);
                    }}
                    showTotal={totalKeys.length > 0}
                    totalKeys={totalKeys.length > 0 ? totalKeys : undefined}
                    excludeFromTotals={config.excludeFromTotals}
                    customTotals={config.computeCustomTotals ? totals : undefined}
                  />
                )}
                {config.footer && (
                  <div className="mt-3">
                    {typeof config.footer === "function"
                      ? config.footer(sortedData)
                      : config.footer}
                  </div>
                )}
              </div>
            </div>
          </div>
        </MineWhiteBody>
      </div>

      <PrinterTypeDialog
        open={Boolean(printRow)}
        onClose={() => setPrintRow(null)}
        onSelect={handleSelectedPrint}
      />
    </Shell>
  );
}
