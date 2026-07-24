import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import cashBookColumns from "../../components/reports/cashBookColumns";
import { getCashBook } from "../../services/reports/reportsService";

export default function CashBookReportPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilters, setActiveFilters] = useState<{ fromDate?: string; toDate?: string } | null>(null);

  const loadCashBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setActiveFilters(filters ?? null);
    setLoading(true);
    getCashBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCashBook();
  }, []);

  if (loading) return <Layout>Loading cash book...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "cash_book",
    title: "Cash Book",
    subtitle: "Cash in / cash out with running balance",
    subtitleSingle: "Selected cash entry",
    columns: cashBookColumns,
    data,
    amountKeys: ["openingBalance", "debit", "credit", "closingBalance"],
    totalKeys: ["openingBalance", "debit", "credit", "closingBalance"],
    expandable: false,
    actions: { view: true },
    onActionClick: (type, row) => {
      if (type !== "view") return;
      const params = new URLSearchParams();
      params.set("ledger", row.ledger || "CASH");
      if (activeFilters?.fromDate) params.set("from_date", activeFilters.fromDate);
      if (activeFilters?.toDate) params.set("to_date", activeFilters.toDate);
      params.set("source", "cash-book");
      navigate(`/report/ledger-report?${params.toString()}`);
    },
    serverDateFilter: true,
    onFilterChange: loadCashBook,
  };

  return <ReportListPage config={config} />;
}
