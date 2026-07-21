import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import dayBookColumns from "../../components/reports/dayBookColumns";
import { getDayBook } from "../../services/reports/reportsService";

export default function DayBookReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDayBook()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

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
    amountKeys: ["debit", "credit"],
    totalKeys: ["debit", "credit"],
    expandable: false,
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}