import { useEffect, useMemo, useState } from "react";
import { Download, Filter, Printer, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getBalanceSheet, getReportErrorMessage } from "../../services/reports/reportsService";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { useStatementBranchScope } from "../../components/hooks/useStatementBranchScope";
import { useLanguage } from "../../i18n";
import { todayLocalDate } from "../../utils/localDate";
import { usePrintModal } from "../../context/PrintModalContext";
import {
  buildBalanceSheetModel,
  buildCsvRows,
  buildPrintRows,
  fmt,
  type BalanceSheetData,
  type BsLine,
} from "./balanceSheetReport";

type RowProps = {
  label: string;
  value?: number | null;
  indent?: 0 | 1 | 2;
  bold?: boolean;
  blue?: boolean;
  warn?: boolean;
  action?: boolean;
  ledgerName?: string;
  onLedgerOpen?: (ledgerName: string) => void;
};

const today = new Date();
const defaultFrom = `${today.getFullYear()}-01-01`;
const defaultTo = todayLocalDate();

function AccountHeader({ leftTitle }: { leftTitle: string }) {
  const { t } = useLanguage();
  return (
    <div dir="ltr" className="grid grid-cols-[minmax(0,1fr)_220px] border-b border-slate-300 bg-[#eeeeee] px-4 py-4 text-sm font-bold leading-5 text-black">
      <span dir="auto" className="text-left">{t(leftTitle)}</span>
      <span className="text-center">{t("Amount")}</span>
    </div>
  );
}

function AccountRow({ label, value, indent = 0, bold = false, blue = false, warn = false, action = false, ledgerName, onLedgerOpen }: RowProps) {
  const { t } = useLanguage();
  const indentClass = indent === 2 ? "pl-24" : indent === 1 ? "pl-9" : "";
  const targetLedger = ledgerName || label;
  const colour = warn ? "text-red-700" : blue ? "text-[#315bff]" : "text-black";

  return (
    <div dir="ltr" className={`grid grid-cols-[minmax(0,1fr)_220px] items-center gap-4 py-3 text-xs leading-5 ${bold ? "font-bold" : "font-semibold"}`}>
      <button
        type="button"
        disabled={!action}
        onClick={() => onLedgerOpen?.(targetLedger)}
        className={`min-w-0 text-left ${indentClass} ${colour} ${action ? "cursor-pointer hover:underline" : "cursor-default"}`}
      >
        {t(label)}
      </button>
      <span className={`text-center tabular-nums ${colour}`}>
        {value === null || value === undefined ? "" : fmt(value)}
      </span>
    </div>
  );
}

function TotalRow({ value }: { value: number }) {
  const { t } = useLanguage();
  return (
    <div dir="ltr" className="grid grid-cols-[minmax(0,1fr)_minmax(240px,42%)] items-center gap-4 pt-9 text-sm font-bold text-black">
      <span className="leading-5">{t("Total")}</span>
      <div className="bg-[#eeeeee] px-8 py-3 text-center leading-5 tabular-nums">{fmt(value)}</div>
    </div>
  );
}

