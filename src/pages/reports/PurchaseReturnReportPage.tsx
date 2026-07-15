import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReturnReportColumns } from "../../components/columns/purchaseReturnReportColumns.tsx";
import { purchaseReturnReportData } from "../../data/Reports/purchaseReturnReportData.ts";

const config: ReportPageConfig = {
  breadcrumbType: "purchase_return_report",
  title: "Purchase Return Report",
  subtitle: "Purchase return transaction summary",
  subtitleSingle: "Selected purchase return transaction",
  columns: purchaseReturnReportColumns,
  data: purchaseReturnReportData,
  dateKey: "purchaseReturnDate",
  dateColumnKey: "purchaseReturnDate",
  amountKeys: ["netValue", "taxAmount", "netAmount"],
  totalKeys: ["netValue", "taxAmount", "netAmount"],
  createRoute: "/inventory/purchase-return",
  expandable: true,
  actions: { print: true, edit: true, delete: true },
};

export default function PurchaseReturnReportPage() {
  return <ReportListPage config={config} />;
}
