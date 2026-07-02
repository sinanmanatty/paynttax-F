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
import { usePrintModal } from "../../context/PrintModalContext";

export default function StockTableLayout({
  breadcrumbType,
  showTabs = false,
}: {
  breadcrumbType: "stock" | "stock_report";
  showTabs?: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(stockData);

  const filterColumns = stockColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = stockColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const finalData = statusFilter
    ? filteredData.filter((item) => item.status === statusFilter)
    : filteredData;

  const handlePrintStock = () => {
    openPrintForm("report", {
      title: breadcrumbType === "stock_report" ? "Stock Report" : "Stock",
      columns: printColumns,
      rows: finalData,
    });
  };

  const counts = {
    inStock: stockData.filter((i) => i.status === "IN STOCK").length,
    lowStock: stockData.filter((i) => i.status === "LOW STOCK").length,
    outStock: stockData.filter((i) => i.status === "OUT OF STOCK").length,
  };

  return (
    <div>
      <div className="mb-2">
        <Breadcrumb type={breadcrumbType} />
      </div>

      {showTabs && (
        <div className="mb-2">
          <ModuleTabs type="inventory" />
        </div>
      )}

      <MineWhiteBody>
        <BillingHeaderCard
          type={breadcrumbType}
          onPrintClick={handlePrintStock}
        />

        <div className="border-b border-gray-200 p-4">
          <CreditSummaryCards
            type="stock"
            counts={counts}
            onFilterClick={(status) => setStatusFilter(status)}
          />
        </div>

        <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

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
            onActionClick={(type, row) => {
              if (type === "print") {
                openPrintForm("report", {
                  title:
                    breadcrumbType === "stock_report" ? "Stock Report" : "Stock",
                  columns: printColumns,
                  rows: [row],
                });
              }
            }}
            showTotal
            totalKeys={["stock", "stockValue"]}
          />
        </div>
      </MineWhiteBody>
    </div>
  );
}