// TransactionHistoryPage.tsx
import { useState } from "react";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Layout from "../../components/layout/Layout";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { transactionColumns } from "../../components/columns/TransactionColumns";
import { transactionData } from "../../data/transactionData";

export default function TransactionHistoryPage() {
  const [filteredData, setFilteredData] = useState(transactionData);

  // ✅ Build filter options directly from transactionColumns
  // Only include columns that have a string `key` (skip action/button columns)
  const filterColumns = transactionColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(transactionData);
      return;
    }
    let result = [...transactionData];
    if (filters.type && filters.value) {
      result = result.filter((item: any) =>
        item[filters.type]?.toString().toLowerCase().includes(filters.value.toLowerCase())
      );
    }
    if (filters.fromDate) {
      result = result.filter(
        (item: any) => new Date(item.date) >= new Date(filters.fromDate)
      );
    }
    if (filters.toDate) {
      result = result.filter(
        (item: any) => new Date(item.date) <= new Date(filters.toDate)
      );
    }
    setFilteredData(result);
  };

  return (
    <Layout>
      <div className=" space-y-2">
        <Breadcrumb type={"transaction_history"} />
        <ModuleTabs type="billing" />
        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard type={"transaction_history"} />

          {/* ✅ Pass filterColumns — auto-built from this page's transactionColumns */}
          <SearchAndNavigateRow columns={filterColumns} onFilter={handleFilter} showDate />

          <div className="p-4 space-y-4">
            <NormalTable
              columns={transactionColumns}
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