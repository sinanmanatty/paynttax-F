// pages/billing/TransactionHistoryPage.tsx

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { transactionColumns } from "../../components/columns/TransactionColumns";

import { transactionData } from "../../data/transactionData";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function TransactionHistoryPage() {

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(transactionData);

  // ✅ FILTER OPTIONS
  const filterColumns =
    transactionColumns
      .filter(
        (col) => col.key && col.label
      )
      .map((col) => ({
        key: col.key as string,
        label: col.label as string,
      }));

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb
          type="transaction_history"
        />

        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          {/* HEADER */}
          <BillingHeaderCard
            type="transaction_history"
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,
                dateKey: "date",
              })
            }
          />

          {/* TABLE */}
          <div className="p-4 space-y-4">
            <NormalTable
              columns={
                transactionColumns
              }
              data={filteredData}
              expandable
              pagination={true}
              actions={{
                print: true,
                edit: false,
                delete: false,
              }}
            />
          </div>

        </div>
      </div>
    </Layout>
  );
}