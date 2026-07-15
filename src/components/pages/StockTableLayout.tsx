import { useEffect, useState } from "react";

import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import ModuleTabs from "../../components/common/ModuleTabs";

import { stockColumns } from "../../components/columns/stockColumns";
import type { StockRow } from "../../types/reportsPageType";
import {
  getStockReport,
  type StockItem,
} from "../../services/inventory/StockService";

import { useTableFilter } from "../hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

function mapStockItem(item: StockItem): StockRow {
  const fmt = (n: number) => (n ?? 0).toFixed(3);

  const row = {
    id: item.product_id,
    itemName: item.name,
    itemCode: item.code ?? "",
    barCode: item.code ?? "",
    category: item.category_id != null ? String(item.category_id) : "",
    sellingPrice: item.selling_price_exc_tax,
    vat: 0,
    cost: item.purchase_cost,
    stock: item.stock,
    stockValue: item.stock_value,
    status: item.status,
    info: [
      {
        label: "Sale Tax",
        value: item.sale_tax_percent ? `${item.sale_tax_percent} %` : "0 %",
      },
      {
        label: "Purchase Tax",
        value: item.purchase_tax_percent ? `${item.purchase_tax_percent} %` : "0 %",
      },
      { label: "Margin %", value: `${fmt(item.margin_percent)} %` },
      { label: "Margin Amount", value: fmt(item.margin_amount) },
      {
        label: "Sale Price (Tax Inclusive)",
        value: fmt(item.selling_price_inc_tax),
      },
      {
        label: "Sale Price (Tax Exclusive)",
        value: fmt(item.selling_price_exc_tax),
      },
      { label: "Minimum Selling Price", value: fmt(item.min_selling_rate) },
      { label: "Minimum Stock Level", value: `${item.min_stock_qty}` },
      { label: "Maximum Stock Level", value: `${item.max_stock_qty}` },
      { label: "Reorder Level", value: `${item.reorder_level}` },
      { label: "Opening Stock", value: `${item.opening_stock_qty} Nos` },
      { label: "Opening Stock Cost", value: fmt(item.opening_stock_cost) },
    ],
  };

  return row as StockRow;
}

export default function StockTableLayout({
  breadcrumbType,
  showTabs = false,
}: {
  breadcrumbType: "stock" | "stock_report";
  showTabs?: boolean;
}) {
  const [stockData, setStockData] = useState<ReturnType<typeof mapStockItem>[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(stockData);

  useEffect(() => {
    getStockReport()
      .then((res) => {
        const raw: StockItem[] = res?.data?.data ?? [];
        setStockData(raw.map(mapStockItem));
      })
      .catch((err) => {
        console.log(err);
      })
      .finally(() => setLoading(false));
  }, []);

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

  const handlePrintRow = (row: StockRow) => {
    openPrintForm("report", {
      title: breadcrumbType === "stock_report" ? "Stock Report" : "Stock",
      columns: printColumns,
      rows: [row],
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
          {loading ? (
            <div className="py-10 text-center text-sm text-gray-400">
              Loading stock data...
            </div>
          ) : (
            <NormalTable<StockRow>
              columns={stockColumns}
              data={finalData}
              expandable
              pagination
              showActions
              actions={{ print: true }}
              onActionClick={(type, row) => {
                if (type === "print") handlePrintRow(row);
              }}
              showTotal
              totalKeys={["stock", "stockValue"]}
            />
          )}
        </div>
      </MineWhiteBody>
    </div>
  );
}
