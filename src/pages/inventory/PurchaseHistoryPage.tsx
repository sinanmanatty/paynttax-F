import Breadcrumb from "../../components/common/Breadcrumb";

import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import Layout from "../../components/layout/Layout";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { purchaseColumns } from "../../components/columns/purchaseColumns";

import { purchaseHistoryData } from "../../data/purchaseHistoryData";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function PurchaseHistoryPage() {

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(
    purchaseHistoryData
  );

  // ✅ FILTER COLUMNS
  const filterColumns =
    purchaseColumns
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

        {/* BREADCRUMB */}
        <Breadcrumb
          type="purchase_history"
        />

        {/* MODULE TABS */}
        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">

          {/* HEADER */}
          <BillingHeaderCard
            type="purchase_history"
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,

                // ✅ CHANGE DATE FIELD
                dateKey: "date",
              })
            }
          />

          {/* TABLE */}
          <div className="p-4 space-y-4">

            <NormalTable
              columns={purchaseColumns}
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