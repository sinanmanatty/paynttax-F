import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesReportColumns } from "../../components/columns/salesReportColumns.ts";
import { salesReportData } from "../../data/Reports/salesReportData.ts";

const config: ReportPageConfig = {
  breadcrumbType: "sales_report",
  title: "Sales Report",
  subtitle: "Sales transaction summary",
  subtitleSingle: "Selected sales transaction",
  columns: salesReportColumns,
  data: salesReportData,
  dateKey: "salesDate",
  dateColumnKey: "salesDate",
  amountKeys: ["netValue", "taxAmount", "netAmount"],
  totalKeys: ["netValue", "taxAmount", "netAmount"],
  createRoute: "/user/billing",
  expandable: true,
  actions: { print: true, edit: true, delete: true },
};

export default function SalesReportPage() {
  return <ReportListPage config={config} />;
}
