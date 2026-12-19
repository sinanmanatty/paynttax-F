import { useEffect, useMemo, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import SearchableSelect from "../../components/common/SearchableSelect";
import { offersReportColumns, type OffersReportRow } from "../../components/columns/offersReportColumns";
import { getOffersReport, getReportErrorMessage, type OffersReportFilter } from "../../services/reports/reportsService";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function OffersReportPage() {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [rows, setRows] = useState<OffersReportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [extra, setExtra] = useState({ campaignId: "", offerType: "", productId: "", customerId: "" });
  const [dates, setDates] = useState(initialFilters);

  const load = (dateFilters = dates, extraFilters = extra) => {
    setError(null);
    const filters: OffersReportFilter = {
      from_date: dateFilters.fromDate || undefined,
      to_date: dateFilters.toDate || undefined,
      campaign_id: extraFilters.campaignId ? Number(extraFilters.campaignId) : undefined,
      offer_type: extraFilters.offerType || undefined,
      product_id: extraFilters.productId ? Number(extraFilters.productId) : undefined,
      customer_id: extraFilters.customerId ? Number(extraFilters.customerId) : undefined,
    };
    getOffersReport(filters)
      .then((data) => {
        setRows(Array.isArray(data?.rows) ? data.rows as OffersReportRow[] : []);
      })
      .catch((requestError) => {
        setRows([]);
        setError(getReportErrorMessage(requestError, "Failed to load offers report"));
      });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => load(initialFilters, extra), 0);
    return () => window.clearTimeout(timer);
    // Initial report load only; subsequent changes call load explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = useMemo(() => {
    const unique = (key: keyof OffersReportRow, label: keyof OffersReportRow) => Array.from(
      new Map(rows.filter((row) => row[key]).map((row) => [String(row[key]), String(row[label])])).entries(),
    ).map(([value, text]) => ({ value, label: text }));
    return {
      campaigns: unique("campaignId", "offer"),
      products: unique("productId", "product"),
      customers: unique("customerId", "customer"),
    };
  }, [rows]);

  const setFilter = (key: keyof typeof extra, value: string) => {
    const next = { ...extra, [key]: value };
    setExtra(next);
    load(dates, next);
  };

  const summarizeRows = (visibleRows: OffersReportRow[]) => {
    const uses = new Set<string>();
    let totalGrossValue = 0;
    let totalDiscountGiven = 0;
    let totalNetSales = 0;
    let totalFreeQuantity = 0;
    for (const row of visibleRows as any[]) {
      const cids = Array.isArray(row.campaignIds) && row.campaignIds.length > 0
        ? row.campaignIds
        : [row.campaignId];
      for (const cid of cids) {
        if (cid != null) uses.add(`${row.invoiceNo}:${cid}`);
      }
      totalGrossValue += Number(row.grossValue || 0);
      totalDiscountGiven += Number(row.discountAmount || 0);
      totalNetSales += Number(row.netValue || 0);
      if (row.isFree) totalFreeQuantity += Number(row.quantity || 0);
    }
    return {
      totalOfferUses: uses.size,
      totalGrossValue,
      totalDiscountGiven,
      totalNetSales,
      totalFreeQuantity,
    };
  };

  const filtersSlot = (visibleRows: OffersReportRow[]) => {
    const liveSummary = summarizeRows(visibleRows);
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {[
            ["Offer Uses", liveSummary.totalOfferUses],
            ["Gross Value", liveSummary.totalGrossValue],
            ["Discount Given", liveSummary.totalDiscountGiven],
            ["Net Sales", liveSummary.totalNetSales],
            ["Free Products", liveSummary.totalFreeQuantity],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2">
              <div className="text-xs text-slate-500">{label}</div>
              <div className="font-semibold text-[#102c57]">{Number(value || 0).toFixed(label === "Offer Uses" ? 0 : 2)}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
          <SearchableSelect options={[{ value: "", label: "All campaigns" }, ...options.campaigns]} value={extra.campaignId} onChange={(value) => setFilter("campaignId", String(value ?? ""))} placeholder="All campaigns" showScrollbar />
          <SearchableSelect options={[{ value: "", label: "All offer types" }, { value: "PRICE_DISCOUNT", label: "Product Discount" }, { value: "BUY_X_GET_Y", label: "Buy X Get Y" }, { value: "BILL_VALUE_DISCOUNT", label: "Bill Value Discount" }]} value={extra.offerType} onChange={(value) => setFilter("offerType", String(value ?? ""))} placeholder="All offer types" />
          <SearchableSelect options={[{ value: "", label: "All products" }, ...options.products]} value={extra.productId} onChange={(value) => setFilter("productId", String(value ?? ""))} placeholder="All products" showScrollbar />
          <SearchableSelect options={[{ value: "", label: "All customers" }, ...options.customers]} value={extra.customerId} onChange={(value) => setFilter("customerId", String(value ?? ""))} placeholder="All customers" showScrollbar />
        </div>
      </div>
    );
  };

  const config: ReportPageConfig = {
    breadcrumbType: "offers_report",
    title: "Offers Report",
    subtitle: "Historical promotion performance",
    columns: offersReportColumns,
    data: rows,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["normalRate", "grossValue", "discountAmount", "netValue"],
    numberKeys: ["quantity"],
    totalKeys: ["quantity", "grossValue", "discountAmount", "netValue"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: (filter) => {
      const nextDates = { fromDate: filter?.fromDate || "", toDate: filter?.toDate || "" };
      setDates(nextDates);
      load(nextDates, extra);
    },
    filtersSlot,
    errorMessage: error,
    emptyMessage: "No promotional sales found for selected filters.",
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}
