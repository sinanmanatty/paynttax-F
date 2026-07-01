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

import { getStockReport, type StockItem } from "../../services/inventory/StockService";

import { useTableFilter } from "../hooks/useTableFilter";

// ─── Map backend StockItem → StockRow (matches stockColumns) + info panel ────
// `info` mirrors the `formatProduct()` pattern from AddProductPage — it's
// what NormalTable's `expandable` "MORE INFO" section renders.
//
// NOTE: `id`, `status`, and `info` aren't in the visible stockColumns list.
// If `StockRow` in types/reportsPageType.ts doesn't declare them yet, add:
//   id:     number;
//   status: "IN STOCK" | "LOW STOCK" | "OUT OF STOCK";
//   info?:  { label: string; value: string }[];
// to remove the cast below entirely.

function mapStockItem(item: StockItem): StockRow {
  const fmt = (n: number) => (n ?? 0).toFixed(3);

  const row = {
    id:            item.product_id,
    itemName:      item.name,
    itemCode:      item.code ?? "",
    barCode:       item.code ?? "",      // TODO: swap for real barcode field once backend exposes it
    category:      item.category_id != null ? String(item.category_id) : "",
    sellingPrice:  item.selling_price_exc_tax,
    vat:           0,                     // TODO: wire to product's sale_tax_id / tax rate once available
    cost:          item.purchase_cost,
    stock:         item.stock,
    stockValue:    item.stock_value,
    status:        item.status,

    // ── Expanded "MORE INFO" panel — matches the screenshot exactly ────────
    info: [
      { label: "Sale Tax",                value: item.sale_tax_id ? `Tax ID: ${item.sale_tax_id}` : "0 %" },
      { label: "Purchase Tax",            value: item.purchase_tax_id ? `Tax ID: ${item.purchase_tax_id}` : "0 %" },
      { label: "Margin %",                value: `${fmt(item.margin_percent)} %` },
      { label: "Margin Amount",           value: fmt(item.margin_amount) },
      { label: "Sale Price (Tax Inclusive)", value: fmt(item.selling_price_inc_tax) },
      { label: "Sale Price (Tax Exclusive)", value: fmt(item.selling_price_exc_tax) },
      { label: "Minimum Selling Price",    value: fmt(item.min_selling_rate) },
      { label: "Minimum Stock Level",      value: `${item.min_stock_qty}` },
      { label: "Maximum Stock Level",      value: `${item.max_stock_qty}` },
      { label: "Reorder Level",            value: `${item.reorder_level}` },
      { label: "Opening Stock",            value: `${item.opening_stock_qty} Nos` },
      { label: "Opening Stock Cost",       value: fmt(item.opening_stock_cost) },
    ],
  };

  return row as StockRow;
}

export default function StockTableLayout({
  breadcrumbType,
  showTabs = false,
}: {
  breadcrumbType:
  | "stock"
  | "stock_report";

  showTabs?: boolean;
}) {

  // ✅ LIVE DATA
  const [stockData, setStockData] = useState<ReturnType<typeof mapStockItem>[]>([]);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    getStockReport()
      .then((res) => {
        const raw: StockItem[] = res?.data?.data ?? [];
        setStockData(raw.map(mapStockItem));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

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

          {loading ? (
            <div className="py-10 text-center text-gray-400 text-sm">
              Loading stock data...
            </div>
          ) : (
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
          )}

        </div>

      </MineWhiteBody>
    </div>
  );
}