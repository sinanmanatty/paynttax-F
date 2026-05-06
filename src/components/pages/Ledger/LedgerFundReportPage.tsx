import Layout from "../../layout/Layout";
import Breadcrumb from "../../common/Breadcrumb";
import ModuleTabs from "../../common/ModuleTabs";
import BillingHeaderCard from "../../Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../Billing/SearchAndNavigateRow";
import NormalTable from "../../Billing/NormalTable";

import { useTableFilter } from "../../common/useTableFilter";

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

  const isCustomer = type === "customer";

  const reportData = isCustomer
    ? customerLedgerReportData
    : supplierLedgerReportData;

  const {
    filteredData,
    applyFilter,
  } = useTableFilter(reportData);

  const filterColumns = ledgerReportColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  const title = isCustomer
    ? "Customer Ledger Report"
    : "Supplier Ledger Report";

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb
          type="ledger_report"
          parent={{
            label: "Ledger Fund",
            path: "/user/billing/ledger",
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
            onFilter={applyFilter}
            showDate
          />

          {/* TABLE */}
          <div className="p-4 pt-0">
            <NormalTable
              columns={ledgerReportColumns}
              data={filteredData}
              showTotal
              expandable
              totalKeys={["payments"]}
              actions={{ print: true }}

            />
          </div>

        </div>
      </div>
    </Layout>
  );
}