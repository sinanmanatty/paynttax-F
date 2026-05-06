import { useState } from "react";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Layout from "../../components/layout/Layout";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";

import { purchaseColumns } from "../../components/columns/purchaseColumns";
import { purchaseHistoryData } from "../../data/purchaseHistoryData";

export default function PurchaseHistoryPage() {
  const [filteredData, setFilteredData] = useState(purchaseHistoryData);

  // ✅ Build filter options from purchaseColumns (same as transaction)
  const filterColumns = purchaseColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC (same pattern)
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(purchaseHistoryData);
      return;
    }

    let result = [...purchaseHistoryData];

    // 🔍 TEXT FILTER
    if (filters.type && filters.value) {
      result = result.filter((item: any) =>
        item[filters.type]
          ?.toString()
          .toLowerCase()
          .includes(filters.value.toLowerCase())
      );
    }

    // 📅 FROM DATE
    if (filters.fromDate) {
      result = result.filter(
        (item: any) =>
          new Date(item.date) >= new Date(filters.fromDate)
      );
    }

    // 📅 TO DATE
    if (filters.toDate) {
      result = result.filter(
        (item: any) =>
          new Date(item.date) <= new Date(filters.toDate)
      );
    }

    setFilteredData(result);
  };

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb type="purchase_history" />

        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type="purchase_history" />

          {/* ✅ SAME COMPONENT (AUTO FILTER) */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
            showDate
          />

          <div className="p-4 space-y-4">

            <NormalTable
              columns={purchaseColumns}
              data={filteredData}
              expandable
              actions={{ print: true, edit: false, delete: false }}
            />

          </div>
        </div>

      </div>
    </Layout>
  );
}