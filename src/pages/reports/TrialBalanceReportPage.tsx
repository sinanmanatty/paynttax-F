import { useEffect, useMemo, useState } from "react";
import type { JSX } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, ChevronRight, Download, Eye, Filter, Printer, Send } from "lucide-react";
import Layout from "../../components/layout/Layout";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getTrialBalance, getReportErrorMessage } from "../../services/reports/reportsService";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { useStatementBranchScope } from "../../components/hooks/useStatementBranchScope";
import { useLanguage } from "../../i18n";
import { todayLocalDate } from "../../utils/localDate";
import { usePrintModal } from "../../context/PrintModalContext";
import { numberLocale } from "../../utils/currency";
import { moneyDigits, paymentSlack } from "../../utils/money";

type TreeNode = {
  type: "group" | "ledger";
  id: string;
  name: string;
  openingBalance: number;
  openingSide: "Dr" | "Cr";
  debit: number;
  credit: number;
  closingBalance: number;
  closingSide: "Dr" | "Cr";
  children: TreeNode[] | null;
};

type TrialBalanceData = {
  groups: TreeNode[];
  totalDebit: number;
  totalCredit: number;
  difference: number;
};

const today = new Date();
const defaultFrom = `${today.getFullYear()}-01-01`;
const defaultTo = todayLocalDate();

const fmt = (n: number | null | undefined) =>
  Math.abs(n ?? 0).toLocaleString(numberLocale(), moneyDigits());

const flattenLedgers = (nodes: TreeNode[]): TreeNode[] => {
  const result: TreeNode[] = [];
  for (const node of nodes) {
    if (node.type === "ledger") {
      result.push(node);
    } else if (node.children) {
      result.push(...flattenLedgers(node.children));
    }
  }
  return result;
};

