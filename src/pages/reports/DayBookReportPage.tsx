import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import dayBookColumns from "../../components/reports/dayBookColumns";
import { getDayBook } from "../../services/reports/reportsService";

const getToday = () => new Date().toLocaleDateString("en-CA");

export default function DayBookReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialFilters] = useState(() => {
    const today = getToday();
    return { fromDate: today, toDate: today };
  });

  const loadDayBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setLoading(true);
    getDayBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDayBook(initialFilters);
  }, [initialFilters]);

  if (loading) return <Layout>Loading day book...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "day_book",
    title: "Day Book",
    subtitle: "All vouchers for the selected period",
    subtitleSingle: "Selected voucher",
    columns: dayBookColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["debit", "credit", "balance"],
    expandable: false,
    actions: {},
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadDayBook,
    pagination: false,
  };

  return <ReportListPage config={config} />;
}
