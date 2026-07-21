import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import userActivityColumns from "../../components/columns/userActivityColumns";
import { getUserActivityReport } from "../../services/reports/reportsService";

export default function UserActivityReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getUserActivityReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading user activity report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "user_activity_report",
    title: "User Activity Report",
    subtitle: "User login and activity history",
    subtitleSingle: "Selected user activity",
    columns: userActivityColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}