import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import cashBookColumns from "../../components/reports/cashBookColumns";
import { getCashBook, getReportErrorMessage } from "../../services/reports/reportsService";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { useStatementBranchScope } from "../../components/hooks/useStatementBranchScope";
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

  const branchScope = useStatementBranchScope();
  const lastFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadCashBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    lastFilters.current = filters ?? null;
    setErrorMessage(null);
    setActiveFilters(filters ?? null);
    setLoading(true);
    getCashBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, branchScope)
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load cash book"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCashBook(lastFilters.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchScope]);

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
    filtersSlot: <AdminBranchSelector />,
    serverDateFilter: true,
    onFilterChange: loadCashBook,
    loading,
    loadingMessage: "Loading cash book...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
