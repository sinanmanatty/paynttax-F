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

type FilterBy = "all" | "itemName" | "itemCode" | "category" | "stock";
type SortBy =
  | "all"
  | "itemName"
  | "itemCode"
  | "category"
  | "sellingPrice"
  | "cost"
  | "stock"
  | "stockValue";
type SortOrder = "asc" | "desc";
type DetailTab = "info" | "batches" | "specifications" | "image";

const filterOptions: { value: FilterBy; label: string }[] = [
  { value: "all", label: "All" },
  { value: "itemName", label: "Item Name" },
  { value: "itemCode", label: "Item Code" },
  { value: "category", label: "Category" },
  { value: "stock", label: "Stock" },
];

const sortOptions: { value: SortBy; label: string }[] = [
  { value: "all", label: "All" },
  { value: "itemName", label: "Item Name" },
  { value: "itemCode", label: "Item Code" },
  { value: "category", label: "Category" },
  { value: "sellingPrice", label: "Selling Price" },
  { value: "cost", label: "Cost" },
  { value: "stock", label: "Stock" },
  { value: "stockValue", label: "Stock Value" },
];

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
  toNumber(value).toLocaleString("en-IN", {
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
  { key: "itemName", label: "ITEM NAME" },
  { key: "itemCode", label: "ITEM CODE" },
  { key: "barCode", label: "BAR CODE" },
  { key: "barcodeSource", label: "SOURCE" },
  { key: "category", label: "CATEGORY" },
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
    render: (row) => formatAmount(row.sellingPrice),
  },
  { key: "vat", get label() { return getTenantTaxProfile().taxRateLabel.toUpperCase(); } },
  {
    key: "cost",
    label: "COST",
    render: (row) => formatAmount(row.cost),
  },
  {
    key: "stock",
    label: "STOCK",
    render: (row) => (
      <span className={row.stock < 0 ? "font-medium text-red-600" : "font-medium text-green-600"}>
        {row.stock} {row.unit}
      </span>
    ),
  },
  {
    key: "stockValue",
    label: "STOCK VALUE",
    render: (row) => `${formatAmount(row.stockValue)} INR`,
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
    { label: "Cost", value: `${formatAmount(row.cost)} INR` },
    { label: "Stock Value", value: `${formatAmount(row.stockValue)} INR` },
    { label: "Selling Price", value: `${formatAmount(row.sellingPrice)} INR` },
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
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[10px] text-gray-500">{t(label)}</p>
      <Select
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-7 min-w-[140px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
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

function StockFlag({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <label className="flex h-7 items-center gap-2 text-xs text-gray-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-[#0146AD] focus:ring-[#0146AD]"
      />
      {t(label)}
    </label>
  );
}

export default function StockReportPage() {
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();
  const [rows, setRows] = useState<StockReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockLocation, setStockLocation] = useState("all");
  const [itemTypeFilter, setItemTypeFilter] = useState("all");
  const [filterBy, setFilterBy] = useState<FilterBy>("all");
  const [sortBy, setSortBy] = useState<SortBy>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [showNegative, setShowNegative] = useState(false);
  const [showZero, setShowZero] = useState(false);
  const [showAvailable, setShowAvailable] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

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

  const filteredRows = useMemo(() => {
    const loweredSearch = appliedSearch.trim().toLowerCase();
    const selectedStockFilters = [
      showNegative ? "negative" : "",
      showZero ? "zero" : "",
      showAvailable ? "available" : "",
    ].filter(Boolean);

    const visibleRows = rows.filter((row) => {
      if (stockLocation !== "all" && row.stockLocation !== stockLocation) return false;
      if (itemTypeFilter !== "all" && row.itemType !== itemTypeFilter) return false;

      if (selectedStockFilters.length > 0) {
        const matchesStockFilter = selectedStockFilters.some((filter) => {
          if (filter === "negative") return row.stock < 0;
          if (filter === "zero") return row.stock === 0;
          return row.stock > 0;
        });
        if (!matchesStockFilter) return false;
      }

      if (!loweredSearch) return true;

      const searchableValues =
        filterBy === "all"
          ? [row.itemName, row.itemCode, row.barCode, row.category, String(row.stock)]
          : [String(row[filterBy])];

      return searchableValues.some((value) => value.toLowerCase().includes(loweredSearch));
    });

    if (sortBy === "all") return visibleRows;

    return [...visibleRows].sort((a, b) => {
      const left = a[sortBy];
      const right = b[sortBy];
      const direction = sortOrder === "asc" ? 1 : -1;

      if (typeof left === "number" && typeof right === "number") {
        return (left - right) * direction;
      }

      return String(left).localeCompare(String(right)) * direction;
    });
  }, [
    appliedSearch,
    filterBy,
    itemTypeFilter,
    rows,
    showAvailable,
    showNegative,
    showZero,
    sortBy,
    sortOrder,
    stockLocation,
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
    setFilterBy("all");
    setSortBy("all");
    setSortOrder("asc");
    setShowNegative(false);
    setShowZero(false);
    setShowAvailable(false);
    setSearchTerm("");
    setAppliedSearch("");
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
            <p className="mb-3 text-xs text-gray-500">{t("Keep track of the Item Stock.")}</p>

            <div className="flex flex-wrap items-end gap-2">
              <SmallSelect
                label="Stock Location"
                value={stockLocation}
                options={stockLocations}
                onChange={setStockLocation}
              />
              <SmallSelect
                label="Item Type"
                value={itemTypeFilter}
                options={itemTypes}
                onChange={setItemTypeFilter}
              />
              <SmallSelect<FilterBy>
                label="Filter By"
                value={filterBy}
                options={filterOptions}
                onChange={setFilterBy}
              />
              <SmallSelect<SortBy>
                label="Sort By"
                value={sortBy}
                options={sortOptions}
                onChange={setSortBy}
              />
              <SmallSelect<SortOrder>
                label="Sort Order"
                value={sortOrder}
                options={[
                  { value: "asc", label: "Ascending" },
                  { value: "desc", label: "Descending" },
                ]}
                onChange={setSortOrder}
              />

              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Search")}</p>
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") setAppliedSearch(searchTerm);
                  }}
                  placeholder={t("Search...")}
                  className="h-7 min-w-[190px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>

              <div className="flex flex-wrap items-end gap-3 px-2">
                <StockFlag
                  label="Display Negative Stock Items"
                  checked={showNegative}
                  onChange={setShowNegative}
                />
                <StockFlag
                  label="Display Zero Stock Items"
                  checked={showZero}
                  onChange={setShowZero}
                />
                <StockFlag
                  label="Display Available Items"
                  checked={showAvailable}
                  onChange={setShowAvailable}
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAppliedSearch(searchTerm)}
                  className="h-7 rounded bg-[#0146AD] px-4 text-xs text-white"
                >
                  {t("Show")}
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="h-7 rounded border border-gray-300 px-4 text-xs text-gray-600"
                >
                  {t("Clear")}
                </button>
              </div>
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
