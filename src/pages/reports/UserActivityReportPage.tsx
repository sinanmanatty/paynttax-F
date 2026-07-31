import { useEffect, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import userActivityColumns from "../../components/columns/userActivityColumns";
import { getReportErrorMessage, getUserActivityReport } from "../../services/reports/reportsService";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function UserActivityReportPage() {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadUserActivityReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getUserActivityReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load user activity report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUserActivityReport(initialFilters);
  }, [initialFilters]);

  const config: ReportPageConfig = {
    breadcrumbType: "user_activity_report",
    title: "User Activity Report",
    subtitle: "User login and activity history",
    subtitleSingle: "Selected user activity",
    columns: userActivityColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadUserActivityReport,
    actions: { print: true },
    loading,
    loadingMessage: "Loading user activity report...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
