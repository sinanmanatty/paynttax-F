// pages/billing/LedgerTransactionsPage.tsx

import { useLocation, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";

import Breadcrumb from "../../../components/common/Breadcrumb";

import ModuleTabs from "../../../components/common/ModuleTabs";

import NormalTable from "../../../components/Billing/NormalTable";

import SearchAndNavigateRow from "../../../components/Billing/SearchAndNavigateRow";

import BillingHeaderCard from "../../../components/Billing/BillingHeaderCard";

import { useTableFilter } from "../../hooks/useTableFilter";

import {
  cashTransactionColumns,
  creditTransactionColumns,
  customerCreditTransactionColumns,
} from "./TransactionColumns";
import {
  getCustomerCashTransactions,
  getCustomerCreditTransactions,
  getSupplierCashTransactions,
  getSupplierCreditTransactions,
} from "../../../services/billing/ledgerService";

export default function LedgerTransactionsPage() {
  const { type } = useParams();
  const location = useLocation();
  const state = location.state as
    | { ledgerId?: number; ledgerName?: string; label?: string }
    | null;

  const isCustomer = type === "customer";
  const ledgerId = state?.ledgerId;

  // ✅ TAB STATE
  const [tab, setTab] = useState<"cash" | "credit">("cash");

  // ✅ DYNAMIC DATA
  const [rawData, setRawData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // ✅ FILTER HOOK
  const { filteredData, applyFilter } = useTableFilter(rawData);

  useEffect(() => {
    const loadTransactions = async () => {
      setLoading(true);

      try {
        const response = isCustomer
          ? tab === "cash"
            ? await getCustomerCashTransactions(ledgerId)
            : await getCustomerCreditTransactions(ledgerId)
          : tab === "cash"
            ? await getSupplierCashTransactions(ledgerId)
            : await getSupplierCreditTransactions(ledgerId);

        setRawData(response.data?.data ?? []);
      } catch {
        setRawData([]);
        toast.error("Failed to load ledger transactions");
      } finally {
        setLoading(false);
      }
    };

    void loadTransactions();
  }, [isCustomer, ledgerId, tab]);

  // ✅ RESET FILTER
  useEffect(() => {
    applyFilter();
  }, [tab, type]);

  // ✅ TABLE COLUMNS
  const tableColumns =
    tab === "cash"
      ? cashTransactionColumns
      : isCustomer
        ? customerCreditTransactionColumns(filteredData)
        : creditTransactionColumns;

  const totalKeys =
    tab === "cash" ? ["payments"] : ["due", "payments", "creditNote", "balance"];

  // ✅ FILTER COLUMNS
  const filterColumns = tableColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label,
    }));

  // ✅ TITLE
  const title = isCustomer
    ? "Customer Fund Transactions"
    : "Supplier Fund Transactions";
  const pageTitle = state?.ledgerName ? `${title} - ${state.ledgerName}` : title;

  return (
    <Layout>
      <div className="space-y-2">
        {/* BREADCRUMB */}
        <Breadcrumb
          type="ledger_fund"
          parent={{
            label: "Ledger Fund",
            path: "/billing/ledger",
          }}
          label={isCustomer ? "Customer Transactions" : "Supplier Transactions"}
        />

        {/* MODULE TABS */}
        <ModuleTabs type="billing" />

        <div className="min-w-0 bg-white rounded-xl shadow">
          <div className="space-y-2">
            {/* HEADER */}
            <BillingHeaderCard type="ledger_fund" title={pageTitle} />

            {/* TAB SWITCH */}
            <div className="px-4">
              <div className="flex justify-between items-center">
                <div className="flex border-b border-gray-300 gap-6 text-xs">
                  {/* CASH */}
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

                  {/* CREDIT */}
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

            {/* SEARCH */}
            <SearchAndNavigateRow
              columns={filterColumns}
              showDate
              onFilter={(filters) =>
                applyFilter({
                  ...filters,

                  // ✅ DATE FIELD
                  dateKey: "date",
                })
              }
            />

            {/* TABLE */}
            <div className="p-4 pt-0 overflow-x-auto">
              {loading ? (
                <div className="flex min-h-[calc(100vh-335px)] items-center justify-center rounded-lg border border-gray-300 bg-white text-sm text-slate-500">
                  Loading {tab === "cash" ? "cash" : "credit"} statement...
                </div>
              ) : (
                <NormalTable
                  columns={tableColumns}
                  data={filteredData}
                  pagination
                  showTotal
                  totalKeys={totalKeys as any}
                  showActions={false}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
