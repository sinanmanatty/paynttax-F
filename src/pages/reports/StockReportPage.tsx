import { useEffect, useMemo, useState } from "react";
import { getTenantTaxProfile } from "../../utils/taxLabels";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import NormalTable, { type Column } from "../../components/Billing/NormalTable";
import { usePrintModal } from "../../context/PrintModalContext";
import { useLanguage } from "../../i18n";
import {
  getStockReport,
  type StockItem,
  type StockBatchRow,
  stockUnitLabel,
} from "../../services/inventory/StockService";
import Select from "../../components/common/Select";
import { currencyCode, numberLocale } from "../../utils/currency";

type StockReportRow = {
  id: number;
  itemName: string;
  itemCode: string;
  barCode: string;
  barcodeSource: string;
  category: string;
  itemType: string;
  sellingPrice: number;
  vat: number;
  cost: number;
  stock: number;
  unit: string;
  stockValue: number;
  status: StockItem["status"];
  stockLocation: string;
  specification: string;
  imageUrl: string;
  openingStock: number;
  openingStockCost: number;
  minStock: number;
  maxStock: number;
  reorderLevel: number;
  purchaseTax: number;
  marginPercent: number;
  marginAmount: number;
  sellingPriceIncTax: number;
  minSellingRate: number;
  maxSellingRate: number;
  batches: StockBatchRow[];
};

type StockStatusFilter = "all" | "available" | "zero" | "negative";
type SortBy =
  | "itemName"
  | "itemCode"
  | "category"
  | "sellingPrice"
  | "cost"
  | "stock"
  | "stockValue";
type SortOrder = "asc" | "desc";
type DetailTab = "info" | "batches" | "specifications" | "image";

const stockStatusOptions: { value: StockStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "available", label: "Available" },
  { value: "zero", label: "Zero Stock" },
  { value: "negative", label: "Negative Stock" },
];

const textCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const itemTypeLabels: Record<string, string> = {
  product: "Product",
  raw_material: "Raw Material",
  service: "Service",
};

