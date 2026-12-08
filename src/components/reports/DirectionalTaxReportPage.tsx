import { useEffect, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "./ReportListPage";
import type { Column } from "../Billing/NormalTable";
import { getReportErrorMessage } from "../../services/reports/reportsService";
import TaxReconciliationSummary from "./TaxReconciliationSummary";
import { historicalTaxRateDisplay, type TaxReportRow } from "./taxReportPresentation";
import { roundNearest } from "../../utils/money";

const numberValue = (value: unknown) =>
  Number(String(value ?? 0).replace(/[^0-9.-]/g, "")) || 0;

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export type TaxDirection = "input" | "output";

// Backend already returns outputTax/inputTax per row (signed, with returns
// negated). This just guards against older/partial payloads that only send
// a flat taxAmount, deriving the directional figure from docType.
const normalizeRows = (rows: TaxReportRow[], direction: TaxDirection) => {
  const taxKey = direction === "output" ? "outputTax" : "inputTax";
  return rows.map((row) => {
    row = { ...row, taxRateDisplay: historicalTaxRateDisplay(row) };
    if (row[taxKey] !== undefined && row[taxKey] !== null) {
      return { ...row, [taxKey]: numberValue(row[taxKey]) };
    }
    const taxAmount = numberValue(row.taxAmount);
    const docType = String(row.docType || row.type || "").toLowerCase();
    const directionalTax = docType.includes("return") ? -taxAmount : taxAmount;
    return { ...row, [taxKey]: directionalTax };
  });
};

// Reusable shell shared by the Input Tax Report and Output Tax Report pages.
// Both pages are identical except for which document types / tax column
// they show, so all filtering, loading, and error-handling logic lives here.
export interface DirectionalTaxReportPageProps {
  breadcrumbType: string;
  title: string;
  subtitle: string;
  subtitleSingle: string;
  columns: Column<TaxReportRow>[];
  direction: TaxDirection;
  fetchReport: (filters: { from_date?: string; to_date?: string }) => Promise<TaxReportRow[]>;
}

export default function DirectionalTaxReportPage({
  breadcrumbType,
  title,
  subtitle,
  subtitleSingle,
  columns,
  direction,
  fetchReport,
}: DirectionalTaxReportPageProps) {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<TaxReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    fetchReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then((rows) => setData(normalizeRows(rows || [], direction)))
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, `Failed to load ${title.toLowerCase()}`));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport(initialFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFilters]);

  const taxKey = direction === "output" ? "outputTax" : "inputTax";

  const computeDirectionalTotals = (rows: TaxReportRow[]) => {
    let taxable = 0;
    let tax = 0;
    let net = 0;
    for (const row of rows) {
      const isReturn = String(row.docType || row.type || "").toLowerCase().includes("return");
      const sign = isReturn ? -1 : 1;
      taxable += sign * Math.abs(numberValue(row.taxableAmount));
      tax += sign * Math.abs(numberValue(row[taxKey] ?? row.taxAmount));
      net += sign * Math.abs(numberValue(row.netAmount));
    }
    const round2 = (n: number) => roundNearest(n + Number.EPSILON);
    return {
      taxableAmount: round2(taxable),
      [taxKey]: round2(tax),
      netAmount: round2(net),
    };
  };

  const config: ReportPageConfig = {
    breadcrumbType,
    title,
    subtitle,
    subtitleSingle,
    columns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["taxableAmount", taxKey, "netAmount"],
    totalKeys: ["taxableAmount", taxKey, "netAmount"],
    computeCustomTotals: computeDirectionalTotals,
    actions: { print: true },
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadReport,
    loading,
    loadingMessage: `Loading ${title.toLowerCase()}...`,
    errorMessage,
    footer: direction === "output"
      ? (rows) => <TaxReconciliationSummary rows={rows} />
      : undefined,
  };

  return <ReportListPage config={config} />;
}
