import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import { NEUTRAL_FALLBACK_CURRENCY } from "../../utils/currencyFromCountry";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { usePrintModal } from "../../context/PrintModalContext";
import PrinterTypeDialog from "../../components/print/PrinterTypeDialog";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { usePrintableBanks } from "../../utils/printBankDetails";
import { buildSavedInvoicePrintSnapshot } from "../../utils/savedInvoicePrint";
import { getInvoiceById, type InvoiceOut } from "../../services/billing/invoiceService";
import toast from "react-hot-toast";

import { transactionColumns } from "../../components/columns/TransactionColumns";
import {
  getTransactionHistory,
  type TransactionOut,
} from "../../services/billing/TransactionHistoryService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { formatMoney } from "../../utils/currency";
import { parseStoredLocal } from "../../utils/localDate";

const INVOICE_DOC_TYPE = "invoice";

function formatLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const today = formatLocalDate(new Date());

type TransactionFieldBag = TransactionOut & {
  doc_no?: string;
  invoice_no?: string;
  billing_no?: string;
  number?: string;
};

function fmtDate(iso?: string, createdAt?: string): string {
  // A midnight value is a date-only document date: its day is authoritative (a backdated
  // invoice must not show its entry day), and it is not shifted by the browser time zone.
  const dateOnly = iso?.match(/^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.0+)?(?:Z|\+00:00)?$/);
  let source = iso || createdAt;
  if (dateOnly) {
    const [, year, month, day] = dateOnly.map(Number);
    const documentDay = new Date(year, month - 1, day);
    const entered = createdAt ? new Date(createdAt) : null;
    // Borrow the entry time only when the document was entered on its own date.
    if (!entered || entered.toDateString() !== documentDay.toDateString()) {
      return documentDay.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
    source = createdAt;
  }
  if (!source) return "—";

  // The document date is company-local time; only created_at is a real UTC instant.
  const date = (source === createdAt ? new Date(source) : parseStoredLocal(source)) ?? new Date(NaN);

  if (Number.isNaN(date.getTime())) return source;

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Backend now always resolves a real currency for every transaction
// (fresh doc, or legacy-row fallback via resolve_tenant_currency) -- this
// default only matters if a response somehow omits it entirely, so it
// stays neutral rather than assuming "INR" for a non-Indian tenant.
function fmtMoney(value?: number, currency = NEUTRAL_FALLBACK_CURRENCY): string {
  return `${currency} ${formatMoney(Number(value || 0))}`;
}

function isInvoiceTransaction(transaction: TransactionOut) {
  return String(transaction.doc_type || "").toLowerCase() === INVOICE_DOC_TYPE;
}

function getInvoiceNo(transaction: TransactionFieldBag) {
  return (
    transaction.doc_no ||
    transaction.invoice_no ||
    transaction.billing_no ||
    transaction.number ||
    `INV-${transaction.id}`
  );
}

function getPaymentMethod(method?: string) {
  const value = String(method || "").trim();
  return value ? value.toUpperCase() : "—";
}

function getInitials(name?: string) {
  const value = String(name || "").trim();

  if (!value) return "—";

  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function mapTransaction(transaction: TransactionOut) {
  const currency = transaction.currency || NEUTRAL_FALLBACK_CURRENCY;
  const invoiceNo = getInvoiceNo(transaction as TransactionFieldBag);

  return {
    id: `${transaction.doc_type}-${transaction.id}`,
    doc_type: transaction.doc_type,
    invoice: invoiceNo,
    customer: transaction.customer_name || "—",
    initials: getInitials(transaction.customer_name),
    date: fmtDate(transaction.date, transaction.created_at),
    rawDate: transaction.date || "",
    method: getPaymentMethod(transaction.payment_method),
    user: transaction.created_by || "-",
    branch: transaction.branch_name || "-",
    total: fmtMoney(transaction.sub_total, currency),
    discount: fmtMoney(transaction.discount_amount, currency),
    tax: fmtMoney(transaction.tax_amount, currency),
    adjustment: fmtMoney(transaction.adjustment_amount, currency),
    net: fmtMoney(transaction.grand_total, currency),
    status: (transaction.status || "-").toUpperCase(),

    info: [
      { label: "Document Type", value: "Invoice" },
      { label: "Invoice No", value: invoiceNo },
      { label: "Date", value: fmtDate(transaction.date, transaction.created_at) },
      { label: "Customer", value: transaction.customer_name || "—" },
      { label: "Phone", value: transaction.phone || "—" },
      { label: "TRN No", value: transaction.trn_no || "—" },
      { label: "Branch", value: transaction.branch_name || "—" },
      { label: "User", value: transaction.created_by || "-" },
      {
        label: "Payment Mode",
        value: getPaymentMethod(transaction.payment_method),
      },
      { label: "Tax Mode", value: transaction.tax_mode || "—" },
      { label: "Currency", value: currency },
      { label: "Sub Total", value: fmtMoney(transaction.sub_total, currency) },
      { label: "Tax Amount", value: fmtMoney(transaction.tax_amount, currency) },
      {
        label: "Discount",
        value: fmtMoney(transaction.discount_amount, currency),
      },
      {
        label: "Adjustment",
        value: fmtMoney(transaction.adjustment_amount, currency),
      },
      {
        label: "Grand Total",
        value: fmtMoney(transaction.grand_total, currency),
      },
      { label: "Status", value: (transaction.status || "—").toUpperCase() },
      ...(transaction.narration
        ? [{ label: "Narration", value: transaction.narration }]
        : []),
    ],

    details: transaction.items.map((item) => ({
      date: fmtDate(transaction.date, transaction.created_at),
      product: item.product_name,
      code: item.product_code || "—",
      qty: String(item.qty),
      unit: item.unit || "Nos",
      rate: fmtMoney(item.rate, currency),
      discount: `${item.discount_pct}%`,
      tax: `${item.tax_pct}%`,
      total: fmtMoney(item.amount, currency),
      taxAmount: fmtMoney(item.tax_amt, currency),
      net: fmtMoney(item.total, currency),
    })),

    _raw: transaction,
  };
}

export default function TransactionHistoryPage() {
  const { openPrintForm } = usePrintModal();
  const banks = usePrintableBanks();
  // Row whose saved invoice is being reprinted (opens the printer-type
  // chooser; the invoice is re-fetched by id so the print uses the saved
  // document, not the lighter report row).
  const [printRow, setPrintRow] = useState<any | null>(null);
  const [searchParams] = useSearchParams();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const statusParam = (searchParams.get("status") || "").trim().toLowerCase();
  const dateMode = searchParams.get("date");

  const defaultFrom = dateMode === "all" ? "" : today;
  const defaultTo = dateMode === "all" ? "" : today;
  const loadedRangeRef = useRef({ fromDate: defaultFrom, toDate: defaultTo });

  const loadTransactions = (params?: {
    from_date?: string;
    to_date?: string;
  }) => {
    setLoading(true);
    loadedRangeRef.current = {
      fromDate: params?.from_date || "",
      toDate: params?.to_date || "",
    };

    getTransactionHistory({
      ...params,
      doc_type: INVOICE_DOC_TYPE,
    })
      .then((res) => {
        const raw: TransactionOut[] = res?.data?.data ?? [];
        const mapped = raw
          .filter(isInvoiceTransaction)
          .sort((a, b) => {
            const cmp = String(b.date || "").localeCompare(String(a.date || ""));
            return cmp !== 0 ? cmp : b.id - a.id;
          })
          .map(mapTransaction);
        setTransactions(mapped);
      })
      .catch(() => {
        setTransactions([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (dateMode === "all") {
      loadTransactions();
      return;
    }

    loadTransactions({ from_date: today, to_date: today });
  }, [dateMode]);

  const { filteredData, applyFilter } = useTableFilter(transactions);
  const reportRows = useMemo(() => {
    if (!statusParam) return filteredData;

    return filteredData.filter(
      (row) => String(row.status || "").toLowerCase() === statusParam,
    );
  }, [filteredData, statusParam]);
  const statusLabel = statusParam ? `${statusParam.toUpperCase()} invoices` : "";
  // Search By > Branch picks from the branches in the loaded invoices.
  const branchOptions = useMemo(() => [...new Set(transactions.map((row) => String(row.branch || "")).filter(
    (name) => name && name !== "-"))].sort().map((name) => ({ value: name, label: name })), [transactions]);

  const filterColumns = transactionColumns
    .filter((column) => column.key && column.label)
    .map((column) => ({
      key: column.key as string,
      label: column.label as string,
    }));

  const handleSavedInvoicePrint = async (printMode: PrintMode) => {
    const invoiceId = Number(printRow?._raw?.id);
    setPrintRow(null);
    if (!invoiceId) return;
    try {
      const res = await getInvoiceById(invoiceId);
      const full: InvoiceOut | undefined = res?.data?.data;
      if (!full) throw new Error("missing invoice");
      openPrintForm("invoice", {
        ...(await buildSavedInvoicePrintSnapshot(full, banks)),
        _printMode: printMode,
      });
    } catch {
      toast.error("Failed to load invoice");
    }
  };

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: "Transaction Report",
      subtitle: "Billing invoices only",
      columns: [
        { key: "invoice", label: "Invoice No" },
        { key: "date", label: "Date & Time" },
        { key: "customer", label: "Customer" },
        { key: "method", label: "Method" },
        { key: "total", label: "Total", align: "right" },
        { key: "discount", label: "Discount", align: "right" },
        { key: "tax", label: "Tax", align: "right" },
        { key: "adjustment", label: "Adjustment", align: "right" },
        { key: "net", label: "Net Total", align: "right" },
        { key: "user", label: "User" },
        { key: "branch", label: "Branch" },
        { key: "status", label: "Status" },
      ],
      rows: reportRows,
      printedAt: new Date().toLocaleString(),
    });
  };

  const handleExportCsv = () => {
    const columns = [
      ["invoice", "Invoice No"],
      ["date", "Date & Time"],
      ["customer", "Customer"],
      ["method", "Method"],
      ["total", "Total"],
      ["discount", "Discount"],
      ["tax", "Tax"],
      ["adjustment", "Adjustment"],
      ["net", "Net Total"],
      ["user", "User"],
      ["branch", "Branch"],
      ["status", "Status"],
    ];
    const escapeCsv = (value: unknown) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [
      columns.map(([, label]) => escapeCsv(label)).join(","),
      ...reportRows.map((row) =>
        columns.map(([key]) => escapeCsv((row as any)[key])).join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "transaction-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="transaction_report" />
        <ModuleTabs type="billing" />

        <div className="min-w-0 rounded-xl bg-white shadow">
          <BillingHeaderCard
            type="transaction_report"
            title="Transaction Report"
            onPrintClick={handlePrintReport}
            onAction={(action) => {
              if (action === "export") handleExportCsv();
            }}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            selectOptionsByColumn={{ branch: branchOptions }}
            showDate
            initialFromDate={dateMode === "all" ? undefined : today}
            initialToDate={dateMode === "all" ? undefined : today}
            onFilter={(filters) => {
              if (!filters) {
                applyFilter(null);
                if (
                  loadedRangeRef.current.fromDate !== defaultFrom ||
                  loadedRangeRef.current.toDate !== defaultTo
                ) {
                  loadTransactions(
                    dateMode === "all"
                      ? undefined
                      : { from_date: today, to_date: today },
                  );
                }
                return;
              }
              const nextFrom = filters.fromDate || "";
              const nextTo = filters.toDate || "";
              applyFilter({ type: filters.type, value: filters.value });
              if (
                nextFrom !== loadedRangeRef.current.fromDate ||
                nextTo !== loadedRangeRef.current.toDate
              ) {
                loadTransactions({
                  from_date: nextFrom || undefined,
                  to_date: nextTo || undefined,
                });
              }
            }}
          />

          <div className="space-y-4 p-4">
            {statusLabel && (
              <div className="flex items-center justify-between rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-sm">
                <span className="font-semibold text-blue-800">Showing {statusLabel}</span>
                <span className="text-blue-700">{reportRows.length} record{reportRows.length === 1 ? "" : "s"}</span>
              </div>
            )}
            {loading ? (
              <div className="py-10 text-center text-sm text-gray-400">
                Loading transaction report...
              </div>
            ) : (
              <NormalTable
                columns={transactionColumns}
                data={reportRows}
                expandable
                showTotal
                totalKeys={["total", "discount", "tax", "adjustment", "net"]}
                excludeFromTotals={(row) => String(row.status || "").toUpperCase() === "CANCELLED"}
                pagination
                actions={{
                  print: true,
                  edit: false,
                  delete: false,
                }}
                onActionClick={(type, row) => {
                  if (type === "print") setPrintRow(row);
                }}
              />
            )}
          </div>
        </div>
      </div>

      <PrinterTypeDialog
        open={Boolean(printRow)}
        onClose={() => setPrintRow(null)}
        onSelect={handleSavedInvoicePrint}
      />
    </Layout>
  );
}
