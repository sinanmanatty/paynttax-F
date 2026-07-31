import { useEffect, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { taxReportColumns } from "../../components/columns/taxReportColumns";
import { getReportErrorMessage, getTaxReport } from "../../services/reports/reportsService";

const numberValue = (value: unknown) =>
  Number(String(value ?? 0).replace(/[^0-9.-]/g, "")) || 0;

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const normalizeTaxRows = (rows: any[]) =>
  rows.map((row) => {
    const taxAmount = numberValue(row.taxAmount);
    const docType = String(row.docType || row.type || "").toLowerCase();
    let outputTax = numberValue(row.outputTax);
    let inputTax = numberValue(row.inputTax);

    const hasDirectionalTax =
      row.outputTax !== undefined ||
      row.inputTax !== undefined ||
      row.netTax !== undefined;

    if (!hasDirectionalTax && docType.includes("sale return")) {
      outputTax = -taxAmount;
    } else if (!hasDirectionalTax && docType.includes("purchase return")) {
      inputTax = -taxAmount;
    } else if (!hasDirectionalTax && docType.includes("sale")) {
      outputTax = taxAmount;
    } else if (!hasDirectionalTax && docType.includes("purchase")) {
      inputTax = taxAmount;
    }

    return {
      ...row,
      outputTax,
      inputTax,
      netTax:
        row.netTax === undefined || row.netTax === null || row.netTax === ""
          ? outputTax - inputTax
          : numberValue(row.netTax),
    };
  });

export default function TaxReportPage() {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadTaxReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getTaxReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then((rows) => setData(normalizeTaxRows(rows || [])))
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load tax report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTaxReport(initialFilters);
  }, [initialFilters]);

  const config: ReportPageConfig = {
    breadcrumbType: "tax_report",
    title: "Tax Report",
    subtitle: "Output tax minus input tax summary",
    subtitleSingle: "Selected tax report entry",
    columns: taxReportColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["taxableAmount", "outputTax", "inputTax", "netTax", "netAmount"],
    numberKeys: ["taxPercent"],
    totalKeys: ["outputTax", "inputTax", "netTax"],
    actions: { print: true },
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadTaxReport,
    loading,
    loadingMessage: "Loading tax report...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
