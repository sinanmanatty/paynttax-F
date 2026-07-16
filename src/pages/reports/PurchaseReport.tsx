import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReportColumns } from "../../components/columns/purchaseReportColumns";
import { purchaseReportData } from "../../data/Reports/purchaseReportData";

const config: ReportPageConfig = {
  breadcrumbType: "purchase_report",
  title: "Purchase Report",
  subtitle: "Purchase transaction summary",
  subtitleSingle: "Selected purchase transaction",
  columns: purchaseReportColumns,
  data: purchaseReportData,
  dateKey: "purchaseDate",
  dateColumnKey: "purchaseDate",
  amountKeys: ["netValue", "taxAmount", "netAmount"],
  totalKeys: ["netValue", "taxAmount", "netAmount"],
  createRoute: "/user/inventory/purchase",
  expandable: true,
  actions: { print: true, edit: true, delete: true },
};

export default function PurchaseReportPage() {
  return <ReportListPage config={config} />;
}
