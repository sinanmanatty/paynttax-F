import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import auditReportColumns from "../../components/columns/auditReportColumns";
import { auditReportData } from "../../data/Reports/auditReportData";

const config: ReportPageConfig = {
  breadcrumbType: "audit_report",
  title: "Audit Report",
  subtitle: "Audit activity report",
  subtitleSingle: "Selected audit activity",
  columns: auditReportColumns,
  data: auditReportData,
  dateKey: "date",
  dateColumnKey: "date",
  actions: { print: true },
};

export default function AuditReportPage() {
  return <ReportListPage config={config} />;
}
