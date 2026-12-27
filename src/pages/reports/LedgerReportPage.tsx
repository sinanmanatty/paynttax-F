import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Download, Filter, Printer, Send } from "lucide-react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { usePrintModal } from "../../context/PrintModalContext";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getBanks } from "../../services/creations/bankService";
import { getLedgerReport } from "../../services/reports/reportsService";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { useStatementBranchScope } from "../../components/hooks/useStatementBranchScope";
import { exportTableToExcel } from "../../utils/exportToExcel";
import { getResponseList } from "../../utils/apiResponse";
import { usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import Select from "../../components/common/Select";
import { formatMoney } from "../../utils/currency";

type LedgerRow = {
  id?: string;
  date?: string;
  createdTime?: string;
  voucherNo?: string;
  voucherType?: string;
  ledgerName?: string;
  debit?: number;
  credit?: number;
  balance?: number;
  balanceType?: string;
  narration?: string;
  pdcCheque?: boolean;
  itemDetails?: LedgerItemDetail[];
  isSummary?: boolean;
};

type LedgerItemDetail = {
  productName?: string;
  productCode?: string;
  qty?: number;
  unit?: string;
  rate?: number;
  amount?: number;
  discount?: number;
  tax?: number;
  total?: number;
};

export const normalizeItemDetail = (item: any): LedgerItemDetail => ({
  productName: item.productName ?? item.product_name ?? item.itemName ?? item.name ?? "-",
  productCode: item.productCode ?? item.product_code ?? item.itemCode ?? item.code ?? "",
  qty: Number(item.qty ?? item.quantity ?? 0),
  unit: item.unit ?? item.uom ?? "",
  rate: Number(item.rate ?? item.price ?? item.unit_price ?? 0),
  amount: Number(item.amount ?? item.subtotal ?? 0),
  discount: Number(item.discount ?? item.discount_amt ?? item.discount_amount ?? 0),
  tax: Number(item.tax ?? item.tax_amt ?? item.tax_amount ?? 0),
  total: Number(item.total ?? item.net_total ?? item.grand_total ?? 0),
});

export const resolveItemDetails = (row?: LedgerRow | null): LedgerItemDetail[] => {
  if (!row) return [];
  const rawItems =
    row.itemDetails ??
    (row as any).item_details ??
    (row as any).items ??
    (row as any).details;
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  return rawItems.map(normalizeItemDetail);
};

type LedgerOption = {
  id?: number;
  ledger_name?: string;
  name?: string;
  ledger_code?: string;
  code?: string;
  account_group?: string;
  status?: string;
};

type BankOption = {
  id?: number;
  bank_id?: number;
  name?: string;
  account_number?: string;
};

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const today = () => formatLocalDate(new Date());

const firstDayOfMonth = () => {
  const now = new Date();
  return formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1));
};

const formatDateForInput = (value?: string) => {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : formatLocalDate(parsed);
};

// `currency` is the company's configured currency (usePrintCompanyProfile),
// never a hardcoded "INR"; empty until the profile has resolved.
const money = (value: unknown, currency: string) => {
  const amount = Number(value || 0);
  return `${currency} ${formatMoney(amount)}`.trim();
};

const balanceText = (row: LedgerRow | undefined, currency: string) => {
  const amount = Math.abs(Number(row?.balance ?? 0));
  if (!row && amount === 0) return "";
  const type = row?.balanceType || (Number(row?.balance ?? 0) >= 0 ? "Dr" : "Cr");
  return `${money(amount, currency)} ${type}`;
};

const reportColumns = [
  { key: "date", label: "Date" },
  { key: "voucherNo", label: "Voucher No" },
  { key: "voucherType", label: "Voucher Type" },
  { key: "ledgerName", label: "Ledger Name" },
  { key: "debit", label: "Debit" },
  { key: "credit", label: "Credit" },
  { key: "balance", label: "Balance" },
];

const actionClass =
  "flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]";
const labelClass = "mb-0.5 block text-xs font-medium text-slate-600";
const inputClass =
  "h-9 w-full rounded-md border border-[#B8C7DD] bg-white px-3 text-sm text-[#0d254b] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
