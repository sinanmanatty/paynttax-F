import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, Filter, Printer } from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { usePrintModal } from "../../context/PrintModalContext";
import { exportTableToExcel } from "../../utils/exportToExcel";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import {
  getBankLedgers,
  getBankReconciliation,
  setLineReconciliation,
  type BankLedgerOption,
  type BankReconciliationData,
  type BankReconciliationRow,
} from "../../services/accounting/voucherService";
import Select from "../../components/common/Select";
import { formatMoney } from "../../utils/currency";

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

const money = (value: unknown) => formatMoney(Number(value || 0));

const PAGE_SIZE = 10;

type SortKey = "date" | "voucher_no" | "debit" | "credit";
const voucherCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

const actionClass =
  "flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]";
const labelClass = "mb-1 block text-xs font-medium text-slate-600";
const inputClass =
  "h-9 w-full rounded-md border border-[#B8C7DD] bg-white px-3 text-sm text-[#0d254b] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
const checkboxClass = "h-4 w-4 accent-[#0146AD]";
const thClass =
  "border-r border-[#2f66bd] px-3 py-2 text-left text-xs font-medium uppercase text-white last:border-r-0";
const sortableThClass =
  "border-r border-[#2f66bd] p-0 text-left text-xs font-medium uppercase text-white last:border-r-0";
const tdClass = "border-r border-gray-300 px-3 py-2 text-[#0d254b] last:border-r-0";

