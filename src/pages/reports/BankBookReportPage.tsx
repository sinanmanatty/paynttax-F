import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import bankBookColumns from "../../components/reports/bankBookColumns";
import { getBankBook, getReportErrorMessage } from "../../services/reports/reportsService";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { useStatementBranchScope } from "../../components/hooks/useStatementBranchScope";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function BankBookReportPage() {
  const navigate = useNavigate();
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilters, setActiveFilters] = useState<{ fromDate?: string; toDate?: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const branchScope = useStatementBranchScope();
  const lastFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadBankBook = (filters?: { fromDate?: string; toDate?: string } | null) => {
    lastFilters.current = filters ?? null;
    setErrorMessage(null);
    setActiveFilters(filters ?? null);
    setLoading(true);
    getBankBook({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, branchScope)
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load bank book"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBankBook(lastFilters.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchScope]);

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
      if (row.isUnlinked) {
        // Bank-group ledger with no Bank Master: drill down by LEDGER ID (two
        // ledgers can share a name) and never send a bank_id.
        params.set("ledger", row.ledgerName ?? row.ledger);
        if (row.ledgerId != null) params.set("ledger_id", String(row.ledgerId));
      } else {
        params.set("ledger", row.ledger);
        const bankId = Number(row.bankId);
        if (Number.isFinite(bankId)) params.set("bank_id", String(bankId));
      }
      if (activeFilters?.fromDate) params.set("from_date", activeFilters.fromDate);
      if (activeFilters?.toDate) params.set("to_date", activeFilters.toDate);
      params.set("source", "bank-book");
      navigate(`/report/ledger-report?${params.toString()}`);
    },
    initialFilters,
    filtersSlot: <AdminBranchSelector />,
    serverDateFilter: true,
    onFilterChange: loadBankBook,
    loading,
    loadingMessage: "Loading bank book...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
