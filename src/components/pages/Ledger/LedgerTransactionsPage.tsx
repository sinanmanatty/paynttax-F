import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";

import Layout from "../../../components/layout/Layout";
import Breadcrumb from "../../../components/common/Breadcrumb";
import ModuleTabs from "../../../components/common/ModuleTabs";
import NormalTable from "../../../components/Billing/NormalTable";
import SearchAndNavigateRow from "../../../components/Billing/SearchAndNavigateRow";
import BillingHeaderCard from "../../../components/Billing/BillingHeaderCard";
import { useTableFilter } from "../../../components/common/useTableFilter";

import {
  customerCashData,
  customerCreditData,
  supplierCashData,
  supplierCreditData,
} from "../../../data/Billing/TransactionData";

import {
  cashTransactionColumns,
  creditTransactionColumns,
} from "./TransactionColumns";

export default function LedgerTransactionsPage() {
  const { type } = useParams(); // customer / supplier
const isCustomer = type === "customer";
  // ✅ TAB STATE
  const [tab, setTab] = useState<"cash" | "credit">("cash");

  // ✅ DYNAMIC DATA
  const rawData =
    isCustomer
      ? tab === "cash"
        ? customerCashData
        : customerCreditData
      : tab === "cash"
        ? supplierCashData
        : supplierCreditData;

  // ✅ FILTER HOOK (IMPORTANT)
  const { filteredData, applyFilter } = useTableFilter(rawData);

  // ✅ RESET FILTER WHEN TAB / TYPE CHANGE
  useEffect(() => {
    applyFilter(null);
  }, [tab, type]);

  // ✅ DYNAMIC COLUMNS
  const tableColumns =
    tab === "cash"
      ? cashTransactionColumns
      : creditTransactionColumns;

  // ✅ FILTER COLUMNS
  const filterColumns = tableColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  // ✅ TITLE
  const title = isCustomer
    ? "Customer Fund Transactions"
    : "Supplier Fund Transactions";


  return (
    <Layout>
      <div className="space-y-2">

        {/* ✅ BREADCRUMB */}
        <Breadcrumb
          type="ledger_fund"
          parent={{
            label: "Ledger Fund",
            path: "/user/billing/ledger",
          }}
          label={
            isCustomer
              ? "Customer Transactions"
              : "Supplier Transactions"
          }
        />

        {/* ✅ MODULE TABS */}
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          {/* ✅ HEADER */}

          <div className="space-y-2">
            <BillingHeaderCard
              type="ledger_fund"
              title={title}
            />
            <div className="px-4">
              <div className="flex  justify-between items-center ">

                {/* LEFT: TABS */}
                <div className="flex border-b border-gray-300 gap-6 text-xs">
                  <button
                    onClick={() => setTab("cash")}
                    className={`pb-1 ${tab === "cash"
                      ? "border-b-2 border-blue-600 text-blue-600"
                      : "text-gray-500"
                      }`}
                  >
                    Cash Statement
                  </button>

                  <button
                    onClick={() => setTab("credit")}
                    className={`pb-1 ${tab === "credit"
                      ? "border-b-2 border-blue-600 text-blue-600"
                      : "text-gray-500"
                      }`}
                  >
                    Credit Statement
                  </button>
                </div>
              </div>
            </div>

            {/* ✅ SEARCH */}
            <SearchAndNavigateRow
              columns={filterColumns}
              onFilter={applyFilter}
              showDate
            />

            {/* ✅ TABLE */}
            <div className="p-4 pt-0 overflow-x-auto">
              <NormalTable
                columns={tableColumns}
                data={filteredData}
                pagination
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