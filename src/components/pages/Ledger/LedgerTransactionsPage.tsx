// pages/billing/LedgerTransactionsPage.tsx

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

  const { type } = useParams();

  const isCustomer =
    type === "customer";

  // ✅ TAB STATE
  const [tab, setTab] =
    useState<"cash" | "credit">(
      "cash"
    );

  // ✅ DYNAMIC DATA
  const rawData = isCustomer
    ? tab === "cash"
      ? customerCashData
      : customerCreditData
    : tab === "cash"
      ? supplierCashData
      : supplierCreditData;

  // ✅ FILTER HOOK
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(rawData);

  // ✅ RESET FILTER
  useEffect(() => {
    applyFilter();
  }, [tab, type]);

  // ✅ TABLE COLUMNS
  const tableColumns =
    tab === "cash"
      ? cashTransactionColumns
      : creditTransactionColumns;

  // ✅ FILTER COLUMNS
  const filterColumns =
    tableColumns
      .filter(
        (col) => col.key && col.label
      )
      .map((col) => ({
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

        {/* BREADCRUMB */}
        <Breadcrumb
          type="ledger_fund"
          parent={{
            label: "Ledger Fund",
            path:
              "/billing/ledger",
          }}
          label={
            isCustomer
              ? "Customer Transactions"
              : "Supplier Transactions"
          }
        />

        {/* MODULE TABS */}
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <div className="space-y-2">

            {/* HEADER */}
            <BillingHeaderCard
              type="ledger_fund"
              title={title}
            />

            {/* TAB SWITCH */}
            <div className="px-4">
              <div className="flex justify-between items-center">

                <div className="flex border-b border-gray-300 gap-6 text-xs">

                  {/* CASH */}
                  <button
                    onClick={() =>
                      setTab("cash")
                    }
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
                    onClick={() =>
                      setTab("credit")
                    }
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

              <NormalTable
                columns={tableColumns}
                data={filteredData}
                pagination
                showTotal
                totalKeys={[
                  "payments",
                ]}
                showActions={false}
              />

            </div>

          </div>
        </div>
      </div>
    </Layout>
  );
}