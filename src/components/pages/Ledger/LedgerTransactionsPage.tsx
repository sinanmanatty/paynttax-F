// pages/billing/LedgerTransactionsPage.tsx — BACKEND ONLY (no mock data)
//
// ⚠️ IMPORTANT: rename your service file to remove the trailing space:
//    "services/billing/Ledgerservice .ts"  →  "services/billing/ledgerService.ts"
// and update the import below to match.

import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";

import Layout from "../../../components/layout/Layout";
import Breadcrumb from "../../../components/common/Breadcrumb";
import ModuleTabs from "../../../components/common/ModuleTabs";
import NormalTable from "../../../components/Billing/NormalTable";
import SearchAndNavigateRow from "../../../components/Billing/SearchAndNavigateRow";
import BillingHeaderCard from "../../../components/Billing/BillingHeaderCard";

import { useTableFilter } from "../../hooks/useTableFilter";

import {
  getCustomerCashTransactions,
  getCustomerCreditTransactions,
  getSupplierCashTransactions,
  getSupplierCreditTransactions,
} from "../../../services/billing/Ledgerservice ";

import {
  cashTransactionColumns,
  creditTransactionColumns,
} from "./TransactionColumns";

export default function LedgerTransactionsPage() {
  const { type } = useParams();
  const isCustomer = type === "customer";

  const [tab, setTab] = useState<"cash" | "credit">("cash");
  const [transactionData, setTransactionData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ─── FETCH FROM BACKEND ─────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const fetchTransactions = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = isCustomer
          ? tab === "cash"
            ? await getCustomerCashTransactions()
            : await getCustomerCreditTransactions()
          : tab === "cash"
            ? await getSupplierCashTransactions()
            : await getSupplierCreditTransactions();

        if (cancelled) return;

        if (response.data.success) {
          setTransactionData(response.data.data);
        } else {
          setTransactionData([]);
          setError(response.data.detail || "Failed to load transactions");
        }
      } catch (err: any) {
        if (cancelled) return;
        setTransactionData([]);
        setError(
          err.response?.data?.detail ||
            err.message ||
            "Error loading transactions"
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchTransactions();
    return () => {
      cancelled = true;
    };
  }, [tab, isCustomer]);

  // ─── FILTER ─────────────────────────────────────────────────────────────
  const { filteredData, applyFilter } = useTableFilter(transactionData);

  const tableColumns =
    tab === "cash" ? cashTransactionColumns : creditTransactionColumns;

  const filterColumns = tableColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label }));

  const title = isCustomer
    ? "Customer Fund Transactions"
    : "Supplier Fund Transactions";

  // ─── RENDER ─────────────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb
          type="ledger_fund"
          parent={{ label: "Ledger Fund", path: "/billing/ledger" }}
          label={isCustomer ? "Customer Transactions" : "Supplier Transactions"}
        />

        <ModuleTabs type="billing" />

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
            <p className="text-sm text-red-700">⚠ {error}</p>
          </div>
        )}

        <div className="bg-white rounded-xl shadow">
          <div className="space-y-2">
            <BillingHeaderCard type="ledger_fund" title={title} />

            {/* TAB SWITCH */}
            <div className="px-4">
              <div className="flex justify-between items-center">
                <div className="flex border-b border-gray-300 gap-6 text-xs">
                  <button
                    onClick={() => setTab("cash")}
                    className={`pb-1 ${
                      tab === "cash"
                        ? "border-b-2 border-blue-600 text-blue-600"
                        : "text-gray-500"
                    }`}
                  >
                    Cash Statement
                  </button>
                  <button
                    onClick={() => setTab("credit")}
                    className={`pb-1 ${
                      tab === "credit"
                        ? "border-b-2 border-blue-600 text-blue-600"
                        : "text-gray-500"
                    }`}
                  >
                    Credit Statement
                  </button>
                </div>
              </div>
            </div>

            <SearchAndNavigateRow
              columns={filterColumns}
              showDate
              onFilter={(filters) =>
                applyFilter({ ...filters, dateKey: "date" })
              }
            />

            <div className="p-4 pt-0 overflow-x-auto">
              <NormalTable
                columns={tableColumns}
                data={filteredData}
                pagination
                loading={loading}
                showTotal
                totalKeys={["payments"]}
                showActions={false}
              />
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}