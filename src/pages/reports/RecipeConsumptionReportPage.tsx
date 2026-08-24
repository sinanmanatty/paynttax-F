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
  getRecipeConsumptionReport,
  type RecipeConsumptionRow,
} from "../../services/reports/reportsService";
import { getStockLocations } from "../../services/creations/stockLocationService";

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const toDateInput = (date: Date) => date.toISOString().slice(0, 10);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

type StockLocationOption = { id: number; name: string };

const printColumns = [
  { key: "raw_material_name", label: "Raw Material" },
  { key: "raw_material_code", label: "Code" },
  { key: "unit", label: "Unit" },
  { key: "total_qty_consumed", label: "Total Qty Consumed", format: "number" as const },
  { key: "avg_cost_rate", label: "Avg Cost Rate", format: "currency" as const },
  { key: "total_cost_value", label: "Total Cost Value", format: "currency" as const },
];

const columns: Column<RecipeConsumptionRow>[] = [
  {
    key: "raw_material_name",
    label: "RAW MATERIAL",
    render: (row) => (
      <div>
        <p className="font-medium text-[#0d254b]">{row.raw_material_name}</p>
        <p className="text-[10px] text-gray-400">{row.raw_material_code || "-"}</p>
      </div>
    ),
  },
  { key: "unit", label: "UNIT" },
  {
    key: "total_qty_consumed",
    label: "TOTAL QTY CONSUMED",
    render: (row) => `${row.total_qty_consumed} ${row.unit}`,
  },
  {
    key: "avg_cost_rate",
    label: "AVG COST RATE",
    render: (row) => formatAmount(row.avg_cost_rate),
  },
  {
    key: "total_cost_value",
    label: "TOTAL COST VALUE",
    render: (row) => `${formatAmount(row.total_cost_value)} INR`,
  },
  {
    key: "finished_goods",
    label: "FINISHED GOODS",
    render: (row) =>
      row.finished_goods.length === 0 ? (
        <span className="text-[10px] text-gray-400">-</span>
      ) : (
        <div className="flex flex-wrap gap-1">
          {row.finished_goods.slice(0, 3).map((fg) => (
            <span
              key={fg.product_id}
              className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-[#0146AD]"
            >
              {fg.product_name} · {fg.qty_consumed}
            </span>
          ))}
          {row.finished_goods.length > 3 && (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500">
              +{row.finished_goods.length - 3} more
            </span>
          )}
        </div>
      ),
  },
];

function ConsumptionExpandedDetails({ row }: { row: RecipeConsumptionRow }) {
  const { t } = useLanguage();
  return (
    <div className="mx-auto w-[92%] max-w-[1550px] space-y-2 rounded-md border border-slate-300 px-5 py-3 text-[12px]">
      <p className="font-semibold text-[#0d254b]">{t("Finished Goods Breakdown")}</p>
      {row.finished_goods.length === 0 ? (
        <p className="text-gray-400">{t("No finished-goods breakdown available for this range.")}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {row.finished_goods.map((fg) => (
            <span
              key={fg.product_id}
              className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-[#0146AD]"
            >
              {fg.product_name} — {fg.qty_consumed} {row.unit}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function RecipeConsumptionReportPage() {
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();
  const [rows, setRows] = useState<RecipeConsumptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<StockLocationOption[]>([]);

  const [fromDate, setFromDate] = useState(toDateInput(daysAgo(30)));
  const [toDate, setToDate] = useState(toDateInput(new Date()));
  const [locationId, setLocationId] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  useEffect(() => {
    getStockLocations()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setLocations(raw.map((l: any) => ({ id: l.id, name: l.name })));
      })
      .catch(() => setLocations([]));
  }, []);

  const loadReport = () => {
    setLoading(true);
    getRecipeConsumptionReport({
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
      stock_location_id: locationId !== "all" ? Number(locationId) : undefined,
    })
      .then((data) => {
        setRows(data?.rows ?? []);
      })
      .catch(() => {
        setRows([]);
        toast.error(t("Failed to load recipe consumption report"));
      })
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadReport, []);

  const filteredRows = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.raw_material_name.toLowerCase().includes(q) ||
        (row.raw_material_code || "").toLowerCase().includes(q),
    );
  }, [appliedSearch, rows]);

  const totals = useMemo(
    () => ({
      total_qty_consumed: filteredRows.reduce((sum, r) => sum + r.total_qty_consumed, 0),
      total_cost_value: filteredRows.reduce((sum, r) => sum + r.total_cost_value, 0),
    }),
    [filteredRows],
  );

  const handleShow = () => loadReport();

  const handleClear = () => {
    setFromDate(toDateInput(daysAgo(30)));
    setToDate(toDateInput(new Date()));
    setLocationId("all");
    setSearchTerm("");
    setAppliedSearch("");
    setTimeout(loadReport, 0);
  };

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Recipe / Raw Material Consumption Report",
      subtitle: `${fromDate} to ${toDate}`,
      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
      rows: filteredRows,
      totals,
    });
  };

  const handleExport = () => {
    const headers = printColumns.map((column) => t(column.label));
    const csvRows = filteredRows.map((row) =>
      [
        row.raw_material_name,
        row.raw_material_code || "-",
        row.unit,
        row.total_qty_consumed,
        row.avg_cost_rate,
        row.total_cost_value,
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
    link.download = "recipe-consumption-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="recipe_consumption_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="recipe_consumption_report"
            docNo={String(filteredRows.length)}
            onPrintClick={handlePrint}
            onAction={(action) => {
              if (action === "export") handleExport();
              if (action === "send") toast.success(t("Recipe consumption report ready to send"));
            }}
          />

          <div className="border-b border-gray-200 px-4 py-3">
            <p className="mb-3 text-xs text-gray-500">
              {t("Raw material usage driven by Recipe/BOM auto-backflush on posted sales.")}
            </p>

            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("From")}</p>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                  className="h-7 rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("To")}</p>
                <input
                  type="date"
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                  className="h-7 rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Stock Location")}</p>
                <select
                  value={locationId}
                  onChange={(event) => setLocationId(event.target.value)}
                  className="h-7 min-w-[140px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                >
                  <option value="all">{t("All")}</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Raw Material")}</p>
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") setAppliedSearch(searchTerm);
                  }}
                  placeholder={t("Search raw material...")}
                  className="h-7 min-w-[190px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAppliedSearch(searchTerm);
                    handleShow();
                  }}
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
                {t("Loading recipe consumption report...")}
              </div>
            ) : (
              <NormalTable<RecipeConsumptionRow>
                columns={columns}
                data={filteredRows}
                expandable
                renderExpanded={(row) => <ConsumptionExpandedDetails row={row} />}
                pagination
                showActions
                actions={{ print: true }}
                onActionClick={(type, row) => {
                  if (type === "print") {
                    openPrintForm("report", {
                      title: "Recipe / Raw Material Consumption Report",
                      subtitle: "Selected raw material",
                      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
                      rows: [row],
                    });
                  }
                }}
                showTotal
                totalKeys={["total_qty_consumed", "total_cost_value"]}
              />
            )}
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
