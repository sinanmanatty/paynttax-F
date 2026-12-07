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
  getOpeningStockReport,
  type OpeningStockReportRow,
} from "../../services/inventory/StockService";
import Select from "../../components/common/Select";
import { currencyCode, numberLocale } from "../../utils/currency";

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

type FilterBy = "all" | "itemName" | "itemCode" | "category";
type SortBy = "all" | "itemName" | "itemCode" | "quantity" | "openingValue";
type SortOrder = "asc" | "desc";

const filterOptions: { value: FilterBy; label: string }[] = [
  { value: "all", label: "All" },
  { value: "itemName", label: "Item Name" },
  { value: "itemCode", label: "Item Code" },
  { value: "category", label: "Category" },
];

const sortOptions: { value: SortBy; label: string }[] = [
  { value: "all", label: "All" },
  { value: "itemName", label: "Item Name" },
  { value: "itemCode", label: "Item Code" },
  { value: "quantity", label: "Opening Stock" },
  { value: "openingValue", label: "Opening Stock Value" },
];

const printColumns = [
  { key: "createdAt", label: "Opening Stock Date" },
  { key: "itemName", label: "Item Name" },
  { key: "itemCode", label: "Item Code" },
  { key: "barCode", label: "Bar Code" },
  { key: "barcodeSource", label: "Source" },
  { key: "category", label: "Category" },
  { key: "sellingPrice", label: "Selling Price", format: "currency" as const },
  { key: "vat", get label() { return getTenantTaxProfile().taxRateLabel; }, format: "number" as const },
  { key: "purchaseCost", label: "Cost", format: "currency" as const },
  { key: "quantity", label: "Opening Stock", format: "number" as const },
  { key: "openingValue", label: "Opening Stock Value", format: "currency" as const },
];

const columns: Column<OpeningStockReportRow>[] = [
  {
    key: "createdAt",
    label: "OPENING STOCK DATE",
    render: (row) => formatDate(row.createdAt),
  },
  { key: "itemName", label: "ITEM NAME" },
  { key: "itemCode", label: "ITEM CODE" },
  { key: "barCode", label: "BAR CODE" },
  { key: "barcodeSource", label: "SOURCE" },
  { key: "category", label: "CATEGORY" },
  {
    key: "sellingPrice",
    label: "SELLING PRICE",
    render: (row) => formatAmount(row.sellingPrice),
  },
  { key: "vat", get label() { return getTenantTaxProfile().taxRateLabel.toUpperCase(); } },
  {
    key: "purchaseCost",
    label: "COST",
    render: (row) => formatAmount(row.purchaseCost),
  },
  {
    key: "quantity",
    label: "OPENING STOCK",
    render: (row) => <span className="font-medium">{row.quantity}</span>,
  },
  {
    key: "openingValue",
    label: "OPENING STOCK VALUE",
    render: (row) => `${formatAmount(row.openingValue)} ${currencyCode()}`,
  },
];

