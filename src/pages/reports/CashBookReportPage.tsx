import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import cashBookColumns from "../../components/reports/cashBookColumns";
import { getCashBook, getReportErrorMessage } from "../../services/reports/reportsService";
import { usePrintCompanyProfile } from "../../utils/printCompanyProfile";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function CashBookReportPage() {
  const navigate = useNavigate();
  const { currencySymbol, currencyResolved } = usePrintCompanyProfile();
  const currency = currencyResolved ? currencySymbol : "";
  const columns = useMemo(() => cashBookColumns(currency), [currency]);
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilters, setActiveFilters] = useState<{ fromDate?: string; toDate?: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadCashBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setActiveFilters(filters ?? null);
    setLoading(true);
    getCashBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load cash book"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCashBook(initialFilters);
  }, [initialFilters]);

  const config: ReportPageConfig = {
    breadcrumbType: "cash_book",
    title: "Cash Book",
    subtitle: "Cash in / cash out with running balance",
    subtitleSingle: "Selected cash entry",
    columns,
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
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadCashBook,
    loading,
    loadingMessage: "Loading cash book...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
