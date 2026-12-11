import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../../i18n";
import InventoryUnitSummary from "../inventory/InventoryUnitSummary";
import HistoricalOfferDetails, { type HistoricalOffer } from "./HistoricalOfferDetails";
import type { InventoryUnitSummary as Unit } from "../../services/inventory/inventoryUnitService";
import { currencyDecimals } from "../../utils/money";

type ExpandedTab = "info" | "details";

type InfoItem = {
  label: string;
  value: string | number | null | undefined;
};

type Props = {
  row: Record<string, unknown>;
  activeTab: ExpandedTab;
  onTabChange: (tab: ExpandedTab) => void;
};

const DETAIL_TOTAL_KEYS = ["grossAmount", "netValue", "taxAmount", "netAmount", "total", "net"];
const PAGE_SIZE = 10;

function isHistoricalReward(value: unknown) {
  const saved = value as HistoricalOffer | null;
  return saved?.snapshot?.is_reward === true || saved?.snapshot?.is_free === true;
}

function getExpandedPrefix(row: Record<string, unknown>) {
  if (row.kotNo) return "KOT";
  if (row.purchaseReturnNo) return "PURCHASE RETURN";
  if (row.salesReturnNo) return "SALE RETURN";
  if (row.purchaseNo) return "PURCHASE";
  if (row.salesNo || row.invoiceNo) return "SALE";
  if (row.stockValue !== undefined) return "STOCK";
  return "REPORT";
}

function parseAmount(value: unknown) {
  return Number(String(value ?? "").replace(/[^0-9.-]/g, "") || 0);
}

function formatLabel(key: string) {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .trim()
    .toUpperCase();
}

export default function ReportExpandedDetails({
  row,
  activeTab,
  onTabChange,
}: Props) {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const prefix = getExpandedPrefix(row);
  const isSale = prefix === "SALE" && Boolean(row.salesNo);
  const isSaleReturn = prefix === "SALE RETURN";
  const compactDetails = isSale || isSaleReturn;
  const info = (row.info ?? []) as InfoItem[];
  const details = useMemo(
    () => (row.details ?? []) as Record<string, unknown>[],
    [row.details],
  );
  const columns = useMemo(
    () => {
      const hidden = ["inventoryUnits", "inventory_units", "historicalOffer"];
      if (isSale) hidden.push("barcode", "barcodeSource", "itemCode", "appliedRate", "offer", "offerType", "promotionStatus");
      if (isSaleReturn) hidden.push("itemCode", "barcode", "barcodeSource", "taxableBase", "isTaxOnMargin");
      const visible = Object.keys(details[0] || {}).filter((key) => !hidden.includes(key));
      return isSale ? [...visible, "offerDetails"] : visible;
    },
    [details, isSale, isSaleReturn],
  );
  const unitGroups = useMemo(
    () => details
      .map((item) => ({
        itemName: String(item.itemName || item.product || "Product"),
        units: Array.isArray(item.inventoryUnits)
          ? item.inventoryUnits as Unit[]
          : Array.isArray(item.inventory_units)
            ? item.inventory_units as Unit[]
            : [],
      }))
      .filter((group) => group.units.length > 0),
    [details],
  );
  const totalPages = Math.max(1, Math.ceil(details.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;
  const paginatedDetails = details.slice(start, start + PAGE_SIZE);

  const totals = DETAIL_TOTAL_KEYS.reduce<Record<string, number>>((acc, key) => {
    acc[key] = details.reduce((sum, item) => sum + parseAmount(item[key]), 0);
    return acc;
  }, {});

  const handleTabChange = (tab: ExpandedTab) => {
    setPage(1);
    onTabChange(tab);
  };

  return (
    <>
      <div className="mb-3 flex w-full max-w-full items-center gap-3 text-xs font-semibold">
        <button
          type="button"
          onClick={() => handleTabChange("info")}
          className={
            activeTab === "info"
              ? "rounded-md bg-[#0146AD] px-5 py-2 text-white shadow-md"
              : "rounded-md px-5 py-2 text-slate-500 hover:bg-slate-50"
          }
        >
          {t(prefix)} {t("INFO")}
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("details")}
          className={
            activeTab === "details"
              ? "rounded-md bg-[#0146AD] px-5 py-2 text-white shadow-md"
              : "rounded-md px-5 py-2 text-slate-500 hover:bg-slate-50"
          }
        >
          {t(prefix)} {t("DETAILS")}
        </button>
      </div>

      {activeTab === "info" && (
        <div className="grid w-full max-w-full grid-cols-1 gap-x-8 gap-y-1.5 rounded-md border border-slate-300 px-5 py-3 text-[12px] sm:grid-cols-2 xl:grid-cols-3">
          {info.map((item, index) => (
            <div
              key={`${item.label}-${index}`}
              className="grid min-w-0 grid-cols-[120px_minmax(0,1fr)] items-baseline gap-3 leading-5"
            >
              <p className="truncate font-semibold text-[#0d254b]">
                {t(item.label)}
              </p>
              <p className="truncate text-slate-600">{item.value ?? "-"}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === "details" && (
        <div className="w-full max-w-full overflow-hidden rounded-md border border-slate-300 bg-white px-4 py-3">
          <div className="overflow-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  {columns.map((key) => (
                    <th key={key} className={`px-3 py-2 font-semibold ${compactDetails ? "whitespace-nowrap " : ""}${compactDetails && DETAIL_TOTAL_KEYS.includes(key) ? "text-right" : "text-left"}`}>
                      {t(formatLabel(key))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginatedDetails.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(columns.length, 1)}
                      className="px-3 py-4 text-center text-slate-400"
                    >
                      {t("No details found")}
                    </td>
                  </tr>
                ) : (
                  paginatedDetails.map((item, index) => (
                    <tr key={index} className={`border-t border-slate-200 ${isSale && isHistoricalReward(item.historicalOffer) ? "bg-blue-50" : ""}`}>
                      {columns.map((key) => (
                        <td key={key} className={`px-3 py-2 text-slate-700 ${compactDetails && DETAIL_TOTAL_KEYS.includes(key) ? "text-right whitespace-nowrap" : ""}`}>
                          {isSale && key === "offerDetails"
                            ? <HistoricalOfferDetails value={item.historicalOffer as HistoricalOffer | null} />
                            : String(item[key] ?? "-")}
                        </td>
                      ))}
                    </tr>
                  ))
                )}

                {details.length > 0 && columns.some((k) => DETAIL_TOTAL_KEYS.includes(k)) && (
                  <tr className="border-t border-slate-200 font-semibold text-[#0d254b]">
                    {columns.map((key, index) => (
                      <td key={key} className={`px-3 py-2 ${compactDetails && DETAIL_TOTAL_KEYS.includes(key) ? "text-right" : ""}`}>
                        {index === 0
                          ? t("Total")
                          : DETAIL_TOTAL_KEYS.includes(key)
                            ? totals[key].toFixed(currencyDecimals())
                            : ""}
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-3 flex items-center justify-end gap-2 text-xs text-slate-500">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="rounded-md p-1 disabled:opacity-40"
                aria-label={t("Previous details page")}
              >
                <ChevronLeft size={16} />
              </button>
              <span className="rounded-md bg-slate-100 px-3 py-1 font-semibold text-[#0d254b]">
                {page}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                className="rounded-md p-1 disabled:opacity-40"
                aria-label={t("Next details page")}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          <InventoryUnitSummary groups={unitGroups} />
        </div>
      )}
    </>
  );
}
