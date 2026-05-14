// pages/Billing/LedgerVoucherPage.tsx

import Layout from "../../../components/layout/Layout";

import Breadcrumb from "../../../components/common/Breadcrumb";

import ModuleTabs from "../../../components/common/ModuleTabs";

import NormalTable from "../../../components/Billing/NormalTable";

import BillingHeaderCard from "../../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../../components/Billing/SearchAndNavigateRow";

import { useTableFilter } from "../../hooks/useTableFilter";

import {
  ledgerVoucherColumns,
} from "../../../components/pages/Ledger/ledgerVoucherColumns";

import {
  ledgerVoucherData,
} from "../../../data/Billing/ledgerVoucherData";

export default function LedgerVoucherPage() {

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(
    ledgerVoucherData
  );

  // ✅ FILTER COLUMNS
  const filterColumns =
    ledgerVoucherColumns
      .filter(
        (col) => col.key && col.label
      )
      .map((col) => ({
        key: col.key as string,
        label: col.label,
      }));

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
          label="Voucher"
        />

        {/* MODULE TABS */}
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          {/* HEADER */}
          <BillingHeaderCard
            type="ledger_fund"
            title="Ledger Voucher"
          />

          <div className="space-y-4">

            {/* SEARCH */}
            <SearchAndNavigateRow
              columns={filterColumns}
              onFilter={applyFilter}
            />

            {/* TABLE */}
            <div className="p-4 pt-0 overflow-x-auto">

              <NormalTable
                columns={
                  ledgerVoucherColumns
                }
                data={filteredData}
                actions={{
                  print: true,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}