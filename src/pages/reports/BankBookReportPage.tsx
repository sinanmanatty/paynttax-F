import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import bankBookColumns from "../../components/reports/bankBookColumns";
import { getBankBook } from "../../services/reports/reportsService";

export default function BankBookReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getBankBook()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading bank book...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "bank_book",
    title: "Bank Book",
    subtitle: "Bank in / bank out with running balance",
    subtitleSingle: "Selected bank entry",
    columns: bankBookColumns,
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