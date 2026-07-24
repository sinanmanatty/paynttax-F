import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import bankBookColumns from "../../components/reports/bankBookColumns";
import { getBankBook } from "../../services/reports/reportsService";

export default function BankBookReportPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilters, setActiveFilters] = useState<{ fromDate?: string; toDate?: string } | null>(null);

  const loadBankBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setActiveFilters(filters ?? null);
    setLoading(true);
    getBankBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBankBook();
  }, []);

  if (loading) return <Layout>Loading bank book...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "bank_book",
    title: "Bank Book",
    subtitle: "Bank in / bank out with running balance",
    subtitleSingle: "Selected bank entry",
    columns: bankBookColumns,
    data,
    amountKeys: ["openingBalance", "debit", "credit", "closingBalance"],
    totalKeys: ["openingBalance", "debit", "credit", "closingBalance"],
    expandable: false,
    actions: { view: true },
    onActionClick: (type, row) => {
      if (type !== "view") return;
      const params = new URLSearchParams();
      params.set("ledger", row.ledger);
      if (activeFilters?.fromDate) params.set("from_date", activeFilters.fromDate);
      if (activeFilters?.toDate) params.set("to_date", activeFilters.toDate);
      params.set("source", "bank-book");
      navigate(`/report/ledger-report?${params.toString()}`);
    },
    serverDateFilter: true,
    onFilterChange: loadBankBook,
  };

  return <ReportListPage config={config} />;
}
