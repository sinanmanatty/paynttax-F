import { useEffect, useRef, useState } from "react";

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
  getProductLedger,
  type StockItem,
  stockUnitLabel,
} from "../../services/inventory/StockService";
import { getStockLocations } from "../../services/creations/stockLocationService";
import Select from "../../components/common/Select";

import { useTableFilter } from "../hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

// One row of the "DETAILS" tab in a Stock row's expanded panel — a single
// real StockLedger movement (Purchase/Purchase Return/Sale/Sales Return/
// Opening/Adjustment), via the existing GET /stock/ledger/{product_id} API.
type StockMovementRow = {
  date: string;
  type: string;
  reference: string;
  quantity: number;
  unit: string;
  unitCost: number;
  note: string;
};

// UOM v3 S4: "2 Bag + 5 Kg" per fixed pack unit, from the server's exact figures (nothing converted here).
const trimQty = (value: string) =>
  value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
export function packEquivalentText(item: StockItem): string {
  const base = stockUnitLabel(item);
  return (item.unit_equivalents || [])
    .map((eq) => {
      const remainder = trimQty(String(eq.remainder_base_qty));
      return `${trimQty(String(eq.whole_packs))} ${eq.unit}${Number(remainder) > 0 ? ` + ${remainder} ${base}` : ""}`
        + ` (1 ${eq.unit} = ${trimQty(String(eq.factor))} ${base})`;
    })
    .join("; ");
}

export function mapStockItem(item: StockItem): StockRow {
  const fmt = (n: number) => (n ?? 0).toFixed(2);

  const row = {
    id: item.product_id,
    baseUnitId: item.base_unit_id,
    itemName: item.name,
    itemCode: item.code ?? "",
    barCode: item.barcode ?? "",
    category: (item as any).category_name || (item.category_id != null ? String(item.category_id) : "-"),
    sellingPrice: item.selling_price_exc_tax,
    vat: Number((item as any).sale_tax_percent ?? 0),
    cost: item.purchase_cost,
    stock: item.stock,
    stockValue: item.stock_value,
    status: item.status,
    // Issue 4 fix: real Unit Master name, not a hardcoded "Nos".
    unit: stockUnitLabel(item),
    // Issue 5 fix: NormalTable only renders the expanded panel at all when
    // BOTH "info" and "details" exist as keys on the row (see NormalTable.tsx
    // "info" in row && "details" in row) — details was never set here, so
    // the panel silently rendered nothing. Starts empty, lazy-filled with
    // real StockLedger movements via handleRowExpand below on first expand.
    details: [] as StockMovementRow[],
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
      { label: "Minimum Stock Level", value: `${item.min_stock_qty} ${stockUnitLabel(item)}` },
      { label: "Maximum Stock Level", value: `${item.max_stock_qty} ${stockUnitLabel(item)}` },
      { label: "Reorder Level", value: `${item.reorder_level} ${stockUnitLabel(item)}` },
      { label: "Opening Stock", value: `${item.opening_stock_qty} ${stockUnitLabel(item)}` },
      { label: "Opening Stock Cost", value: fmt(item.opening_stock_cost) },
      ...(item.unit_equivalents?.length
        ? [{ label: "Stock in packs", value: packEquivalentText(item) }] : []),
    ],
  };

  return row as StockRow;
}

export function mapStockMovement(ledger: Record<string, unknown>, row: StockRow): StockMovementRow {
  return {
    date: ledger.created_at ? String(ledger.created_at).split("T")[0] : "-",
    type: String(ledger.ref_type || "-").replace(/_/g, " "),
    reference: String(ledger.ref_no || "-"),
    quantity: Number(ledger.qty ?? 0),
    unit: row.unit && row.unit !== "-" ? row.unit : "-",
    unitCost: Number(ledger.unit_cost ?? 0),
    note: String(ledger.note || "-"),
  };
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
  const [stockLocations, setStockLocations] = useState<{ id: number; name: string }[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null);

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(stockData);

  useEffect(() => {
    getStockLocations()
      .then((res) => {
        const rows = res?.data?.data ?? res?.data ?? [];
        setStockLocations(
          rows.map((loc: any) => ({
            id: Number(loc.id),
            name: loc.name ?? loc.stock_location_name ?? `Location #${loc.id}`,
          })),
        );
      })
      .catch(() => setStockLocations([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    getStockReport(selectedLocationId)
      .then((res) => {
        const raw: StockItem[] = res?.data?.data ?? [];
        setStockData(raw.map(mapStockItem));
      })
      .catch((err) => {
        console.log(err);
      })
      .finally(() => setLoading(false));
  }, [selectedLocationId]);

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

  // Issue 5 fix: lazy-load real stock movements the first time a row is
  // expanded, reusing the existing get_product_ledger repository function /
  // GET /stock/ledger/{product_id} route / getProductLedger service — all
  // already built, just never called from this page. No mock data.
  const loadedDetailsRef = useRef<Set<number>>(new Set());
  const handleRowExpand = (row: StockRow) => {
    if (loadedDetailsRef.current.has(row.id)) return;
    loadedDetailsRef.current.add(row.id);
    getProductLedger(row.id)
      .then((res) => {
        const ledgerRows: any[] = res?.data?.data ?? [];
        const details: StockMovementRow[] = ledgerRows.map((l) => mapStockMovement(l, row));
        setStockData((prev) =>
          prev.map((r) => (r.id === row.id ? { ...r, details } : r)),
        );
      })
      .catch(() => {
        // Leave details as [] (clean "No details found" state) but allow a retry on the next expand:
        // otherwise one failed request hides this product's movements until the page is reloaded.
        loadedDetailsRef.current.delete(row.id);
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
    <div className="min-w-0">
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
            onFilterClick={(status) =>
              setStatusFilter((prev) => (prev === status ? null : status))
            }
          />
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filter) => {
              applyFilter(filter);
              if (filter === null) {
                setStatusFilter(null);
                setSelectedLocationId(null);
              }
            }}
          />
          {stockLocations.length > 0 && (
            <div className="flex flex-col gap-1 px-3 sm:px-4 md:w-52 md:pt-2">
              <p className="text-xs text-gray-500">Stock Location</p>
              <Select
                value={selectedLocationId ?? ""}
                onChange={(e) =>
                  setSelectedLocationId(e.target.value ? Number(e.target.value) : null)
                }
                className="h-11 rounded-md bg-gray-50 px-2 text-sm md:h-10 xl:h-7 xl:text-xs"
              >
                <option value="">All locations</option>
                {stockLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div className="min-w-0 p-4">
          {loading ? (
            <div className="py-10 text-center text-sm text-gray-400">
              Loading stock data...
            </div>
          ) : (
            <NormalTable<StockRow>
              columns={stockColumns}
              data={finalData}
              expandable
              onRowExpand={handleRowExpand}
              pagination
              cardsBelowDesktop
              showActions
              actions={{ print: true }}
              onActionClick={(type, row) => {
                if (type === "print") handlePrintRow(row);
              }}
              showTotal
              totalKeys={["stockValue"]}
            />
          )}
        </div>
      </MineWhiteBody>
    </div>
  );
}
