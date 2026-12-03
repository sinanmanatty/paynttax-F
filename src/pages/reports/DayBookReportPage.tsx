import { useEffect, useMemo, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import dayBookColumns from "../../components/reports/dayBookColumns";
import { getDayBook, getReportErrorMessage } from "../../services/reports/reportsService";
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

  const loadDayBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getDayBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load day book"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDayBook(initialFilters);
  }, [initialFilters]);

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
    serverDateFilter: true,
    onFilterChange: loadDayBook,
    loading,
    loadingMessage: "Loading day book...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
