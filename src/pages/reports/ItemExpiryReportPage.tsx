import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import NormalTable, { type Column } from "../../components/Billing/NormalTable";
import { usePrintModal } from "../../context/PrintModalContext";
import { useLanguage } from "../../i18n";
import {
  getItemExpiryReport,
  type ItemExpiryRow,
} from "../../services/inventory/StockService";
import Select from "../../components/common/Select";

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const toDateInput = (date: Date) => date.toISOString().slice(0, 10);

type FilterBy = "all" | "itemName" | "itemCode" | "category";
type SortBy = "all" | "itemName" | "itemCode" | "expiryDate" | "stock" | "cost";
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
  { value: "expiryDate", label: "Expiry Date" },
  { value: "stock", label: "Qty" },
  { value: "cost", label: "Cost" },
];

const statusStyles: Record<string, string> = {
  Expired: "bg-red-50 text-red-600",
  "Expiring Soon": "bg-amber-50 text-amber-600",
  OK: "bg-green-50 text-green-600",
};

const printColumns = [
  { key: "itemName", label: "Item Name" },
  { key: "itemCode", label: "Item Code" },
  { key: "batchNo", label: "Batch No" },
  { key: "stock", label: "Available Qty", format: "number" as const },
  { key: "packDate", label: "Pack Date" },
  { key: "expiryDate", label: "Expiry Date" },
  { key: "daysToExpiry", label: "Days Remaining" },
  { key: "warehouse", label: "Warehouse" },
  { key: "category", label: "Category" },
  { key: "cost", label: "Cost", format: "currency" as const },
  { key: "stockValue", label: "Amount", format: "currency" as const },
];

const columns: Column<ItemExpiryRow>[] = [
  { key: "itemName", label: "PRODUCT" },
  { key: "itemCode", label: "ITEM CODE" },
  { key: "batchNo", label: "BATCH NO" },
  {
    key: "stock",
    label: "AVAILABLE QTY",
    render: (row) => `${row.stock}`,
  },
  {
    key: "packDate",
    label: "PACK DATE",
    render: (row) => (row.packDate ? formatDate(row.packDate) : "-"),
  },
  {
    key: "expiryDate",
    label: "EXPIRY DATE",
    render: (row) => formatDate(row.expiryDate),
  },
  {
    key: "daysToExpiry",
    label: "DAYS REMAINING",
    render: (row) => (row.daysToExpiry < 0 ? `${Math.abs(row.daysToExpiry)} days ago` : `${row.daysToExpiry}`),
  },
  { key: "warehouse", label: "WAREHOUSE" },
  { key: "category", label: "CATEGORY" },
  {
    key: "stockValue",
    label: "AMOUNT",
    render: (row) => `${formatAmount(row.stockValue)} INR`,
  },
  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span className={`rounded px-2 py-0.5 text-xs font-medium ${statusStyles[row.status] || ""}`}>
        {row.status}
      </span>
    ),
  },
];

export default function ItemExpiryReportPage() {
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();
  const [rows, setRows] = useState<ItemExpiryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterBy, setFilterBy] = useState<FilterBy>("all");
  const [expiryFrom, setExpiryFrom] = useState(toDateInput(new Date()));
  const [expiryTo, setExpiryTo] = useState(toDateInput(new Date()));
  const [sortBy, setSortBy] = useState<SortBy>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  useEffect(() => {
    getItemExpiryReport()
      .then((res) => {
        const raw: ItemExpiryRow[] = res?.data?.data ?? [];
        setRows(raw);
      })
      .catch(() => {
        setRows([]);
        toast.error(t("Failed to load item expiry report"));
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredRows = useMemo(() => {
    const loweredSearch = appliedSearch.trim().toLowerCase();
    const from = expiryFrom ? new Date(expiryFrom) : null;
    const to = expiryTo ? new Date(expiryTo) : null;
    if (to) to.setHours(23, 59, 59, 999);

    const visible = rows.filter((row) => {
      const expiry = new Date(row.expiryDate);
      if (from && expiry < from) return false;
      if (to && expiry > to) return false;

      if (!loweredSearch) return true;
      const searchableValues =
        filterBy === "all"
          ? [row.itemName, row.itemCode, row.category]
          : [String(row[filterBy])];
      return searchableValues.some((value) => value.toLowerCase().includes(loweredSearch));
    });

    if (sortBy === "all") return visible;
    return [...visible].sort((a, b) => {
      const direction = sortOrder === "asc" ? 1 : -1;
      if (sortBy === "expiryDate") {
        return (new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()) * direction;
      }
      const left = a[sortBy];
      const right = b[sortBy];
      if (typeof left === "number" && typeof right === "number") return (left - right) * direction;
      return String(left).localeCompare(String(right)) * direction;
    });
  }, [appliedSearch, expiryFrom, expiryTo, filterBy, rows, sortBy, sortOrder]);

  const totals = useMemo(
    () => ({
      stock: filteredRows.reduce((sum, row) => sum + row.stock, 0),
      cost: filteredRows.reduce((sum, row) => sum + row.cost, 0),
      stockValue: filteredRows.reduce((sum, row) => sum + row.stockValue, 0),
    }),
    [filteredRows],
  );

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Item Expiry Report",
      subtitle: "Keep track of Expiring Items",
      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
      rows: filteredRows,
      totals,
    });
  };

  const handleExport = () => {
    const headers = printColumns.map((column) => t(column.label));
    const csvRows = filteredRows.map((row) =>
      [row.itemName, row.itemCode, row.batchNo, row.stock, row.packDate ?? "-", row.expiryDate, row.daysToExpiry, row.warehouse, row.category, row.cost, row.stockValue]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[headers.join(","), ...csvRows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "item-expiry-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setFilterBy("all");
    setExpiryFrom(toDateInput(new Date()));
    setExpiryTo(toDateInput(new Date()));
    setSortBy("all");
    setSortOrder("asc");
    setSearchTerm("");
    setAppliedSearch("");
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="item_expiry_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="item_expiry_report"
            docNo={String(filteredRows.length)}
            onPrintClick={handlePrint}
            onAction={(action) => {
              if (action === "export") handleExport();
              if (action === "send") toast.success(t("Item expiry report ready to send"));
            }}
          />

          <div className="border-b border-gray-200 px-4 py-3">
            <p className="mb-3 text-xs text-gray-500">{t("Keep track of Expiring Items")}</p>

            <div className="flex flex-wrap items-end gap-2">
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
                <p className="text-[10px] text-gray-500">{t("Expiry From")}</p>
                <input
                  type="date"
                  value={expiryFrom}
                  onChange={(event) => setExpiryFrom(event.target.value)}
                  className="h-7 rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("To")}</p>
                <input
                  type="date"
                  value={expiryTo}
                  onChange={(event) => setExpiryTo(event.target.value)}
                  className="h-7 rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Sort By")}</p>
                <Select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as SortBy)}
                  className="h-7 min-w-[120px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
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
                {t("Loading item expiry report...")}
              </div>
            ) : (
              <NormalTable<ItemExpiryRow>
                columns={columns}
                data={filteredRows}
                pagination
                showActions
                actions={{ print: true }}
                onActionClick={(type, row) => {
                  if (type === "print") {
                    openPrintForm("report", {
                      title: "Item Expiry Report",
                      subtitle: "Selected item",
                      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
                      rows: [row],
                    });
                  }
                }}
                showTotal
                totalKeys={["stock", "cost", "stockValue"]}
              />
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
