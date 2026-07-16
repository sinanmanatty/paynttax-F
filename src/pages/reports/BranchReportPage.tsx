import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import branchReportColumns from "../../components/columns/branchReportColumns";
import { branchReportData } from "../../data/Reports/branchReportData";

const config: ReportPageConfig = {
  breadcrumbType: "branch_report",
  title: "Branch Report",
  subtitle: "Branch activity report",
  subtitleSingle: "Selected branch report entry",
  columns: branchReportColumns,
  data: branchReportData,
  dateKey: "date",
  dateColumnKey: "date",
  actions: { print: true },
};

export default function BranchReportPage() {
  return <ReportListPage config={config} />;
}
