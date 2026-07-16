import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesReturnReportColumns } from "../../components/columns/salesReturnReportColumns";
import { salesReturnData } from "../../data/Reports/salesReturnReportData";

const config: ReportPageConfig = {
  breadcrumbType: "sales_return_report",
  title: "Sales Return Report",
  subtitle: "Sales return transaction summary",
  subtitleSingle: "Selected sales return transaction",
  columns: salesReturnReportColumns,
  data: salesReturnData,
  dateKey: "salesReturnDate",
  dateColumnKey: "salesReturnDate",
  amountKeys: ["netValue", "taxAmount", "netAmount"],
  totalKeys: ["netValue", "taxAmount", "netAmount"],
  createRoute: "/user/billing/return",
  expandable: true,
  actions: { print: true, delete: true },
};

export default function SalesReturnReportPage() {
  return <ReportListPage config={config} />;
}
