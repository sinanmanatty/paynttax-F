// components/reports/ledger/LedgerReportPage.tsx

import Layout from "../../layout/Layout";

import Breadcrumb from "../../common/Breadcrumb";
import ModuleTabs from "../../common/ModuleTabs";

import BillingHeaderCard from "../../Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../Billing/SearchAndNavigateRow";

import NormalTable from "../../Billing/NormalTable";

import { useTableFilter } from "../../hooks/useTableFilter";

import {
  ledgerReportColumns,
} from "./ledgerReportColumns";

import {
  customerLedgerReportData,
  supplierLedgerReportData,
} from "../../../data/Billing/ledgerFundReportData";

import { useParams } from "react-router-dom";

export default function LedgerReportPage() {

  const { type } = useParams();

  const isCustomer =
    type === "customer";

  // ✅ REPORT DATA
  const reportData = isCustomer
    ? customerLedgerReportData
    : supplierLedgerReportData;

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(reportData);

  // ✅ FILTER OPTIONS
  const filterColumns =
    ledgerReportColumns
      .filter(
        (col) => col.key && col.label
      )
      .map((col) => ({
        key: col.key as string,
        label: col.label,
      }));

  // ✅ TITLE
  const title = isCustomer
    ? "Customer Ledger Report"
    : "Supplier Ledger Report";

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb
          type="ledger_fund"
          parent={{
            label: "Ledger Fund",
            path:
              "/billing/ledger",
          }}
          label={title}
        />

        <ModuleTabs type="billing" />

        <div className="bg-white space-y-2 rounded-xl shadow">

          {/* HEADER */}
          <BillingHeaderCard
            type="ledger_fund"
            title={title}
          />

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
          <div className="p-4 pt-0">
            <NormalTable
              columns={
                ledgerReportColumns
              }
              data={filteredData}
              showTotal
              expandable
              totalKeys={[
                "payments",
              ]}
              actions={{
                print: true,
              }}
            />
          </div>

        </div>
      </div>
    </Layout>
  );
}