const checkboxClass = "h-4 w-4 accent-[#0146AD]";
const thClass =
  "border-r border-[#2f66bd] px-3 py-2 text-left text-xs font-medium uppercase text-white last:border-r-0";
const tdClass = "border-r border-gray-300 px-3 py-2 text-[#0d254b] last:border-r-0";

const rowKeyFor = (row: LedgerRow, index: number) => row.id || `${row.voucherNo || "row"}-${index}`;

export default function LedgerReportPage() {
  const location = useLocation();
  const { openPrintForm } = usePrintModal();
  const { currencySymbol, currencyResolved } = usePrintCompanyProfile();
  const currency = currencyResolved ? currencySymbol : "";
  const routeState = location.state as
    | { ledgerName?: string; fromDate?: string; toDate?: string }
    | null;
  const query = new URLSearchParams(location.search);

  const initialLedger = query.get("ledger") || routeState?.ledgerName || "";
  const initialBankId = Number(query.get("bank_id")) || undefined;
  // Exact ledger from a drill-down link (e.g. an unlinked bank ledger in Bank
  // Book) -- picked by id so same-named ledgers cannot collide.
  const initialLedgerId = Number(query.get("ledger_id")) || undefined;
  const isBankBookView = query.get("source") === "bank-book";
  const initialFrom =
    formatDateForInput(query.get("from_date") || routeState?.fromDate) ||
    (isBankBookView ? "" : firstDayOfMonth());
  const initialTo =
    formatDateForInput(query.get("to_date") || routeState?.toDate) ||
    (isBankBookView ? "" : today());

  const [fromDate, setFromDate] = useState(initialFrom);
  const [toDate, setToDate] = useState(initialTo);
  const [ledgerName, setLedgerName] = useState(initialLedger);
  const [ledgerId, setLedgerId] = useState<number | undefined>(initialLedgerId);
  const [searchType, setSearchType] = useState("");
  const [sortBy, setSortBy] = useState("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [displayNarration, setDisplayNarration] = useState(true);
  // PDC audit Bug 3: this report used to exclude PDC-flagged vouchers by
  // default while Trial Balance/Bank Book/Cash Book/Day Book always
  // included them, so a ledger balance here could disagree with the Trial
  // Balance for the same period. Default flipped to true so this view
  // agrees with the rest of the books by default; the checkbox still lets
  // a user explicitly exclude PDC entries if they want that narrower view.
  const [includePdc, setIncludePdc] = useState(true);
  const [displayItemDetails, setDisplayItemDetails] = useState(false);
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [ledgers, setLedgers] = useState<LedgerOption[]>([]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  // Set only when the user picks a BANK suggestion (or arrives via a
  // bank_id URL param) — never derived from ledger_name. A Bank's
  // auto-linked Ledger (bankRepository.py::create_bank) is excluded from
  // getAllLedgers()'s picker by ledger_code ("BANK-%"), so name/ledger_id
  // matching here can otherwise collide with an unrelated, empty ledger
  // that happens to share the bank's display name — this resolves the
  // Bank the same way Bank Book Report does: bank.id -> Ledger.bank_id.
  const [selectedBankId, setSelectedBankId] = useState<number | undefined>(initialBankId);
  const [loading, setLoading] = useState(false);
  const [ledgerFocused, setLedgerFocused] = useState(false);
  const [expandedItemRows, setExpandedItemRows] = useState<Record<string, boolean>>({});

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.key]);

  useEffect(() => {
    // Kept plain (bank-linked ledgers excluded, same as every other
    // getAllLedgers() caller) — the banks/filteredBankNames block below
    // already surfaces each Bank as its own suggestion resolved by
    // bank_id, which is the collision-safe way to do it (see its comment).
    // Passing true here too would just duplicate every Bank in this list.
    getAllLedgers()
      .then((res) => setLedgers(getResponseList<LedgerOption>(res)))
      .catch(() => setLedgers([]));
    getBanks()
      .then((res) => setBanks(getResponseList<BankOption>(res)))
      .catch(() => setBanks([]));
  }, []);

  useEffect(() => {
    if (initialLedger) {
      void loadReport(initialLedger, initialFrom, initialTo);
    }
  }, []);

  const activeRows = useMemo(() => rows.filter((row) => !row.isSummary), [rows]);

  const openingRow = rows.find((row) => row.id === "opening-balance");
  const closingRow = rows.find((row) => row.id === "closing-balance");
  const hasReport = rows.length > 0;
  const debitTotal = activeRows.reduce((sum, row) => sum + Number(row.debit || 0), 0);
  const creditTotal = activeRows.reduce((sum, row) => sum + Number(row.credit || 0), 0);

  const sortedRows = useMemo(() => {
    const copy = [...activeRows];
    if (sortBy === "voucher") {
      copy.sort((a, b) => String(a.voucherNo || "").localeCompare(String(b.voucherNo || "")));
    } else if (sortBy === "type") {
      copy.sort((a, b) => String(a.voucherType || "").localeCompare(String(b.voucherType || "")));
    } else {
      copy.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    }
    return sortOrder === "desc" ? copy.reverse() : copy;
  }, [activeRows, sortBy, sortOrder]);

  useEffect(() => {
    if (!displayItemDetails) setExpandedItemRows({});
  }, [displayItemDetails]);

  const ledgerSearch = ledgerName.trim().toLowerCase();
  const filteredLedgerNames = ledgerSearch
    ? ledgers.filter((ledger) => {
        const name = ledger.ledger_name || ledger.name || "";
        const code = ledger.ledger_code || ledger.code || "";
        const group = ledger.account_group || "";
        if (searchType === "name") return name.toLowerCase().includes(ledgerSearch);
        if (searchType === "code") return code.toLowerCase().includes(ledgerSearch);
        if (searchType === "group") return group.toLowerCase().includes(ledgerSearch);
        return [name, code, group].some((value) => value.toLowerCase().includes(ledgerSearch));
      })
    : [];
  // Banks' own auto-linked ledgers are deliberately excluded from
  // getAllLedgers() (ledger_code "BANK-%") so they don't clutter the
  // manual ledger picker elsewhere. Surfacing Banks here as their own
  // suggestions — resolved via bank_id, not name — is what lets this page
  // reach the real posted entries instead of only whatever plain Ledger
  // row happens to share a Bank's display name.
  const filteredBankNames =
    ledgerSearch && (!searchType || searchType === "name")
      ? banks.filter((bank) => (bank.name || "").toLowerCase().includes(ledgerSearch))
      : [];

  const branchScope = useStatementBranchScope();
  // The admin picked another branch: show the open ledger again for that branch's books.
  const scopeShown = useRef(branchScope);
  useEffect(() => {
    if (scopeShown.current === branchScope) return;
    scopeShown.current = branchScope;
    if (rows.length > 0 && ledgerName.trim()) void loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchScope]);

  async function loadReport(
    selectedLedger = ledgerName,
    selectedFrom = fromDate,
    selectedTo = toDate,
    selectedIncludePdc = includePdc,
  ) {
    if (!selectedLedger.trim()) {
      toast.error("Please select a ledger");
      return;
    }
    if (selectedFrom && selectedTo && selectedFrom > selectedTo) {
      toast.error("From date cannot be after To date");
      return;
    }
    setLoading(true);
    try {
      const data = await getLedgerReport({
        from_date: selectedFrom || undefined,
        to_date: selectedTo || undefined,
        ledger_name: selectedLedger.trim(),
        ledger_id: selectedLedger === ledgerName ? ledgerId : undefined,
        // Prefer the explicit Bank selection (bank.id -> Ledger.bank_id on
        // the backend) over name/id matching — falls back to a bank_id
        // carried in the URL only for the very first auto-triggered load.
        bank_id:
          selectedLedger === ledgerName
            ? selectedBankId
            : selectedLedger === initialLedger
              ? initialBankId
              : undefined,
        include_pdc: selectedIncludePdc,
      }, branchScope);
      const rawRows = Array.isArray(data) ? data : [];
      setRows(
        rawRows.map((r: any) => ({
          ...r,
          itemDetails: resolveItemDetails(r),
        })),
      );
      if (!displayItemDetails) setExpandedItemRows({});
    } catch {
      setRows([]);
      toast.error("Failed to load ledger report");
    } finally {
      setLoading(false);
    }
  }

  const handleClear = () => {
    setFromDate(firstDayOfMonth());
    const current = today();
    setToDate(current);
    setLedgerName("");
    setLedgerId(undefined);
    setSelectedBankId(undefined);
    setSearchType("");
    setSortBy("all");
    setSortOrder("asc");
    setRows([]);
    setExpandedItemRows({});
  };

  const toggleItemRow = (rowKey: string) => {
    setExpandedItemRows((current) => ({
      ...current,
      [rowKey]: !current[rowKey],
    }));
  };

  const exportRows = [
    ...(openingRow ? [{ ...openingRow, ledgerName: "Opening Balance" }] : []),
    ...sortedRows,
    {
      ledgerName: "Total",
      debit: debitTotal,
      credit: creditTotal,
    },
    ...(closingRow ? [{ ...closingRow, ledgerName: "Closing Balance" }] : []),
  ];

  const handleExport = () => {
    exportTableToExcel(
      reportColumns.map((column) => ({ key: column.key, label: column.label })),
      exportRows,
      `Ledger_Report_${ledgerName || "All"}`,
    );
  };

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Ledger Report",
      subtitle: ledgerName ? `Ledger entries for ${ledgerName}` : "Ledger entries",
      columns: reportColumns.map((column) => ({
        key: column.key,
        label: column.label,
        align: ["debit", "credit", "balance"].includes(column.key) ? "right" : "left",
        format:
          column.key === "date"
            ? "date"
            : ["debit", "credit", "balance"].includes(column.key)
              ? "currency"
              : "text",
      })),
      rows: exportRows,
      totals: { debit: debitTotal, credit: creditTotal },
    });
  };

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-96px)] flex-col space-y-3">
        <Breadcrumb type="ledger_report" />
        <MineWhiteBody>
          <div className="flex min-h-[calc(100vh-112px)] flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-bold tracking-tight text-[#0a1c3d]">
                  Ledger Report
                </h1>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={handlePrint} className={actionClass}>
                  <Printer size={16} /> Print
                </button>
                <button type="button" onClick={handleExport} className={actionClass}>
                  <Download size={16} /> Export
                </button>
                <button
                  type="button"
                  onClick={() => toast.success("Ledger report ready to send")}
                  className={actionClass}
                >
                  Send <Send size={16} />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
                <div className="w-full sm:w-[150px]">
                  <label className={labelClass}>From</label>
                  <input
                    type="date"
                    className={inputClass}
                    value={fromDate}
                    onChange={(event) => setFromDate(event.target.value)}
                  />
                </div>
                <div className="w-full sm:w-[150px]">
                  <label className={labelClass}>To</label>
                  <input
                    type="date"
                    className={inputClass}
                    value={toDate}
                    onChange={(event) => setToDate(event.target.value)}
                  />
                </div>
                <div className="relative w-full sm:min-w-[240px] sm:flex-1">
                  <label className={labelClass}>Ledger <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <input
                      className={`${inputClass} pr-10`}
                      placeholder="Select or type ledger"
                      value={ledgerName}
                      onFocus={() => setLedgerFocused(true)}
                      onBlur={() => window.setTimeout(() => setLedgerFocused(false), 150)}
                      onChange={(event) => {
                        setLedgerName(event.target.value);
                        setLedgerId(undefined);
                        setSelectedBankId(undefined);
                        setLedgerFocused(true);
                      }}
                    />
                    {ledgerName && (
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-2xl font-semibold leading-none text-slate-500 hover:text-slate-700"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          setLedgerName("");
                          setLedgerId(undefined);
                          setSelectedBankId(undefined);
                          setRows([]);
                          setLedgerFocused(true);
                        }}
                        aria-label="Clear ledger"
                      >
                        x
                      </button>
                    )}
                  </div>
                  {ledgerFocused && (
                    <div className="absolute left-0 right-0 top-[64px] z-20 max-h-[370px] overflow-auto rounded-md border border-[#B8C7DD] bg-white text-sm text-[#0d254b] shadow-lg">
                      {filteredLedgerNames.length === 0 && filteredBankNames.length === 0 ? (
                        <div className="px-4 py-4 text-center text-slate-400">
                          Select or type...
                        </div>
                      ) : (
                        <>
                          {filteredBankNames.map((bank, index) => {
                            const bId = bank.id ?? bank.bank_id;
                            return (
                              <button
                                key={`bank-${bId}-${index}`}
                                type="button"
                                className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-4 px-4 py-3 text-left hover:bg-[#d8e6ff] focus:bg-[#d8e6ff]"
                                onMouseDown={() => {
                                  setLedgerName(bank.name || "");
                                  setLedgerId(undefined);
                                  setSelectedBankId(bId);
                                  setLedgerFocused(false);
                                }}
                              >
                                <span className="min-w-0">
                                  <span className="block truncate font-semibold text-slate-700">
                                    {bank.name}
                                  </span>
                                  {bank.account_number && (
                                    <span className="mt-2 block truncate text-sm text-black">
                                      A/C : {bank.account_number}
                                    </span>
                                  )}
                                </span>
                                <span className="self-center whitespace-nowrap text-xs font-medium italic text-sky-500">
                                  BANK
                                </span>
                              </button>
                            );
                          })}
                          {filteredLedgerNames.map((ledger, index) => {
                            const name = ledger.ledger_name || ledger.name || "";
                            const code = ledger.ledger_code || ledger.code || "";
                            const group = ledger.account_group || "";
                            return (
                            <button
                              key={`${name}-${code}-${index}`}
                              type="button"
                              className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-4 px-4 py-3 text-left hover:bg-[#d8e6ff] focus:bg-[#d8e6ff]"
                              onMouseDown={() => {
                                setLedgerName(name);
                                setLedgerId(ledger.id);
                                setSelectedBankId(undefined);
                                setLedgerFocused(false);
                              }}
                            >
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-slate-700">
                                  {name}
                                </span>
                                {code && (
                                  <span className="mt-2 block truncate text-sm text-black">
                                    CODE : {code}
                                  </span>
                                )}
                              </span>
                              {group && (
                                <span className="self-center whitespace-nowrap text-xs font-medium italic text-sky-500">
                                  {group.toUpperCase()}
                                </span>
                              )}
                            </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="w-full sm:w-auto self-end">
                  <AdminBranchSelector />
                </div>

                <div className="w-full sm:w-[150px]">
                  <label className={labelClass}>Search Type</label>
                  <Select
                    className={inputClass}
                    value={searchType}
                    onChange={(event) => setSearchType(event.target.value)}
                  >
                    <option value="">Choose</option>
                    <option value="name">Ledger Name</option>
                    <option value="code">Ledger Code</option>
                    <option value="group">Account Group</option>
                  </Select>
                </div>
                <div className="w-full sm:w-[140px]">
                  <label className={labelClass}>Sort By</label>
                  <Select
                    className={inputClass}
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                  >
                    <option value="all">All</option>
                    <option value="voucher">Voucher No</option>
                    <option value="type">Voucher Type</option>
                  </Select>
                </div>
                <div className="w-full sm:w-[150px]">
                  <label className={labelClass}>Sort Order</label>
                  <Select
                    className={inputClass}
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value as "asc" | "desc")}
                  >
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#0d254b]">
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={displayNarration}
                      onChange={(event) => setDisplayNarration(event.target.checked)}
                    />
                    Display Narration
                  </label>
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={includePdc}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setIncludePdc(checked);
                        if (rows.length > 0 && ledgerName.trim()) {
                          void loadReport(ledgerName, fromDate, toDate, checked);
                        }
                      }}
                    />
                    <span>Include PDC Cheque entries</span>
                  </label>
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={displayItemDetails}
                      onChange={(event) => setDisplayItemDetails(event.target.checked)}
                    />
                    Display Item Details
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void loadReport()}
                    className="inline-flex h-9 w-24 items-center justify-center gap-2 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98] disabled:cursor-wait disabled:opacity-90"
                  >
                    <Filter size={16} /> {loading ? "Loading" : "Show"}
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="h-9 rounded-md border border-[#0146AD] px-4 text-sm font-semibold text-[#0146AD] transition-colors hover:bg-[#eef5ff]"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>

            <div className="m-4 min-h-0 flex-1 overflow-hidden rounded-lg border border-gray-300 bg-white">
              <div className="h-full overflow-auto">
                <table className="rt-cards w-full min-w-[720px] border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#0146AD]">
                    <tr>
                      <th className={thClass}>Date</th>
                      <th className={thClass}>Voucher No</th>
                      <th className={thClass}>Voucher Type</th>
                      <th className={thClass}>Ledger Name</th>
                      <th className={`${thClass} text-right`}>Debit</th>
                      <th className={`${thClass} text-right`}>Credit</th>
                      <th className={`${thClass} text-right`}>Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasReport ? (
                      <>
                        <SummaryRow
                          label="Opening Balance"
                          debit={openingRow?.debit}
                          credit={openingRow?.credit}
                          balance={balanceText(openingRow, currency)}
                          currency={currency}
                        />
                        {sortedRows.length === 0 && (
                          <tr className="border-b border-gray-300">
                            <td colSpan={7} className="py-8 text-center text-sm text-slate-400">
                              No transactions found in this date range.
                            </td>
                          </tr>
                        )}
                        {sortedRows.map((row, index) => {
                          const rowKey = rowKeyFor(row, index);
                          return (
                          <LedgerStatementRow
                            key={rowKey}
                            row={row}
                            rowKey={rowKey}
                            displayNarration={displayNarration}
                            displayItemDetails={displayItemDetails}
                            itemDetailsOpen={Boolean(expandedItemRows[rowKey])}
                            onToggleItemDetails={toggleItemRow}
                            currency={currency}
                          />
                          );
                        })}
                        <SummaryRow label="Total" debit={debitTotal} credit={creditTotal} emphasis currency={currency} />
                        <SummaryRow
                          label="Closing Balance"
                          debit={closingRow?.debit}
                          credit={closingRow?.credit}
                          balance={balanceText(closingRow, currency)}
                          currency={currency}
                        />
                      </>
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-16 text-center text-sm text-slate-400">
                          Select a ledger and click Show.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}

function LedgerStatementRow({
  row,
  rowKey,
  displayNarration,
  displayItemDetails,
  itemDetailsOpen,
  onToggleItemDetails,
  currency,
}: {
  row: LedgerRow;
  rowKey: string;
  displayNarration: boolean;
  displayItemDetails: boolean;
  itemDetailsOpen: boolean;
  onToggleItemDetails: (rowKey: string) => void;
  currency: string;
}) {
  const itemDetails = resolveItemDetails(row);
  const canShowItemDetails = displayItemDetails && itemDetails.length > 0;

  return (
    <>
      <tr className="border-b border-gray-300 hover:bg-gray-50">
        <td className={tdClass}>
          <div className="flex items-center gap-2">
            {canShowItemDetails ? (
              <button
                type="button"
                onClick={() => onToggleItemDetails(rowKey)}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-gray-300 bg-white text-slate-600 hover:bg-blue-50 hover:text-[#0146AD]"
                title={itemDetailsOpen ? "Hide item details" : "Show item details"}
                aria-label={itemDetailsOpen ? "Hide item details" : "Show item details"}
                aria-expanded={itemDetailsOpen}
              >
                {itemDetailsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            ) : (
              <span className="h-6 w-6" />
            )}
            <span>{row.date || "-"}</span>
          </div>
        </td>
        <td className={tdClass}>{row.voucherNo || "-"}</td>
        <td className={tdClass}>{row.voucherType || "-"}</td>
        <td className={tdClass}>
          {row.ledgerName || "-"}
          {displayNarration && row.narration && (
            <div className="mt-1 text-xs text-slate-400">{row.narration}</div>
          )}
        </td>
        <td className={`${tdClass} text-right`}>{Number(row.debit || 0) ? money(row.debit, currency) : "-"}</td>
        <td className={`${tdClass} text-right`}>{Number(row.credit || 0) ? money(row.credit, currency) : "-"}</td>
        <td className={`${tdClass} text-right`}>{balanceText(row, currency)}</td>
      </tr>
      {canShowItemDetails && itemDetailsOpen && (
        <tr className="border-b border-gray-300 bg-[#f8fafc]">
          <td colSpan={7} className="px-10 py-3">
            <div className="overflow-x-auto rounded-md border border-[#d8e0ec] bg-white">
              <div className="border-b border-[#d8e0ec] bg-[#eef3fa] px-3 py-2 text-xs font-semibold text-[#0d254b]">
                Item Details
              </div>
              <table className="rt-cards w-full min-w-[640px] text-xs">
                <thead className="bg-[#f6f8fb] text-slate-600">
                  <tr>
                    <th className="border-r border-[#e2e8f0] px-3 py-2 text-left font-semibold last:border-r-0">Item</th>
                    <th className="border-r border-[#e2e8f0] px-3 py-2 text-left font-semibold last:border-r-0">Code</th>
                    <th className="border-r border-[#e2e8f0] px-3 py-2 text-right font-semibold last:border-r-0">Qty</th>
                    <th className="border-r border-[#e2e8f0] px-3 py-2 text-left font-semibold last:border-r-0">Unit</th>
                    <th className="border-r border-[#e2e8f0] px-3 py-2 text-right font-semibold last:border-r-0">Rate</th>
                    <th className="border-r border-[#e2e8f0] px-3 py-2 text-right font-semibold last:border-r-0">Amount</th>
                    <th className="border-r border-[#e2e8f0] px-3 py-2 text-right font-semibold last:border-r-0">Tax</th>
                    <th className="px-3 py-2 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {itemDetails.map((item, itemIndex) => (
                    <tr key={`${item.productName || "item"}-${itemIndex}`} className="border-t border-gray-200">
                      <td className="border-r border-[#edf2f7] px-3 py-2 text-[#0d254b] last:border-r-0">{item.productName || "-"}</td>
                      <td className="border-r border-[#edf2f7] px-3 py-2 text-slate-500 last:border-r-0">{item.productCode || "-"}</td>
                      <td className="border-r border-[#edf2f7] px-3 py-2 text-right text-slate-700 last:border-r-0">{Number(item.qty || 0).toFixed(2)}</td>
                      <td className="border-r border-[#edf2f7] px-3 py-2 text-slate-700 last:border-r-0">{item.unit || "-"}</td>
                      <td className="border-r border-[#edf2f7] px-3 py-2 text-right text-slate-700 last:border-r-0">{money(item.rate, currency)}</td>
                      <td className="border-r border-[#edf2f7] px-3 py-2 text-right text-slate-700 last:border-r-0">{money(item.amount, currency)}</td>
                      <td className="border-r border-[#edf2f7] px-3 py-2 text-right text-slate-700 last:border-r-0">{money(item.tax, currency)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-[#0d254b]">{money(item.total, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function SummaryRow({
  label,
  debit,
  credit,
  balance,
  emphasis = false,
  currency,
}: {
  label: string;
  debit?: number;
  credit?: number;
  balance?: string;
  emphasis?: boolean;
  currency: string;
}) {
  const rowClass = emphasis
    ? "border-b border-gray-300 bg-gray-300 font-semibold"
    : "border-b border-gray-300 bg-white font-semibold";

  return (
    <tr className={rowClass}>
      <td className="px-3 py-2" colSpan={3} />
      <td className="px-3 py-2 text-xs font-semibold uppercase text-[#0d254b]">
        {label}
      </td>
      <td className="px-3 py-2 text-right text-xs font-semibold text-[#0d254b]">
        {Number(debit || 0) ? money(debit, currency) : label === "Total" ? money(0, currency) : ""}
      </td>
      <td className="px-3 py-2 text-right text-xs font-semibold text-[#0d254b]">
        {Number(credit || 0) ? money(credit, currency) : label === "Total" ? money(0, currency) : ""}
      </td>
      <td className="px-3 py-2 text-right text-xs font-semibold text-[#0d254b]">
        {balance || ""}
      </td>
    </tr>
  );
}
