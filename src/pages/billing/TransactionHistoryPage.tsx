// pages/billing/TransactionHistoryPage.tsx

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePrintModal } from "../../context/PrintModalContext";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";

import { transactionColumns } from "../../components/columns/TransactionColumns";
import {
  getTransactionHistory,
  type TransactionOut,
} from "../../services/billing/TransactionHistoryService";
import { useTableFilter } from "../../components/hooks/useTableFilter";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtMoney(n: number, currency = "INR"): string {
  return `${currency} ${n.toFixed(2)}`;
}

const DOC_TYPE_LABELS: Record<string, string> = {
  invoice:       "Invoice",
  sales_return:  "Sales Return",
  credit_note:   "Credit Note",
  sales_order:   "Sales Order",
  delivery_note: "Delivery Note",
  quotation:     "Quotation",
  proforma:      "Proforma Invoice",
};

// ─── Map real Transaction → table row (info + details for expanded panel) ────

function mapTransaction(t: TransactionOut) {
  const currency = t.currency || "INR";

  return {
    id:       `${t.doc_type}-${t.id}`,
    type:     DOC_TYPE_LABELS[t.doc_type] ?? t.doc_type,
    doc_type: t.doc_type,
    invoice:  t.doc_no,
    customer: t.customer_name || "—",
    date:     fmtDate(t.date),
    total:    fmtMoney(t.sub_total, currency),
    vat:      fmtMoney(t.tax_amount, currency),
    grand:    fmtMoney(t.grand_total, currency),
    status:   (t.status || "—").toUpperCase(),

    // ── Info panel (left-side label/value pairs) ──────────────────────────
    info: [
      { label: "Document Type", value: DOC_TYPE_LABELS[t.doc_type] ?? t.doc_type },
      { label: "Document No",   value: t.doc_no },
      { label: "Date",          value: fmtDate(t.date) },
      { label: "Customer",      value: t.customer_name || "—" },
      { label: "Phone",         value: t.phone || "—" },
      { label: "TRN No",        value: t.trn_no || "—" },
      { label: "Branch",        value: t.branch_name || "—" },
      { label: "Payment Mode",  value: t.payment_method || "—" },
      { label: "Tax Mode",      value: t.tax_mode || "—" },
      { label: "Currency",      value: currency },
      { label: "Sub Total",     value: fmtMoney(t.sub_total, currency) },
      { label: "Tax Amount",    value: fmtMoney(t.tax_amount, currency) },
      { label: "Discount",      value: fmtMoney(t.discount_amount, currency) },
      { label: "Adjustment",    value: fmtMoney(t.adjustment_amount, currency) },
      { label: "Grand Total",   value: fmtMoney(t.grand_total, currency) },
      { label: "Status",        value: (t.status || "—").toUpperCase() },
      ...(t.narration ? [{ label: "Narration", value: t.narration }] : []),
    ],

    // ── Details panel (item rows table) ──────────────────────────────────
    details: t.items.map((item) => ({
      date:    fmtDate(t.date),
      product: item.product_name,
      code:    item.product_code || "—",
      qty:     String(item.qty),
      unit:    item.unit || "Nos",
      rate:    fmtMoney(item.rate, currency),
      dis:     `${item.discount_pct}%`,
      tax:     `${item.tax_pct}%`,
      total:   fmtMoney(item.amount, currency),
      vat:     fmtMoney(item.tax_amt, currency),
      net:     fmtMoney(item.total, currency),
    })),

    // Keep raw transaction for the print page
    _raw: t,
  };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TransactionHistoryPage() {

  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();

  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading]           = useState(true);

  // ── Load transactions ─────────────────────────────────────────────────────
  const loadTransactions = (params?: { from_date?: string; to_date?: string }) => {
    setLoading(true);
    getTransactionHistory(params)
      .then((res) => {
        const raw: TransactionOut[] = res?.data?.data ?? [];
        setTransactions(raw.map(mapTransaction));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  // ── Table filter (column search) ──────────────────────────────────────────
  const { filteredData, applyFilter } = useTableFilter(transactions);

  const filterColumns = transactionColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key:   col.key as string,
      label: col.label as string,
    }));

  const handlePrintTransaction = (row: any) => {
    openPrintForm("invoice", row._raw ?? row);
  };

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb type="transaction_report" />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard
            type="transaction_report"
            showDropdownControls={false}
          />

          {/* SEARCH + DATE FILTER */}
          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) => {
              // Date filter → re-fetch from backend with date params
              if (filters.from_date || filters.to_date) {
                loadTransactions({
                  from_date: filters.from_date,
                  to_date:   filters.to_date,
                });
              } else {
                // Column text filter → client-side via useTableFilter
                applyFilter({ ...filters, dateKey: "date" });
              }
            }}
          />

          <div className="p-4 space-y-4">
            {loading ? (
              <div className="py-10 text-center text-gray-400 text-sm">
                Loading transaction report...
              </div>
            ) : (
              <NormalTable
                columns={transactionColumns}
                data={filteredData}
                expandable
                pagination={true}
                actions={{
                  print:  true,
                  edit:   false,
                  delete: false,
                }}
                onActionClick={(type, row) => {
                  if (type === "print") {
                    handlePrintTransaction(row);
                  }
                }}
              />
            )}
          </div>

        </div>
      </div>
    </Layout>
  );
}
