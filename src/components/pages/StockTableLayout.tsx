import { useState } from "react";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";

import ModuleTabs from "../../components/common/ModuleTabs";

import { stockColumns } from "../../components/columns/stockColumns";

import { stockData } from "../../data/stockData";

import { useTableFilter } from "../hooks/useTableFilter";

export default function StockTableLayout({
  breadcrumbType,
  showTabs = false,
}: {
  breadcrumbType:
  | "stock"
  | "stock_report";

  showTabs?: boolean;
}) {

  // ✅ STATUS FILTER
  const [
    statusFilter,
    setStatusFilter,
  ] = useState<string | null>(
    null
  );

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(stockData);

  // ✅ FILTER COLUMNS
  const filterColumns =
    stockColumns
      .filter(
        (col) => col.key && col.label
      )
      .map((col) => ({
        key: col.key as string,
        label: col.label,
      }));

  // ✅ FINAL DATA
  const finalData = statusFilter
    ? filteredData.filter(
      (item) =>
        item.status ===
        statusFilter
    )
    : filteredData;

  // ✅ COUNTS
  const counts = {
    inStock:
      stockData.filter(
        (i) =>
          i.status ===
          "IN STOCK"
      ).length,

    lowStock:
      stockData.filter(
        (i) =>
          i.status ===
          "LOW STOCK"
      ).length,

    outStock:
      stockData.filter(
        (i) =>
          i.status ===
          "OUT OF STOCK"
      ).length,
  };

  return (
    <div>

      {/* BREADCRUMB */}
      <div className="mb-2">
        <Breadcrumb
          type={breadcrumbType}
        />
      </div>

      {/* MODULE TABS */}
      {showTabs && (
        <div className="mb-2">
          <ModuleTabs type="inventory" />
        </div>
      )}

      <MineWhiteBody>

        {/* HEADER */}
        <BillingHeaderCard
          type={breadcrumbType}
        />

        {/* CARDS */}
        <div className="p-4 border-b border-gray-200">

          <CreditSummaryCards
            type="stock"
            counts={counts}
            onFilterClick={(
              status
            ) =>
              setStatusFilter(
                status
              )
            }
          />

        </div>

        {/* SEARCH */}
        <SearchAndNavigateRow
          columns={filterColumns}
          onFilter={applyFilter}
        />

        {/* TABLE */}
        <div className="p-4">

          <NormalTable
            columns={stockColumns}
            data={finalData}
            expandable
            pagination={true}
            showActions
            actions={{
              print: true,
            }}
            showTotal
            totalKeys={[
              "stock",
              "stockValue",
            ]}
          />

        </div>

      </MineWhiteBody>
    </div>
  );
}