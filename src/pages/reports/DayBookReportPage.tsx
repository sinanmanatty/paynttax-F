import { useEffect, useMemo, useRef, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import dayBookColumns from "../../components/reports/dayBookColumns";
import { getDayBook, getReportErrorMessage } from "../../services/reports/reportsService";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { useStatementBranchScope } from "../../components/hooks/useStatementBranchScope";
import { usePrintCompanyProfile } from "../../utils/printCompanyProfile";

const getToday = () => new Date().toLocaleDateString("en-CA");

export default function DayBookReportPage() {
  const { currencySymbol, currencyResolved } = usePrintCompanyProfile();
  const currency = currencyResolved ? currencySymbol : "";
  const columns = useMemo(() => dayBookColumns(currency), [currency]);
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [initialFilters] = useState(() => {
    const today = getToday();
    return { fromDate: today, toDate: today };
  });

  const branchScope = useStatementBranchScope();
  const lastFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadDayBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    lastFilters.current = filters ?? null;
    setErrorMessage(null);
    setLoading(true);
    getDayBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, branchScope)
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load day book"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDayBook(lastFilters.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchScope]);

  const config: ReportPageConfig = {
    breadcrumbType: "day_book",
    title: "Day Book",
    subtitle: "All vouchers for the selected period",
    subtitleSingle: "Selected voucher",
    columns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["debit", "credit", "balance"],
    expandable: false,
    actions: {},
    initialFilters,
    filtersSlot: <AdminBranchSelector />,
    serverDateFilter: true,
    onFilterChange: loadDayBook,
    loading,
    loadingMessage: "Loading day book...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
