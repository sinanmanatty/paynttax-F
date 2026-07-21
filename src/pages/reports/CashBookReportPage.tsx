import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import cashBookColumns from "../../components/reports/cashBookColumns";
import { getCashBook } from "../../services/reports/reportsService";

export default function CashBookReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCashBook()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading cash book...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "cash_book",
    title: "Cash Book",
    subtitle: "Cash in / cash out with running balance",
    subtitleSingle: "Selected cash entry",
    columns: cashBookColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["debit", "credit", "balance"],
    totalKeys: ["debit", "credit"],
    expandable: false,
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}