export default function BalanceSheetReportPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { openPrintForm } = usePrintModal();
  const [data, setData] = useState<BalanceSheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fromDate = defaultFrom;
  const [toDate, setToDate] = useState(defaultTo);

  // One model drives the screen, print and CSV, so the three can never show
  // different figures. See balanceSheetReport.ts for the backend mapping.
  const model = useMemo(() => (data ? buildBalanceSheetModel(data) : null), [data]);

  const handlePrint = () => {
    if (!data || !model) return;

    openPrintForm("report", {
      title: "Balance Sheet",
      subtitle: `As of ${toDate || "…"}`,
      columns: [
        { key: "particulars", label: "Particulars" },
        { key: "amount", label: "Amount", align: "right" },
      ],
      rows: buildPrintRows(model),
      totals: { amount: fmt(model.rightTotal) },
    });
  };

  const branchScope = useStatementBranchScope();
  const loadReport = () => {
    setErrorMessage(null);
    setLoading(true);
    getBalanceSheet(toDate || undefined, branchScope)
      .then(setData)
      .catch((error) => {
        setData(null);
        setErrorMessage(getReportErrorMessage(error, "Unable to load Balance Sheet data."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchScope]);

  const openLedgerReport = (ledgerName: string) => {
    const params = new URLSearchParams();
    params.set("ledger", ledgerName);
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    params.set("source", "balance-sheet");
    navigate(`/report/ledger-report?${params.toString()}`);
  };

  const exportReport = () => {
    if (!data || !model) return;

    const rows = buildCsvRows(model, fromDate, toDate || data.asOf);
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "balance-sheet.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderLines = (lines: BsLine[]) =>
    lines.map((line) => (
      <AccountRow
        key={line.key}
        label={line.label}
        value={line.amount}
        indent={line.indent}
        bold={line.bold}
        blue={line.blue}
        warn={line.warn}
        action={line.action}
        ledgerName={line.ledgerName}
        onLedgerOpen={openLedgerReport}
      />
    ));

  return (
    <Layout>
      <MineWhiteBody>
        <div className="min-h-[calc(100vh-100px)] bg-slate-100 font-sans text-slate-700">
          <div className="rounded-lg bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-semibold text-slate-800">{t("Balance Sheet")}</h1>
                <p className="mt-1 text-sm text-slate-500">{t("Keep track of all Assets and Liabilities.")}</p>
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
                <div className="flex flex-wrap gap-3">
                  <label className="text-xs font-medium text-gray-500">
                    {t("As Of")}
                    <input
                      type="date"
                      value={toDate}
                      onChange={(event) => setToDate(event.target.value)}
                      className="mt-1 block h-9 min-w-[170px] rounded-md border border-gray-300 px-3 text-sm font-normal text-slate-700 outline-none focus:border-[#0146AD]"
                    />
                  </label>
                  <div className="self-end"><AdminBranchSelector /></div>
                </div>

                <div className="flex gap-2">
                  <button type="button" onClick={loadReport} className="flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]">
                    <Filter size={16} /> {t("Show")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToDate("");
                    }}
                    className="h-9 rounded-md border border-[#0146AD] px-4 text-sm font-semibold text-[#0146AD] transition-colors hover:bg-blue-50"
                  >
                    {t("Clear")}
                  </button>
                </div>
              </div>

              {(data as any)?.branchNote && (
                <p role="status" className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {(data as any).branchNote}
                </p>
              )}

              {loading && !data && <div className="rounded-md border border-slate-200 bg-white p-8 text-sm text-slate-500">{t("Loading...")}</div>}

              {loading && data && (
                <div className="rounded-md border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
                  {t("Refreshing report...")}
                </div>
              )}

              {!loading && !data && (
                <div className="rounded-md border border-red-100 bg-red-50 p-8 text-sm text-red-700">
                  {t(errorMessage || "Unable to load Balance Sheet data.")}
                </div>
              )}

              {data && model && model.warnings.length > 0 && (
                <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
                  {model.warnings.map((warning) => (
                    <p key={warning}>{t(warning)}</p>
                  ))}
                </div>
              )}

              {data && model && (
                <div dir="ltr" className="grid min-h-[640px] gap-0 rounded-b-md bg-white pb-4 xl:grid-cols-2">
                  <section className="flex min-h-[640px] flex-col border-r border-gray-300 pr-4">
                    <AccountHeader leftTitle="Liabilities & Equity" />
                    <div className="flex flex-1 flex-col px-4 pt-1">
                      <div className="flex-1">{renderLines(model.left)}</div>
                      <TotalRow value={model.leftTotal} />
                    </div>
                  </section>

                  <section className="flex min-h-[640px] flex-col pl-4">
                    <AccountHeader leftTitle="Assets" />
                    <div className="flex flex-1 flex-col px-4 pt-1">
                      <div className="flex-1">{renderLines(model.right)}</div>
                      <TotalRow value={model.rightTotal} />
                    </div>
                  </section>
                </div>
              )}
            </div>
          </div>
        </div>
      </MineWhiteBody>
    </Layout>
  );
}
