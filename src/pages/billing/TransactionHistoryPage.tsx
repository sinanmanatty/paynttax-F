import { useEffect, useMemo, useState } from "react";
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

function fmtDate(iso?: string): string {
  if (!iso) return "—";

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return iso;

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
  return `${currency} ${Number(value || 0).toFixed(2)}`;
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
    date: fmtDate(transaction.date),
    rawDate: transaction.date || "",
    method: getPaymentMethod(transaction.payment_method),
    total: fmtMoney(transaction.sub_total, currency),
    discount: fmtMoney(transaction.discount_amount, currency),
    tax: fmtMoney(transaction.tax_amount, currency),
    net: fmtMoney(transaction.grand_total, currency),
    status: (transaction.status || "-").toUpperCase(),

    info: [
      { label: "Document Type", value: "Invoice" },
      { label: "Invoice No", value: invoiceNo },
      { label: "Date", value: fmtDate(transaction.date) },
      { label: "Customer", value: transaction.customer_name || "—" },
      { label: "Phone", value: transaction.phone || "—" },
      { label: "TRN No", value: transaction.trn_no || "—" },
      { label: "Branch", value: transaction.branch_name || "—" },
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
      date: fmtDate(transaction.date),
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

  const loadTransactions = (params?: {
    from_date?: string;
    to_date?: string;
  }) => {
    setLoading(true);

    getTransactionHistory({
      ...params,
      doc_type: INVOICE_DOC_TYPE,
    })
      .then((res) => {
        const raw: TransactionOut[] = res?.data?.data ?? [];
        setTransactions(raw.filter(isInvoiceTransaction).map(mapTransaction));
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
        { key: "net", label: "Net Total", align: "right" },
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
      ["net", "Net Total"],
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

        <div className="rounded-xl bg-white shadow">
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
            showDate
            initialFromDate={dateMode === "all" ? undefined : today}
            initialToDate={dateMode === "all" ? undefined : today}
            onFilter={(filters) => {
              if (filters?.fromDate || filters?.toDate) {
                loadTransactions({
                  from_date: filters.fromDate,
                  to_date: filters.toDate,
                });
              } else if (!filters) {
                loadTransactions({ from_date: today, to_date: today });
              } else {
                applyFilter({ ...filters, dateKey: "rawDate" });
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