const printColumns = [
  { key: "itemName", label: "Item Name" },
  { key: "itemCode", label: "Item Code" },
  { key: "barCode", label: "Bar Code" },
  { key: "barcodeSource", label: "Source" },
  { key: "category", label: "Category" },
  { key: "itemType", label: "Item Type" },
  { key: "stockLocation", label: "Stock Location" },
  { key: "sellingPrice", label: "Selling Price", format: "currency" as const },
  { key: "vat", get label() { return getTenantTaxProfile().taxRateLabel; }, format: "number" as const },
  { key: "cost", label: "Cost", format: "currency" as const },
  { key: "stock", label: "Stock", format: "number" as const },
  { key: "stockValue", label: "Stock Value", format: "currency" as const },
];

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const resolveImageUrl = (url?: string) => {
  if (!url) return "";
  if (/^(blob:|data:|https?:\/\/)/i.test(url)) return url;
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
  return `${baseUrl.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
};

export const stockColumns: Column<StockReportRow>[] = [
  { key: "itemName", label: "ITEM NAME", sortable: true },
  { key: "itemCode", label: "ITEM CODE", sortable: true },
  { key: "barCode", label: "BAR CODE" },
  { key: "barcodeSource", label: "SOURCE" },
  { key: "category", label: "CATEGORY", sortable: true },
  {
    key: "itemType",
    label: "ITEM TYPE",
    render: (row) => (
      <span className="bg-purple-100 text-purple-600 px-2 py-1 rounded text-xs uppercase">
        {row.itemType}
      </span>
    ),
  },
  { key: "stockLocation", label: "STOCK LOCATION" },
  {
    key: "sellingPrice",
    label: "SELLING PRICE",
    sortable: true,
    render: (row) => formatAmount(row.sellingPrice),
  },
  { key: "vat", get label() { return getTenantTaxProfile().taxRateLabel.toUpperCase(); } },
  {
    key: "cost",
    label: "COST",
    sortable: true,
    render: (row) => formatAmount(row.cost),
  },
  {
    key: "stock",
    label: "STOCK",
    sortable: true,
    render: (row) => (
      <span className={row.stock < 0 ? "font-medium text-red-600" : "font-medium text-green-600"}>
        {row.stock} {row.unit}
      </span>
    ),
  },
  {
    key: "stockValue",
    label: "STOCK VALUE",
    sortable: true,
    render: (row) => `${formatAmount(row.stockValue)} ${currencyCode()}`,
  },
];

export function mapStockItem(item: StockItem): StockReportRow {
  const stock = toNumber(item.stock);
  const cost = toNumber(item.purchase_cost);
  const saleTax = toNumber(item.sale_tax_percent);
  const purchaseTax = toNumber(item.purchase_tax_percent);
  const stockValue = toNumber(item.stock_value) || stock * cost;

  return {
    id: item.product_id,
    itemName: item.name || "-",
    itemCode: item.code || "--",
    barCode: item.barcode || "--",
    barcodeSource: item.barcode_source || "-",
    category: item.category_id != null ? String(item.category_id) : "-",
    itemType: itemTypeLabels[item.item_type ?? "product"] ?? (item.item_type || "Product"),
    sellingPrice: toNumber(item.selling_price_exc_tax),
    vat: saleTax,
    cost,
    stock,
    unit: stockUnitLabel(item),
    stockValue,
    status: item.status,
    stockLocation: item.stock_location || "Location not recorded",
    specification: item.specification || item.description || item.local_name || "--",
    imageUrl: resolveImageUrl(item.image_url),
    openingStock: toNumber(item.opening_stock_qty),
    openingStockCost: toNumber(item.opening_stock_cost),
    minStock: toNumber(item.min_stock_qty),
    maxStock: toNumber(item.max_stock_qty),
    reorderLevel: toNumber(item.reorder_level),
    purchaseTax,
    marginPercent: toNumber(item.margin_percent),
    marginAmount: toNumber(item.margin_amount),
    sellingPriceIncTax: toNumber(item.selling_price_inc_tax),
    minSellingRate: toNumber(item.min_selling_rate),
    maxSellingRate: toNumber(item.max_selling_rate),
    batches: item.batches || [],
  };
}

const formatBatchDate = (value: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const getBatchStatus = (expiryDate: string | null): "expired" | "soon" | "ok" | "none" => {
  if (!expiryDate) return "none";
  const date = new Date(expiryDate);
  if (Number.isNaN(date.getTime())) return "none";
  const days = Math.floor((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) return "expired";
  if (days <= 30) return "soon";
  return "ok";
};

const batchStatusClass: Record<string, string> = {
  expired: "bg-red-50 text-red-600",
  soon: "bg-amber-50 text-amber-600",
  ok: "bg-green-50 text-green-600",
  none: "text-slate-500",
};

function DetailTile({ label, value }: { label: string; value: string }) {
  const { t } = useLanguage();
  return (
    <div className="grid min-w-0 grid-cols-[120px_minmax(0,1fr)] items-baseline gap-3 leading-5">
      <p className="truncate font-semibold text-[#0d254b]">{t(label)}</p>
      <p className="truncate text-slate-600">{value}</p>
    </div>
  );
}

export function StockExpandedDetails({ row }: { row: StockReportRow }) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<DetailTab>("info");
  const stock = toNumber(row.stock);
  const reorderLevel = toNumber(row.reorderLevel);
  const stockGap = reorderLevel - stock;
  const stockGapLabel =
    stockGap > 0 ? `${stockGap} ${row.unit} below reorder` : "Within reorder level";
  const tabs: { key: DetailTab; label: string }[] = [
    { key: "info", label: "STOCK INFO" },
    ...(row.batches.length > 0 ? [{ key: "batches" as DetailTab, label: "BATCHES" }] : []),
    { key: "specifications", label: "STOCK SPECIFICATIONS" },
    { key: "image", label: "STOCK IMAGE" },
  ];
  const infoItems = [
    { label: "Item Name", value: row.itemName },
    { label: "Item Code", value: row.itemCode },
    { label: "Bar Code", value: row.barCode },
    { label: "Source", value: row.barcodeSource },
    { label: "Category", value: row.category },
    { label: "Current Stock", value: `${stock} ${row.unit}` },
    { label: "Opening Stock", value: `${row.openingStock} ${row.unit}` },
    { label: "Minimum Stock", value: `${row.minStock} ${row.unit}` },
    { label: "Maximum Stock", value: `${row.maxStock} ${row.unit}` },
    { label: "Reorder Level", value: `${reorderLevel} ${row.unit}` },
    { label: "Reorder Status", value: stockGapLabel },
    { label: "Status", value: row.status },
    { label: "Stock Location", value: row.stockLocation },
    { label: "Cost", value: `${formatAmount(row.cost)} ${currencyCode()}` },
    { label: "Stock Value", value: `${formatAmount(row.stockValue)} ${currencyCode()}` },
    { label: "Selling Price", value: `${formatAmount(row.sellingPrice)} ${currencyCode()}` },
    { label: getTenantTaxProfile().taxLabel, value: `${row.vat} %` },
  ];

  return (
    <div className="space-y-3 text-[12px]">
      <div className="mx-auto flex w-[92%] max-w-[1550px] items-center gap-3 font-semibold">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-md px-5 py-2 transition ${
              activeTab === tab.key
                ? "bg-[#0146AD] text-white shadow-md"
                : "text-slate-500 hover:bg-slate-50"
            }`}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      {activeTab === "info" && (
        <div className="mx-auto grid w-[92%] max-w-[1550px] grid-cols-1 gap-x-8 gap-y-1.5 rounded-md border border-slate-300 px-5 py-3 sm:grid-cols-2 xl:grid-cols-3">
          {infoItems.map((item) => (
            <DetailTile key={item.label} label={item.label} value={item.value} />
          ))}
        </div>
      )}

      {activeTab === "batches" && (
        <div className="mx-auto w-[92%] max-w-[1550px] overflow-hidden rounded-md border border-slate-300">
          <table className="rt-cards w-full text-left text-[12px]">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2 font-semibold">{t("Batch No")}</th>
                <th className="px-3 py-2 font-semibold">{t("Qty")}</th>
                <th className="px-3 py-2 font-semibold">{t("Pack Date")}</th>
                <th className="px-3 py-2 font-semibold">{t("Expiry Date")}</th>
                <th className="px-3 py-2 font-semibold">{t("Warehouse")}</th>
                <th className="px-3 py-2 font-semibold">{t("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {row.batches.map((batch) => {
                const status = getBatchStatus(batch.expiryDate);
                return (
                  <tr key={batch.batch_id} className="border-t border-slate-200">
                    <td className="px-3 py-2 font-medium text-[#0d254b]">{batch.batchNo}</td>
                    <td className="px-3 py-2">{batch.quantity} {row.unit}</td>
                    <td className="px-3 py-2">{formatBatchDate(batch.packDate)}</td>
                    <td className="px-3 py-2">{formatBatchDate(batch.expiryDate)}</td>
                    <td className="px-3 py-2">{batch.warehouse}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${batchStatusClass[status]}`}>
                        {status === "none" ? "-" : status === "soon" ? "Expiring Soon" : status === "expired" ? "Expired" : "OK"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "specifications" && (
        <div className="mx-auto min-h-[70px] w-[92%] max-w-[1550px] rounded-md border border-slate-300 px-5 py-3 text-slate-600">
          {row.specification && row.specification !== "--"
            ? row.specification
            : t("No Specifications")}
        </div>
      )}

      {activeTab === "image" && (
        <div className="mx-auto flex min-h-[90px] w-[92%] max-w-[1550px] items-center justify-center rounded-md border border-slate-300 px-5 py-3 text-slate-600">
          {row.imageUrl ? (
            <img
              src={row.imageUrl}
              alt={row.itemName}
              className="max-h-28 rounded border border-gray-200 object-contain"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            t("No Image")
          )}
        </div>
      )}
    </div>
  );
}

function SmallSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex min-w-[140px] flex-1 flex-col gap-1 sm:max-w-[180px]">
      <label htmlFor={id} className="text-xs font-medium text-slate-600">{t(label)}</label>
      <Select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#0146AD]"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </Select>
    </div>
  );
}

export default function StockReportPage() {
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();
  const [rows, setRows] = useState<StockReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockLocation, setStockLocation] = useState("all");
  const [itemTypeFilter, setItemTypeFilter] = useState("all");
  const [stockStatus, setStockStatus] = useState<StockStatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    getStockReport()
      .then((res) => {
        const raw: StockItem[] = res?.data?.data ?? [];
        setRows(raw.map(mapStockItem));
      })
      .catch(() => {
        setRows([]);
        toast.error(t("Failed to load stock report"));
      })
      .finally(() => setLoading(false));
  }, []);

  const stockLocations = useMemo(() => {
    const uniqueLocations = Array.from(new Set(rows.map((row) => row.stockLocation)));
    return [
      { value: "all", label: "All" },
      ...uniqueLocations.map((location) => ({ value: location, label: location })),
    ];
  }, [rows]);

  const itemTypes = useMemo(() => {
    const uniqueTypes = Array.from(new Set(rows.map((row) => row.itemType)));
    return [
      { value: "all", label: "All" },
      ...uniqueTypes.map((type) => ({ value: type, label: type })),
    ];
  }, [rows]);

  const handleSort = (key: string, label: string) => {
    const sortKey = key as SortBy;
    const nextOrder: SortOrder = sortBy === sortKey && sortOrder === "asc" ? "desc" : "asc";
    setSortBy(sortKey);
    setSortOrder(nextOrder);
    setSortAnnouncement(
      `Sorted by ${t(label)}, ${nextOrder === "asc" ? "ascending" : "descending"}`,
    );
  };

  const filteredRows = useMemo(() => {
    const loweredSearch = searchTerm.trim().toLowerCase();

    const visibleRows = rows.filter((row) => {
      if (stockLocation !== "all" && row.stockLocation !== stockLocation) return false;
      if (itemTypeFilter !== "all" && row.itemType !== itemTypeFilter) return false;

      if (stockStatus === "available" && !(row.stock > 0)) return false;
      if (stockStatus === "zero" && row.stock !== 0) return false;
      if (stockStatus === "negative" && !(row.stock < 0)) return false;

      if (!loweredSearch) return true;

      return [row.itemName, row.itemCode, row.barCode, row.category, row.stockLocation, String(row.stock)]
        .some((value) => value.toLowerCase().includes(loweredSearch));
    });

    if (!sortBy) return visibleRows;

    const direction = sortOrder === "asc" ? 1 : -1;
    return [...visibleRows].sort((a, b) => {
      const left = a[sortBy];
      const right = b[sortBy];
      if (typeof left === "number" && typeof right === "number") {
        return (left - right) * direction;
      }
      return textCollator.compare(String(left), String(right)) * direction;
    });
  }, [
    itemTypeFilter,
    rows,
    searchTerm,
    sortBy,
    sortOrder,
    stockLocation,
    stockStatus,
  ]);

  const totals = useMemo(
    () => ({
      stock: filteredRows.reduce((sum, row) => sum + row.stock, 0),
      stockValue: filteredRows.reduce((sum, row) => sum + row.stockValue, 0),
    }),
    [filteredRows],
  );

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Stock Report",
      subtitle: "Keep track of the Item Stock.",
      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
      rows: filteredRows,
      totals,
    });
  };

  const handleExport = () => {
    const headers = printColumns.map((column) => t(column.label));
    const csvRows = filteredRows.map((row) =>
      [
        row.itemName,
        row.itemCode,
        row.barCode,
        row.barcodeSource,
        row.category,
        row.itemType,
        row.stockLocation,
        row.sellingPrice,
        row.vat,
        row.cost,
        row.stock,
        row.stockValue,
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[headers.join(","), ...csvRows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "stock-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setStockLocation("all");
    setItemTypeFilter("all");
    setStockStatus("all");
    setSortBy(null);
    setSortOrder("asc");
    setSortAnnouncement("");
    setSearchTerm("");
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="stock_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="stock_report"
            docNo={String(filteredRows.length)}
            onPrintClick={handlePrint}
            onAction={(action) => {
              if (action === "export") handleExport();
              if (action === "send") toast.success(t("Stock report ready to send"));
            }}
          />

          <div className="border-b border-gray-200 px-4 py-3">
            <p className="mb-2.5 text-xs text-gray-500">{t("Keep track of the Item Stock.")}</p>

            <div className="flex flex-wrap items-end gap-3">
              <SmallSelect
                id="stock-location-filter"
                label="Stock Location"
                value={stockLocation}
                options={stockLocations}
                onChange={setStockLocation}
              />
              <SmallSelect
                id="stock-item-type-filter"
                label="Item Type"
                value={itemTypeFilter}
                options={itemTypes}
                onChange={setItemTypeFilter}
              />
              <SmallSelect<StockStatusFilter>
                id="stock-status-filter"
                label="Stock Status"
                value={stockStatus}
                options={stockStatusOptions}
                onChange={setStockStatus}
              />

              <div className="flex min-w-[200px] flex-[1.5_1_220px] flex-col gap-1">
                <label htmlFor="stock-search-input" className="text-xs font-medium text-slate-600">{t("Search")}</label>
                <input
                  id="stock-search-input"
                  type="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder={t("Item, code, barcode, location...")}
                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs outline-none focus:border-[#0146AD]"
                />
              </div>

              <button
                type="button"
                onClick={handleClear}
                className="ml-auto h-9 shrink-0 rounded-md border border-gray-300 px-4 text-xs font-semibold text-gray-600 hover:bg-gray-50"
              >
                {t("Clear")}
              </button>
            </div>
          </div>

          <div className="p-4">
            {loading ? (
              <div className="py-10 text-center text-sm text-gray-400">
                {t("Loading stock report...")}
              </div>
            ) : (
              <NormalTable<StockReportRow>
                columns={stockColumns}
                data={filteredRows}
                expandable
                renderExpanded={(row) => <StockExpandedDetails row={row} />}
                pagination
                showActions
                actions={{ print: true }}
                sortKey={sortBy}
                sortOrder={sortOrder}
                onSort={(key, label) => handleSort(String(key), label)}
                sortAnnouncement={sortAnnouncement}
                onActionClick={(type, row) => {
                  if (type === "print") {
                    openPrintForm("report", {
                      title: "Stock Report",
                      subtitle: "Selected stock item",
                      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
                      rows: [row],
                    });
                  }
                }}
                showTotal
                totalKeys={["stock", "stockValue"]}
              />
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
