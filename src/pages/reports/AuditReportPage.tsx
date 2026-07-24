import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import auditReportColumns from "../../components/columns/auditReportColumns";
import { getAuditReport } from "../../services/reports/reportsService";

export default function AuditReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAuditReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading audit report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "audit_report",
    title: "Audit Report",
    subtitle: "Audit activity report",
    subtitleSingle: "Selected audit activity",
    columns: auditReportColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}
