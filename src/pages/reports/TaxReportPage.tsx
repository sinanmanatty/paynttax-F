import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { taxReportColumns } from "../../components/columns/taxReportColumns";
import { taxReportData } from "../../data/Reports/taxReportData";

const config: ReportPageConfig = {
  breadcrumbType: "tax_report",
  title: "Tax Report",
  subtitle: "Tax calculation summary",
  subtitleSingle: "Selected tax report entry",
  columns: taxReportColumns,
  data: taxReportData,
  dateKey: "date",
  dateColumnKey: "date",
  amountKeys: ["taxAmount", "netAmount"],
  numberKeys: ["taxPercent"],
  totalKeys: ["taxPercent", "taxAmount", "netAmount"],
  expandable: true,
  actions: { print: true, delete: true },
};

export default function TaxReportPage() {
  return <ReportListPage config={config} />;
}