export default function BankReconciliationPage() {
  const { openPrintForm } = usePrintModal();

  const [ledgers, setLedgers] = useState<BankLedgerOption[]>([]);
  const [ledgerId, setLedgerId] = useState<number | undefined>(undefined);
  const [fromDate, setFromDate] = useState(firstDayOfMonth());
  const [toDate, setToDate] = useState(today());
  const [searchText, setSearchText] = useState("");
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [displayNarration, setDisplayNarration] = useState(false);
  const [includeReconciled, setIncludeReconciled] = useState(false);
  const [data, setData] = useState<BankReconciliationData | null>(null);
  const loadedRowsRef = useRef<BankReconciliationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  // Row ids with a reconcile/cleared-date mutation currently in flight —
  // disables that row's checkbox/date input and is the source of truth for
  // "don't show Reconciled until the backend actually confirms it" below.
  const [pendingRowIds, setPendingRowIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    getBankLedgers()
      .then((res) => setLedgers(getResponseList<BankLedgerOption>(res)))
      .catch(() => setLedgers([]));
  }, []);

  async function loadReport() {
    if (!ledgerId) {
      toast.error("Please choose a bank ledger");
      return;
    }
    if (fromDate && toDate && fromDate > toDate) {
      toast.error("From date cannot be after To date");
      return;
    }
    setLoading(true);
    try {
      const res = await getBankReconciliation({
        ledger_id: ledgerId,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      });
      const result = getResponseObject<BankReconciliationData | null>(res, null);
      loadedRowsRef.current = result?.rows ?? [];
      setData(result);
      setPage(1);
    } catch {
      setData(null);
      toast.error("Failed to load bank reconciliation");
    } finally {
      setLoading(false);
    }
  }

  const handleClear = () => {
    setLedgerId(undefined);
    setFromDate(firstDayOfMonth());
    setToDate(today());
    setSearchText("");
    setSortKey(null);
    setSortOrder("asc");
    setSortAnnouncement("");
    setDisplayNarration(false);
    setIncludeReconciled(false);
    setData(null);
    setPage(1);
  };

  const handleSort = (key: SortKey, label: string) => {
    const nextOrder: "asc" | "desc" =
      sortKey === key && sortOrder === "asc" ? "desc" : "asc";
    setSortKey(key);
    setSortOrder(nextOrder);
    setPage(1);
    setSortAnnouncement(
      `Sorted by ${label}, ${nextOrder === "asc" ? "ascending" : "descending"}`,
    );
  };

  const allRows = data?.rows ?? [];

  const visibleRows = useMemo(() => {
    let rows = includeReconciled
      ? allRows
      : allRows.filter((row) => !row.is_reconciled && !row.is_cancelled_pair);

    const search = searchText.trim().toLowerCase();
    if (search) {
      rows = rows.filter((row) =>
        [row.voucher_no, row.voucher_type, row.ledger_name, row.narration, row.cheque_number]
          .some((value) => String(value || "").toLowerCase().includes(search)),
      );
    }

    if (!sortKey) return rows;
    const factor = sortOrder === "asc" ? 1 : -1;
    const sorted = [...rows].sort((a, b) => {
      if (sortKey === "voucher_no") {
        return factor * voucherCollator.compare(a.voucher_no || "", b.voucher_no || "");
      }
      if (sortKey === "debit") {
        return factor * (Number(a.debit || 0) - Number(b.debit || 0));
      }
      if (sortKey === "credit") {
        return factor * (Number(a.credit || 0) - Number(b.credit || 0));
      }
      return factor * String(a.date || "").localeCompare(String(b.date || ""));
    });
    return sorted;
  }, [allRows, includeReconciled, searchText, sortKey, sortOrder]);

  // Standard BRS: "not reflected in bank" counts EVERY line up to the as-of
  // date (backend total, incl. old uncleared cheques before from_date) that
  // the bank had not cleared by that day. Ticks made on this screen adjust
  // that backend total by the change versus the rows as loaded.
  const notReflected = useMemo(() => {
    const asOf = data?.as_of_date || "";
    const pending = (rows: BankReconciliationRow[]) => {
      const out = { debit: 0, credit: 0 };
      rows.forEach((row) => {
        if (row.is_cancelled_pair) return;
        const cleared = row.cleared_date ? row.cleared_date.slice(0, 10) : "";
        const reflected = row.is_reconciled && !!cleared && (!asOf || cleared <= asOf);
        if (reflected) return;
        out.debit += Number(row.debit || 0);
        out.credit += Number(row.credit || 0);
      });
      return out;
    };
    const current = pending(allRows);
    const base = data?.not_reflected_in_bank;
    if (!base) return current;
    const loaded = pending(loadedRowsRef.current);
    return {
      debit: Number(base.debit || 0) + current.debit - loaded.debit,
      credit: Number(base.credit || 0) + current.credit - loaded.credit,
    };
  }, [allRows, data]);

  const balanceAsPerBank = useMemo(() => {
    const base = data?.balance_as_per_bank;
    const baseNr = data?.not_reflected_in_bank;
    if (!base || !baseNr) return null;
    const signedBank = base.side === "Cr" ? -Number(base.amount || 0) : Number(base.amount || 0);
    const bookAsOf = signedBank + Number(baseNr.debit || 0) - Number(baseNr.credit || 0);
    const bank = bookAsOf - notReflected.debit + notReflected.credit;
    return { amount: Math.abs(bank), side: bank >= 0 ? "Dr" : "Cr" };
  }, [data, notReflected]);

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const pagedRows = visibleRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const updateRow = (rowId: number, patch: Partial<BankReconciliationRow>) => {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        rows: current.rows.map((row) => (row.id === rowId ? { ...row, ...patch } : row)),
      };
    });
  };

  const withRowPending = async (rowId: number, work: () => Promise<void>) => {
    setPendingRowIds((prev) => new Set(prev).add(rowId));
    try {
      await work();
    } finally {
      setPendingRowIds((prev) => {
        const next = new Set(prev);
        next.delete(rowId);
        return next;
      });
    }
  };

  // Backend now returns a real reason for a rejected reconciliation (e.g.
  // "This line belongs to a reversed voucher and can no longer be
  // reconciled.") — surface it instead of a generic failure message.
  const errorMessage = (err: unknown, fallback: string) =>
    (err as any)?.response?.data?.detail || fallback;

  const handleToggleReconciled = (row: BankReconciliationRow, checked: boolean) => {
    const clearedDate = checked ? (row.cleared_date || today()) : null;
    void withRowPending(row.id, async () => {
      try {
        const res = await setLineReconciliation(row.id, { cleared_date: clearedDate, is_reconciled: checked });
        const saved = getResponseObject<Partial<BankReconciliationRow> | null>(res, null);
        // Only reflect the change once the backend has actually confirmed
        // it — never optimistically before this point. Prefer the
        // backend's own returned state over the locally-computed value,
        // since it's the authority (e.g. it also sets reconciled_by/at).
        updateRow(row.id, {
          is_reconciled: saved?.is_reconciled ?? checked,
          cleared_date: saved?.cleared_date ?? clearedDate,
          reconciled_by: saved?.reconciled_by ?? null,
          reconciled_at: saved?.reconciled_at ?? null,
        });
      } catch (err) {
        // Nothing was optimistically changed, so there's nothing to roll
        // back — the row simply stays exactly as it was.
        toast.error(errorMessage(err, "Failed to update reconciliation"));
      }
    });
  };

  const handleClearedDateChange = (row: BankReconciliationRow, value: string) => {
    const clearedDate = value || null;
    // An unreconciled line carries no saved clearing date: keep the picked date locally and send it
    // with the reconcile tick. Only a reconciled line is saved here (the server rejects a changed date).
    if (!row.is_reconciled) {
      updateRow(row.id, { cleared_date: clearedDate });
      return;
    }
    void withRowPending(row.id, async () => {
      try {
        const res = await setLineReconciliation(row.id, { cleared_date: clearedDate, is_reconciled: row.is_reconciled });
        const saved = getResponseObject<Partial<BankReconciliationRow> | null>(res, null);
        updateRow(row.id, {
          cleared_date: saved?.cleared_date ?? clearedDate,
          is_reconciled: saved?.is_reconciled ?? row.is_reconciled,
        });
      } catch (err) {
        toast.error(errorMessage(err, "Failed to update cleared date"));
      }
    });
  };

  const exportRows = [
    ...(data ? [{ voucher_no: "", voucher_type: "", ledger_name: "Opening Balance", debit: "", credit: "", cleared_date: "", is_reconciled: "" }] : []),
    ...visibleRows.map((row) => ({
      date: row.date,
      voucher_no: row.voucher_no,
      voucher_type: row.voucher_type,
      ledger_name: row.ledger_name,
      debit: row.debit,
      credit: row.credit,
      cleared_date: row.cleared_date || "",
      is_reconciled: row.is_reconciled ? "Yes" : "No",
    })),
  ];

  const handleExport = () => {
    exportTableToExcel(
      [
        { key: "date", label: "Date" },
        { key: "voucher_no", label: "Voucher No" },
        { key: "voucher_type", label: "Voucher Type" },
        { key: "cheque_number", label: "Cheque No" },
        { key: "cheque_date", label: "Cheque Date" },
        { key: "ledger_name", label: "Ledger Name" },
        { key: "debit", label: "Debit" },
        { key: "credit", label: "Credit" },
        { key: "cleared_date", label: "Cleared On" },
        { key: "is_reconciled", label: "Reconciled" },
      ],
      exportRows,
      `Bank_Reconciliation_${data?.ledger_name || "Report"}`,
    );
  };

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Bank Reconciliation",
      subtitle: data?.ledger_name ? `Bank reconciliation for ${data.ledger_name}` : "Bank reconciliation",
      columns: [
        { key: "date", label: "Date", align: "left", format: "date" },
        { key: "voucher_no", label: "Voucher No", align: "left", format: "text" },
        { key: "voucher_type", label: "Voucher Type", align: "left", format: "text" },
        { key: "cheque_number", label: "Cheque No", align: "left", format: "text" },
        { key: "cheque_date", label: "Cheque Date", align: "left", format: "date" },
        { key: "ledger_name", label: "Ledger Name", align: "left", format: "text" },
        { key: "debit", label: "Debit", align: "right", format: "currency" },
        { key: "credit", label: "Credit", align: "right", format: "currency" },
      ],
      rows: visibleRows,
      totals: { debit: notReflected.debit, credit: notReflected.credit },
    });
  };

  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-96px)] flex-col space-y-2">
        <Breadcrumb type="bank_reconciliation" />
        <ModuleTabs type="accounting" />
        <MineWhiteBody>
          <div className="flex min-h-[calc(100vh-112px)] flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-semibold text-[#102c57]">Bank Reconciliation</h1>
                <p className="text-xs text-slate-500">
                  Keep track of all Bank Transactions and Reconcile each voucher
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={handlePrint} className={actionClass}>
                  <Printer size={16} /> Print
                </button>
                <button type="button" onClick={handleExport} className={actionClass}>
                  <Download size={16} /> Export
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-[190px] flex-[2_1_210px]">
                <label htmlFor="recon-ledger" className={labelClass}>Ledger <span className="text-red-500">*</span></label>
                <Select
                  id="recon-ledger"
                  className={inputClass}
                  value={ledgerId ?? ""}
                  onChange={(event) => setLedgerId(event.target.value ? Number(event.target.value) : undefined)}
                >
                  <option value="">Choose</option>
                  {ledgers.map((ledger) => (
                    <option key={ledger.id} value={ledger.id}>
                      {ledger.ledger_name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="w-[140px] shrink-0">
                <label htmlFor="recon-from" className={labelClass}>From</label>
                <input
                  id="recon-from"
                  type="date"
                  className={inputClass}
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                />
              </div>
              <div className="w-[140px] shrink-0">
                <label htmlFor="recon-to" className={labelClass}>To</label>
                <input
                  id="recon-to"
                  type="date"
                  className={inputClass}
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                />
              </div>
              <div className="min-w-[180px] flex-[1.5_1_180px]">
                <label htmlFor="recon-search" className={labelClass}>Search</label>
                <input
                  id="recon-search"
                  type="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className={inputClass}
                  placeholder="Voucher, ledger, cheque..."
                  value={searchText}
                  onChange={(event) => {
                    setSearchText(event.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 pb-2 text-xs font-medium text-[#0d254b] sm:text-sm">
                <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap">
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={displayNarration}
                    onChange={(event) => setDisplayNarration(event.target.checked)}
                  />
                  Display Narration
                </label>
                <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap">
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={includeReconciled}
                    onChange={(event) => {
                      setIncludeReconciled(event.target.checked);
                      setPage(1);
                    }}
                  />
                  Include Reconciled
                </label>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void loadReport()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98] disabled:cursor-wait disabled:opacity-90"
                >
                  <Filter size={15} /> {loading ? "Loading" : "Show"}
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

            {data && (
              <div className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-slate-200 bg-[#f6f9ff] px-5 py-3 text-sm font-semibold text-[#0d254b]">
                <span>
                  Bank Balance In Our Books: {money(data.bank_balance_in_books.amount)} {data.bank_balance_in_books.side}
                </span>
                <span>
                  Amount Not Reflected In Bank: Debit: {money(notReflected.debit)} Credit: {money(notReflected.credit)}
                </span>
                {balanceAsPerBank && (
                  <span>
                    Balance As Per Bank{data.as_of_date ? ` (${data.as_of_date})` : ""}: {money(balanceAsPerBank.amount)} {balanceAsPerBank.side}
                  </span>
                )}
              </div>
            )}

            <div className="m-4 min-h-0 flex-1 overflow-hidden rounded-lg border border-gray-300 bg-white">
              <div role="status" aria-live="polite" className="sr-only">
                {sortAnnouncement}
              </div>
              <div className="h-full overflow-auto">
                <table className="rt-cards w-full min-w-[760px] border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-[#0146AD]">
                    <tr>
                      <th
                        scope="col"
                        aria-sort={sortKey === "date" ? (sortOrder === "asc" ? "ascending" : "descending") : undefined}
                        className={sortableThClass}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort("date", "Date")}
                          className="flex min-h-9 w-full items-center gap-1 whitespace-nowrap px-3 py-2 text-left font-medium uppercase hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
                        >
                          Date
                          {sortKey === "date" &&
                            (sortOrder === "asc" ? (
                              <ArrowUp size={12} className="shrink-0" aria-hidden="true" />
                            ) : (
                              <ArrowDown size={12} className="shrink-0" aria-hidden="true" />
                            ))}
                        </button>
                      </th>
                      <th
                        scope="col"
                        aria-sort={sortKey === "voucher_no" ? (sortOrder === "asc" ? "ascending" : "descending") : undefined}
                        className={sortableThClass}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort("voucher_no", "Voucher No")}
                          className="flex min-h-9 w-full items-center gap-1 whitespace-nowrap px-3 py-2 text-left font-medium uppercase hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
                        >
                          Voucher No
                          {sortKey === "voucher_no" &&
                            (sortOrder === "asc" ? (
                              <ArrowUp size={12} className="shrink-0" aria-hidden="true" />
                            ) : (
                              <ArrowDown size={12} className="shrink-0" aria-hidden="true" />
                            ))}
                        </button>
                      </th>
                      <th scope="col" className={thClass}>Voucher Type</th>
                      <th scope="col" className={thClass}>Cheque No</th>
                      <th scope="col" className={thClass}>Cheque Date</th>
                      <th scope="col" className={thClass}>Ledger Name</th>
                      <th
                        scope="col"
                        aria-sort={sortKey === "debit" ? (sortOrder === "asc" ? "ascending" : "descending") : undefined}
                        className={sortableThClass}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort("debit", "Debit")}
                          className="flex min-h-9 w-full items-center justify-end gap-1 whitespace-nowrap px-3 py-2 text-right font-medium uppercase hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
                        >
                          Debit
                          {sortKey === "debit" &&
                            (sortOrder === "asc" ? (
                              <ArrowUp size={12} className="shrink-0" aria-hidden="true" />
                            ) : (
                              <ArrowDown size={12} className="shrink-0" aria-hidden="true" />
                            ))}
                        </button>
                      </th>
                      <th
                        scope="col"
                        aria-sort={sortKey === "credit" ? (sortOrder === "asc" ? "ascending" : "descending") : undefined}
                        className={sortableThClass}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort("credit", "Credit")}
                          className="flex min-h-9 w-full items-center justify-end gap-1 whitespace-nowrap px-3 py-2 text-right font-medium uppercase hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
                        >
                          Credit
                          {sortKey === "credit" &&
                            (sortOrder === "asc" ? (
                              <ArrowUp size={12} className="shrink-0" aria-hidden="true" />
                            ) : (
                              <ArrowDown size={12} className="shrink-0" aria-hidden="true" />
                            ))}
                        </button>
                      </th>
                      <th scope="col" className={thClass}>Cleared On</th>
                      <th scope="col" className={thClass}>Reconciled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data ? (
                      <>
                        <tr className="border-b border-gray-300 bg-gray-100 font-semibold">
                          <td className="px-3 py-2" colSpan={5} />
                          <td className="px-3 py-2 text-[#0d254b]">Opening Balance</td>
                          <td className="px-3 py-2 text-right text-[#0d254b]" colSpan={2}>
                            {money(data.opening_balance.amount)} {data.opening_balance.side}
                          </td>
                          <td className="px-3 py-2" colSpan={2} />
                        </tr>
                        {pagedRows.length === 0 && (
                          <tr className="border-b border-gray-300">
                            <td colSpan={10} className="py-8 text-center text-sm text-slate-400">
                              No transactions found in this date range.
                            </td>
                          </tr>
                        )}
                        {pagedRows.map((row) => (
                          <tr key={row.id} className="border-b border-gray-300 hover:bg-gray-50">
                            <td className={tdClass}>{row.date ? row.date.slice(0, 10) : "-"}</td>
                            <td className={tdClass}>{row.voucher_no || "-"}</td>
                            <td className={tdClass}>{row.voucher_type || "-"}</td>
                            <td className={tdClass}>{row.cheque_number || "-"}</td>
                            <td className={tdClass}>{row.cheque_date || "-"}</td>
                            <td className={tdClass}>
                              {row.ledger_name || "-"}
                              {displayNarration && row.narration && (
                                <div className="mt-1 text-xs text-slate-400">{row.narration}</div>
                              )}
                            </td>
                            <td className={`${tdClass} text-right`}>{Number(row.debit || 0) ? money(row.debit) : "-"}</td>
                            <td className={`${tdClass} text-right`}>{Number(row.credit || 0) ? money(row.credit) : "-"}</td>
                            <td className={tdClass}>
                              <input
                                type="date"
                                disabled={pendingRowIds.has(row.id)}
                                className="h-8 w-36 rounded border border-[#B8C7DD] px-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                                value={row.cleared_date ? row.cleared_date.slice(0, 10) : ""}
                                onChange={(event) => handleClearedDateChange(row, event.target.value)}
                              />
                            </td>
                            <td className={tdClass}>
                              <input
                                type="checkbox"
                                disabled={pendingRowIds.has(row.id)}
                                className={`${checkboxClass} disabled:cursor-not-allowed disabled:opacity-50`}
                                checked={row.is_reconciled}
                                title={
                                  row.reconciled_by
                                    ? `Reconciled by ${row.reconciled_by}${row.reconciled_at ? ` on ${row.reconciled_at.slice(0, 10)}` : ""}`
                                    : undefined
                                }
                                onChange={(event) => handleToggleReconciled(row, event.target.checked)}
                              />
                            </td>
                          </tr>
                        ))}
                      </>
                    ) : (
                      <tr>
                        <td colSpan={8} className="py-16 text-center text-sm text-slate-400">
                          Choose a bank ledger and click Show.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {data && visibleRows.length > 0 && (
                <div className="flex items-center justify-between border-t border-gray-300 px-4 py-2 text-xs text-slate-600">
                  <span>Items: {PAGE_SIZE} — showing {pagedRows.length} of {visibleRows.length}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <span>{page} / {pageCount}</span>
                    <button
                      type="button"
                      disabled={page >= pageCount}
                      onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                      className="rounded border border-slate-300 px-2 py-1 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