export default function TrialBalanceReportPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();
  const [data, setData] = useState<TrialBalanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [ledgersOnly, setLedgersOnly] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Route printing through the shared pipeline (ReportPrintForm) instead of a
  // bare window.print() so Print Settings (mode, template) apply consistently.
  const handlePrint = () => {
    if (!data) return;

    const flattenForPrint = (
      nodes: TreeNode[],
      depth = 0,
    ): Record<string, string | number>[] => {
      const result: Record<string, string | number>[] = [];
      for (const node of nodes) {
        result.push({
          account: `${"   ".repeat(depth)}${node.name}`,
          opening: fmt(node.openingBalance),
          debit: node.debit,
          credit: node.credit,
          closing: node.closingBalance
            ? `${fmt(node.closingBalance)} ${node.closingSide}`
            : "",
        });
        if (node.children?.length) {
          result.push(...flattenForPrint(node.children, depth + 1));
        }
      }
      return result;
    };

    const diff = data.difference;
    openPrintForm("report", {
      title: "Trial Balance",
      subtitle: `${fromDate || "…"} — ${toDate || "…"}`,
      columns: [
        { key: "account", label: "Account" },
        { key: "opening", label: "Opening", align: "right" },
        { key: "debit", label: "Debit", align: "right", format: "currency" },
        { key: "credit", label: "Credit", align: "right", format: "currency" },
        { key: "closing", label: "Closing", align: "right" },
      ],
      rows: [
        ...flattenForPrint(data.groups || []),
        { account: "Total", debit: data.totalDebit, credit: data.totalCredit },
        ...(Math.abs(diff) >= paymentSlack()
          ? [
              {
                account: "Difference",
                debit: diff > 0 ? diff : 0,
                credit: diff < 0 ? Math.abs(diff) : 0,
              },
            ]
          : []),
      ],
      totals: { debit: data.totalDebit, credit: data.totalCredit },
    });
  };

  const branchScope = useStatementBranchScope();
  const loadReport = () => {
    setErrorMessage(null);
    setLoading(true);
    getTrialBalance({ from_date: fromDate || undefined, to_date: toDate || undefined }, branchScope)
      .then(setData)
      .catch((error) => {
        setData(null);
        setErrorMessage(getReportErrorMessage(error, "Unable to load Trial Balance data."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchScope]);

  const toggleGroup = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleClear = () => {
    setFromDate(defaultFrom);
    setToDate(defaultTo);
    setLedgersOnly(false);
  };

  const showDifferenceRow = useMemo(
    () => Boolean(data && Math.abs(data.difference) >= paymentSlack()),
    [data],
  );

  const flatLedgers = useMemo(
    () => (data?.groups && Array.isArray(data.groups) ? flattenLedgers(data.groups) : []),
    [data],
  );

  const openLedgerReport = (ledgerName: string) => {
    const params = new URLSearchParams();
    params.set("ledger", ledgerName);
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    params.set("source", "trial-balance");
    navigate(`/report/ledger-report?${params.toString()}`);
  };

  const exportReport = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      ["Trial Balance"],
      ["From", fromDate || "Start", "To", toDate || defaultTo],
      [],
      ["Particulars", "Opening Balance", "Debit", "Credit", "Closing Balance"],
    ];
    const walk = (nodes: TreeNode[], depth: number) => {
      nodes.forEach((node) => {
        rows.push([
          `${"  ".repeat(depth)}${node.name}`,
          node.openingBalance ? `${fmt(node.openingBalance)} ${node.openingSide}` : "",
          node.debit ? fmt(node.debit) : "",
          node.credit ? fmt(node.credit) : "",
          node.closingBalance ? `${fmt(node.closingBalance)} ${node.closingSide}` : "",
        ]);
        if (node.children && node.children.length) {
          walk(node.children, depth + 1);
        }
      });
    };
    walk(data.groups || [], 0);
    if (showDifferenceRow) {
      rows.push(["Difference In Opening Balance", "", "", "", fmt(data!.difference)]);
    }
    rows.push(["Total", "", fmt(data.totalDebit), fmt(data.totalCredit), ""]);

    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "trial-balance.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderTreeRows = (nodes: TreeNode[], depth: number): JSX.Element[] =>
    nodes.flatMap((node) => {
      const isGroup = node.type === "group";
      const hasChildren = Boolean(node.children && node.children.length);
      const open = Boolean(expanded[node.id]);
      const indent = 16 + depth * 20;

      const row = (
        <tr key={node.id} className="border-b border-gray-100 hover:bg-blue-50/30">
          <td className="px-4 py-2" style={{ paddingLeft: indent }}>
            {isGroup && hasChildren ? (
              <button
                type="button"
                onClick={() => toggleGroup(node.id)}
                className={
                  depth === 0
                    ? "flex items-center gap-2 font-semibold text-slate-800"
                    : "flex items-center gap-2 font-medium italic text-slate-700"
                }
              >
                {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                {t(node.name)}
              </button>
            ) : (
              <span
                className={
                  depth === 0
                    ? "font-semibold text-slate-800"
                    : isGroup
                      ? "font-medium italic text-slate-700"
                      : "text-slate-600"
                }
              >
                {t(node.name)}
              </span>
            )}
          </td>
          <td className="px-4 py-2 text-right text-[#315bff]">
            {node.openingBalance ? fmt(node.openingBalance) : ""}
          </td>
          <td className="px-4 py-2 text-right text-[#315bff]">
            {node.debit ? fmt(node.debit) : ""}
          </td>
          <td className="px-4 py-2 text-right text-[#315bff]">
            {node.credit ? fmt(node.credit) : ""}
          </td>
          <td className="px-4 py-2 text-right text-[#315bff]">
            {node.closingBalance ? `${fmt(node.closingBalance)} ${node.closingSide}` : ""}
          </td>
          <td className="px-4 py-2 text-center">
            {node.type === "ledger" && (
              <button
                type="button"
                onClick={() => openLedgerReport(node.name)}
                className="text-[#0146AD] hover:opacity-70"
                title={t("View Ledger")}
              >
                <Eye size={16} />
              </button>
            )}
          </td>
        </tr>
      );

      if (isGroup && hasChildren && open) {
        return [row, ...renderTreeRows(node.children as TreeNode[], depth + 1)];
      }
      return [row];
    });

  return (
    <Layout>
      <MineWhiteBody>
        <div className="min-h-[calc(100vh-100px)] bg-slate-100 font-sans text-slate-700">
          <div className="rounded-lg bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-semibold text-slate-800">{t("Trial Balance")}</h1>
                <p className="mt-1 text-sm text-slate-500">{t("Keep track of the balance of all accounts.")}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handlePrint} className="flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]">
                  <Printer size={16} /> {t("Print")}
                </button>
                <button type="button" onClick={exportReport} className="flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]">
                  <Download size={16} /> {t("Export")}
                </button>
                <button type="button" className="flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]">
                  {t("Send")} <Send size={16} />
                </button>
              </div>
            </div>

            <div className="px-4 py-6">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="text-xs font-medium text-gray-500">
                    {t("From")}
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="mt-1 block h-9 min-w-[160px] rounded-md border border-gray-300 px-3 text-sm font-normal text-slate-700 outline-none focus:border-[#0146AD]"
                    />
                  </label>
                  <label className="text-xs font-medium text-gray-500">
                    {t("To")}
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="mt-1 block h-9 min-w-[160px] rounded-md border border-gray-300 px-3 text-sm font-normal text-slate-700 outline-none focus:border-[#0146AD]"
                    />
                  </label>
                  <label className="flex h-9 items-center gap-2 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={ledgersOnly}
                      onChange={(e) => setLedgersOnly(e.target.checked)}
                    />
                    {t("Display Ledgers Only")}
                  </label>
                  <AdminBranchSelector />
                </div>

                <div className="flex gap-2">
                  <button type="button" onClick={loadReport} className="flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]">
                    <Filter size={16} /> {t("Show")}
                  </button>
                  <button type="button" onClick={handleClear} className="h-9 rounded-md border border-[#0146AD] px-4 text-sm font-semibold text-[#0146AD] transition-colors hover:bg-blue-50">
                    {t("Clear")}
                  </button>
                </div>
              </div>

              {loading && !data && <div className="rounded-md border border-slate-200 bg-white p-8 text-sm text-slate-500">{t("Loading...")}</div>}

              {loading && data && (
                <div className="mb-3 rounded-md border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
                  {t("Refreshing report...")}
                </div>
              )}

              {!loading && !data && (
                <div className="rounded-md border border-red-100 bg-red-50 p-8 text-sm text-red-700">
                  {t(errorMessage || "Unable to load Trial Balance data.")}
                </div>
              )}

              {data && (
                <div className="overflow-x-auto rounded-md border border-gray-200">
                  <table className="rt-cards w-full min-w-[720px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-gray-300 bg-[#eeeeee] text-xs font-bold uppercase tracking-wide text-gray-700">
                        <th className="px-4 py-3 text-left">{t("Particulars")}</th>
                        <th className="px-4 py-3 text-right">{t("Opening Balance")}</th>
                        <th className="px-4 py-3 text-right">{t("Debit")}</th>
                        <th className="px-4 py-3 text-right">{t("Credit")}</th>
                        <th className="px-4 py-3 text-right">{t("Closing Balance")}</th>
                        <th className="px-4 py-3 text-center w-16"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(!data.groups || data.groups.length === 0) && (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">
                            {t("No ledger activity in this period.")}
                          </td>
                        </tr>
                      )}

                      {ledgersOnly
                        ? flatLedgers.map((ledger) => (
                            <tr key={ledger.id} className="border-b border-gray-100 hover:bg-blue-50/30">
                              <td className="px-4 py-3 font-semibold text-slate-800">{ledger.name}</td>
                              <td className="px-4 py-3 text-right text-[#315bff]">
                                {ledger.openingBalance ? fmt(ledger.openingBalance) : ""}
                              </td>
                              <td className="px-4 py-3 text-right text-[#315bff]">
                                {ledger.debit ? fmt(ledger.debit) : ""}
                              </td>
                              <td className="px-4 py-3 text-right text-[#315bff]">
                                {ledger.credit ? fmt(ledger.credit) : ""}
                              </td>
                              <td className="px-4 py-3 text-right text-[#315bff]">
                                {ledger.closingBalance ? `${fmt(ledger.closingBalance)} ${ledger.closingSide}` : ""}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => openLedgerReport(ledger.name)}
                                  className="text-[#0146AD] hover:opacity-70"
                                  title={t("View Ledger")}
                                >
                                  <Eye size={16} />
                                </button>
                              </td>
                            </tr>
                          ))
                        : renderTreeRows(data.groups || [], 0)}

                      {showDifferenceRow && (
                        <tr className="border-b border-gray-100 text-sm">
                          <td className="px-4 py-3 font-medium text-gray-700">{t("Difference In Opening Balance")}</td>
                          <td className="px-4 py-3" />
                          <td className="px-4 py-3 text-right">{data.difference > 0 ? fmt(data.difference) : ""}</td>
                          <td className="px-4 py-3 text-right">{data.difference < 0 ? fmt(data.difference) : ""}</td>
                          <td className="px-4 py-3" />
                          <td className="px-4 py-3" />
                        </tr>
                      )}

                      <tr className="bg-[#eeeeee] text-sm font-bold text-gray-800">
                        <td className="px-4 py-3">{t("Total")}</td>
                        <td className="px-4 py-3" />
                        <td className="px-4 py-3 text-right">{fmt(data.totalDebit)}</td>
                        <td className="px-4 py-3 text-right">{fmt(data.totalCredit)}</td>
                        <td className="px-4 py-3" />
                        <td className="px-4 py-3" />
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </MineWhiteBody>
    </Layout>
  );
}