export default function OpeningStockReportPage() {
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();
  const [rows, setRows] = useState<OpeningStockReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockLocation, setStockLocation] = useState("all");
  const [filterBy, setFilterBy] = useState<FilterBy>("all");
  const [sortBy, setSortBy] = useState<SortBy>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [showNegative, setShowNegative] = useState(false);
  const [showZero, setShowZero] = useState(false);
  const [showAvailable, setShowAvailable] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  useEffect(() => {
    getOpeningStockReport()
      .then((res) => {
        const raw: OpeningStockReportRow[] = res?.data?.data ?? [];
        setRows(raw);
      })
      .catch(() => {
        setRows([]);
        toast.error(t("Failed to load opening stock report"));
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

  const filteredRows = useMemo(() => {
    const loweredSearch = appliedSearch.trim().toLowerCase();
    const selectedStockFilters = [
      showNegative ? "negative" : "",
      showZero ? "zero" : "",
      showAvailable ? "available" : "",
    ].filter(Boolean);

    const visibleRows = rows.filter((row) => {
      if (stockLocation !== "all" && row.stockLocation !== stockLocation) return false;

      if (selectedStockFilters.length > 0) {
        const matchesStockFilter = selectedStockFilters.some((filter) => {
          if (filter === "negative") return row.quantity < 0;
          if (filter === "zero") return row.quantity === 0;
          return row.quantity > 0;
        });
        if (!matchesStockFilter) return false;
      }

      if (!loweredSearch) return true;

      const searchableValues =
        filterBy === "all"
          ? [row.itemName, row.itemCode, row.category]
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
      quantity: filteredRows.reduce((sum, row) => sum + row.quantity, 0),
      openingValue: filteredRows.reduce((sum, row) => sum + row.openingValue, 0),
    }),
    [filteredRows],
  );

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Opening Stock Report",
      subtitle: "Keep track of the Item's Opening Stock.",
      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
      rows: filteredRows,
      totals,
    });
  };

  const handleExport = () => {
    const headers = printColumns.map((column) => t(column.label));
    const csvRows = filteredRows.map((row) =>
      [
        row.createdAt,
        row.itemName,
        row.itemCode,
        row.barCode,
        row.barcodeSource,
        row.category,
        row.sellingPrice,
        row.vat,
        row.purchaseCost,
        row.quantity,
        row.openingValue,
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
    link.download = "opening-stock-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setStockLocation("all");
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
        <Breadcrumb type="opening_stock_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="opening_stock_report"
            docNo={String(filteredRows.length)}
            onPrintClick={handlePrint}
            onAction={(action) => {
              if (action === "export") handleExport();
              if (action === "send") toast.success(t("Opening stock report ready to send"));
            }}
          />

          <div className="border-b border-gray-200 px-4 py-3">
            <p className="mb-3 text-xs text-gray-500">
              {t("Keep track of the Item's Opening Stock.")}
            </p>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                  <p className="text-[10px] text-gray-500">{t("Stock Location")}</p>
                  <Select
                    value={stockLocation}
                    onChange={(event) => setStockLocation(event.target.value)}
                    className="h-7 min-w-[140px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                  >
                    {stockLocations.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-[10px] text-gray-500">{t("Filter By")}</p>
                  <Select
                    value={filterBy}
                    onChange={(event) => setFilterBy(event.target.value as FilterBy)}
                    className="h-7 min-w-[120px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                  >
                    {filterOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-[10px] text-gray-500">{t("Sort By")}</p>
                  <Select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as SortBy)}
                    className="h-7 min-w-[140px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                  >
                    {sortOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-[10px] text-gray-500">{t("Sort Order")}</p>
                  <Select
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                    className="h-7 min-w-[130px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                  >
                    <option value="asc">{t("Ascending")}</option>
                    <option value="desc">{t("Descending")}</option>
                  </Select>
                </div>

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
              </div>

              <div className="flex items-start gap-3">
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2 text-xs text-gray-700">
                    <input
                      type="checkbox"
                      checked={showNegative}
                      onChange={(event) => setShowNegative(event.target.checked)}
                      className="h-5 w-5 rounded border-slate-300 text-[#0146AD] focus:ring-[#0146AD]"
                    />
                    {t("Display Negative Stock Items")}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-gray-700">
                    <input
                      type="checkbox"
                      checked={showZero}
                      onChange={(event) => setShowZero(event.target.checked)}
                      className="h-5 w-5 rounded border-slate-300 text-[#0146AD] focus:ring-[#0146AD]"
                    />
                    {t("Display Zero Stock Items")}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-gray-700">
                    <input
                      type="checkbox"
                      checked={showAvailable}
                      onChange={(event) => setShowAvailable(event.target.checked)}
                      className="h-5 w-5 rounded border-slate-300 text-[#0146AD] focus:ring-[#0146AD]"
                    />
                    {t("Display Available Items")}
                  </label>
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
          </div>

          <div className="p-4">
            {loading ? (
              <div className="py-10 text-center text-sm text-gray-400">
                {t("Loading opening stock report...")}
              </div>
            ) : (
              <NormalTable<OpeningStockReportRow>
                columns={columns}
                data={filteredRows}
                pagination
                showActions
                actions={{ print: true }}
                onActionClick={(type, row) => {
                  if (type === "print") {
                    openPrintForm("report", {
                      title: "Opening Stock Report",
                      subtitle: "Selected opening stock entry",
                      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
                      rows: [row],
                    });
                  }
                }}
                showTotal
                totalKeys={["quantity", "openingValue"]}
              />
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
