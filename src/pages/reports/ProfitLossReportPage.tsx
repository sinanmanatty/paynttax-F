import { useEffect, useMemo, useState } from "react";
import { Download, Eye, Filter, Printer, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getProfitAndLoss, getReportErrorMessage } from "../../services/reports/reportsService";
import { useLanguage } from "../../i18n";
import { todayLocalDate } from "../../utils/localDate";
import { usePrintModal } from "../../context/PrintModalContext";

type PnLData = {
  period: { from?: string; to?: string };
  revenue: { grossSales: number; salesReturns: number; netRevenue: number };
  tradingAccount?: {
    openingStock: number;
    purchases: number;
    purchaseReturns: number;
    netPurchase: number;
    closingStock: number;
    total: number;
  };
  costOfGoodsSold: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number | null;
  operatingExpensesNote?: string;
  netProfit: number | null;
  netProfitNote?: string;
};

type AccountRowProps = {
  label: string;
  value?: number | null;
  bold?: boolean;
  underline?: boolean;
  action?: boolean;
  ledgerName?: string;
  onLedgerOpen?: (ledgerName: string) => void;
};

const today = new Date();
const defaultFrom = `${today.getFullYear()}-01-01`;
const defaultTo = todayLocalDate();

const normalizeAmount = (value: number) => (Math.abs(value) < 0.005 ? 0 : value);

const fmt = (n: number | null | undefined) =>
  normalizeAmount(n ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function AccountRow({ label, value, bold = false, underline = false, action = false, ledgerName, onLedgerOpen }: AccountRowProps) {
  const { t } = useLanguage();
  const targetLedger = ledgerName || label;

  return (
    <div dir="ltr" className={`grid grid-cols-[minmax(0,1fr)_160px_36px] items-center gap-3 py-2 text-xs leading-5 text-slate-700 ${bold ? "font-semibold text-slate-900" : "font-normal"}`}>
      <span dir="auto" className={`min-w-0 text-left ${underline ? "font-semibold text-slate-900 underline underline-offset-2" : ""}`}>{t(label)}</span>
      <span className={`text-right tabular-nums ${bold ? "font-semibold text-slate-900" : "font-medium text-slate-700"}`}>
        {value === null || value === undefined ? "" : fmt(value)}
      </span>
      <span className="flex h-7 w-9 justify-center">
        {action && (
          <button
            type="button"
            onClick={() => onLedgerOpen?.(targetLedger)}
            className="grid h-7 w-7 place-items-center rounded-full border border-blue-200 bg-blue-50 text-[#0146AD]"
            aria-label={t("Open ledger report for {{ledger}}", { ledger: targetLedger })}
          >
            <Eye size={15} strokeWidth={2.4} />
          </button>
        )}
      </span>
    </div>
  );
}

function TotalBox({ value }: { value: number }) {
  return (
    <div dir="ltr" className="mt-2 grid grid-cols-[minmax(0,1fr)_160px_36px] gap-3">
      <span />
      <div className="min-w-[195px] bg-gray-100 px-6 py-2.5 text-right text-sm font-semibold leading-5 text-slate-900 tabular-nums">
        {fmt(value)}
      </div>
      <span />
    </div>
  );
}

function HeaderCell() {
  const { t } = useLanguage();
  return (
    <div dir="ltr" className="grid grid-cols-[minmax(0,1fr)_160px_36px] gap-3 bg-slate-100 px-4 py-3 text-xs font-semibold leading-5 text-slate-700">
      <span dir="auto" className="text-left">{t("Particulars")}</span>
      <span className="text-right">{t("Amount")}</span>
      <span />
    </div>
  );
}

export default function ProfitLossReportPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { openPrintForm } = usePrintModal();
  const [data, setData] = useState<PnLData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);

  // Route printing through the shared pipeline (ReportPrintForm) instead of a
  // bare window.print() so Print Settings apply consistently. Amounts are
  // pre-formatted with the same fmt() used on screen (no currency symbol).
  const handlePrint = () => {
    if (!data) return;

    const acct = data.tradingAccount;
    const rows: Record<string, string>[] = [
      { particulars: "Revenue — Gross Sales", amount: fmt(data.revenue.grossSales) },
      {
        particulars: "Less: Sales Returns",
        amount: fmt(Math.abs(data.revenue.salesReturns)),
      },
      { particulars: "Net Revenue", amount: fmt(data.revenue.netRevenue) },
    ];

    if (acct) {
      rows.push(
        { particulars: "Trading Account — Opening Stock", amount: fmt(acct.openingStock) },
        { particulars: "Trading Account — Purchases", amount: fmt(acct.purchases) },
        {
          particulars: "Trading Account — Less: Purchase Returns",
          amount: fmt(Math.abs(acct.purchaseReturns)),
        },
        { particulars: "Trading Account — Net Purchase", amount: fmt(acct.netPurchase) },
        {
          particulars: "Trading Account — Less: Closing Stock",
          amount: fmt(-Math.abs(acct.closingStock)),
        },
        { particulars: "Trading Account — Total", amount: fmt(acct.total) },
      );
    }

    rows.push(
      { particulars: "Cost of Goods Sold", amount: fmt(data.costOfGoodsSold) },
      { particulars: "Gross Profit", amount: fmt(data.grossProfit) },
      {
        particulars: "Gross Margin %",
        amount: `${normalizeAmount(data.grossMarginPct).toLocaleString(undefined, {
          maximumFractionDigits: 2,
        })}%`,
      },
    );

    if (data.operatingExpenses != null) {
      rows.push({
        particulars: "Operating Expenses",
        amount: fmt(data.operatingExpenses),
      });
    }

    rows.push({ particulars: "Net Profit", amount: fmt(netProfit) });

    openPrintForm("report", {
      title: "Profit & Loss",
      subtitle: `${fromDate || "…"} — ${toDate || "…"}`,
      columns: [
        { key: "particulars", label: "Particulars" },
        { key: "amount", label: "Amount", align: "right" },
      ],
      rows,
      totals: { amount: fmt(netProfit) },
    });
  };

  const loadReport = () => {
    setErrorMessage(null);
    setLoading(true);
    getProfitAndLoss({
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
    })
      .then(setData)
      .catch((error) => {
        setData(null);
        setErrorMessage(getReportErrorMessage(error, "Unable to load Profit & Loss data."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const account = data?.tradingAccount;
  const grossProfit = data?.grossProfit ?? 0;
  const operatingExpenses = data?.operatingExpenses ?? 0;
  const netProfit = data?.netProfit ?? grossProfit - operatingExpenses;

  const tradingTotal = useMemo(() => {
    const leftTotal =
      (account?.openingStock ?? 0) +
      (account?.netPurchase ?? data?.costOfGoodsSold ?? 0) +
      Math.max(grossProfit, 0);
    const rightTotal =
      (data?.revenue.netRevenue ?? 0) +
      (account?.closingStock ?? 0) +
      Math.max(-grossProfit, 0);
    return Math.max(account?.total ?? 0, leftTotal, rightTotal);
  }, [account, data, grossProfit]);

  const finalTotal = Math.max(
    Math.max(-grossProfit, 0) + operatingExpenses + Math.max(netProfit, 0),
    Math.max(grossProfit, 0) + Math.max(-netProfit, 0),
  );

  const openLedgerReport = (ledgerName: string) => {
    const params = new URLSearchParams();
    params.set("ledger", ledgerName);
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    params.set("source", "profit-loss");
    navigate(`/report/ledger-report?${params.toString()}`);
  };

  const exportReport = () => {
    if (!data) return;

    const rows = [
      ["Profit & Loss Account"],
      ["From", fromDate || "Start", "To", toDate || "Today"],
      [],
      ["Direct Expense", ""],
      ["Opening Stock", fmt(account?.openingStock)],
      ["Purchase", fmt(account?.purchases)],
      ["(-) Purchase Return", fmt(account ? Math.abs(account.purchaseReturns) : 0)],
      ["Net Purchase", fmt(account?.netPurchase ?? data.costOfGoodsSold)],
      ["Gross Profit c/d", fmt(Math.max(grossProfit, 0))],
      ["Direct Income", ""],
      ["Sale", fmt(data.revenue.grossSales)],
      ["(-) Sale Return", fmt(Math.abs(data.revenue.salesReturns))],
      ["Net Sale", fmt(data.revenue.netRevenue)],
      ["Closing Stock", fmt(account?.closingStock)],
      ["Gross Loss b/d", fmt(Math.max(-grossProfit, 0))],
      ["Gross Profit b/d", fmt(Math.max(grossProfit, 0))],
      ["Operating Expenses", fmt(operatingExpenses)],
      ["Net Loss", fmt(Math.max(-netProfit, 0))],
      ["Net Profit", fmt(Math.max(netProfit, 0))],
    ];

    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "profit-loss-account.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout>
      <MineWhiteBody>
        <div className="min-h-[calc(100vh-100px)] bg-slate-100 font-sans text-slate-700">
          <div className="rounded-xl bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 px-4 py-3">
              <div>
                <h1 className="text-lg font-semibold text-slate-800">{t("Profit & Loss Account")}</h1>
                <p className="mt-1 text-sm text-slate-500">{t("Keep track of Profit and Loss Account.")}</p>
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
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap gap-3">
                  <label className="text-xs font-medium text-gray-500">
                    {t("From")}
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(event) => setFromDate(event.target.value)}
                      className="mt-1 block h-9 min-w-[170px] rounded-md border border-gray-300 px-3 text-sm font-normal text-slate-700 outline-none focus:border-[#0146AD]"
                    />
                  </label>
                  <label className="text-xs font-medium text-gray-500">
                    {t("To")}
                    <input
                      type="date"
                      value={toDate}
                      onChange={(event) => setToDate(event.target.value)}
                      className="mt-1 block h-9 min-w-[170px] rounded-md border border-gray-300 px-3 text-sm font-normal text-slate-700 outline-none focus:border-[#0146AD]"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <button type="button" onClick={loadReport} className="flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]">
                    <Filter size={16} /> {t("Show")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate("");
                      setToDate("");
                    }}
                    className="h-9 rounded-md border border-[#0146AD] px-4 text-sm font-semibold text-[#0146AD] transition-colors hover:bg-blue-50"
                  >
                    {t("Clear")}
                  </button>
                </div>
              </div>

              {loading && !data && <div className="rounded-md border border-slate-200 bg-white p-8 text-sm text-slate-500">{t("Loading...")}</div>}

              {loading && data && (
                <div className="rounded-md border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
                  {t("Refreshing report...")}
                </div>
              )}

              {!loading && !data && (
                <div className="rounded-md border border-red-100 bg-red-50 p-8 text-sm text-red-700">
                  {t(errorMessage || "Unable to load Profit & Loss data.")}
                </div>
              )}

              {data && (
                <div dir="ltr" className="grid gap-6 pb-20 xl:grid-cols-2">
                  <section className="border-r border-gray-300 pr-6">
                    <HeaderCell />
                    <div className="px-4 pt-3">
                      <AccountRow label="DIRECT EXPENSE" underline />
                      <AccountRow label="Opening Stock" value={account?.openingStock ?? 0} />
                      <AccountRow label="PURCHASE" value={account?.purchases ?? data.costOfGoodsSold} action ledgerName="PURCHASE" onLedgerOpen={openLedgerReport} />
                      <AccountRow label="(-) PURCHASE RETURN" value={Math.abs(account?.purchaseReturns ?? 0)} action ledgerName="PURCHASE RETURN" onLedgerOpen={openLedgerReport} />
                      <AccountRow label="Net Purchase" value={account?.netPurchase ?? data.costOfGoodsSold} />
                      {grossProfit >= 0 ? (
                        <AccountRow label="Gross Profit c/d" value={grossProfit} bold />
                      ) : (
                        <AccountRow label="Gross Loss c/d" value={null} bold />
                      )}
                      <TotalBox value={tradingTotal} />

                      <div className="mt-10">
                        {grossProfit < 0 && <AccountRow label="Gross Loss b/d" value={Math.abs(grossProfit)} bold />}
                        <AccountRow label="INDIRECT EXPENSE" underline />
                        {operatingExpenses > 0 && <AccountRow label="Operating Expenses" value={operatingExpenses} />}
                        {netProfit >= 0 ? (
                          <AccountRow label="Net Profit" value={netProfit} bold />
                        ) : null}
                        <TotalBox value={finalTotal} />
                      </div>
                    </div>
                  </section>

                  <section className="pl-1">
                    <HeaderCell />
                    <div className="px-4 pt-3">
                      <AccountRow label="DIRECT INCOME" underline />
                      <AccountRow label="SALE" value={data.revenue.grossSales} action ledgerName="SALE" onLedgerOpen={openLedgerReport} />
                      <AccountRow label="(-) SALE RETURN" value={Math.abs(data.revenue.salesReturns)} action ledgerName="SALE RETURN" onLedgerOpen={openLedgerReport} />
                      <AccountRow label="Net Sale" value={data.revenue.netRevenue} />
                      <AccountRow label="Closing Stock" value={account?.closingStock ?? 0} />
                      {grossProfit < 0 && <AccountRow label="Gross Loss c/d" value={Math.abs(grossProfit)} bold />}
                      <TotalBox value={tradingTotal} />

                      <div className="mt-10">
                        {grossProfit >= 0 && <AccountRow label="Gross Profit b/d" value={grossProfit} bold />}
                        <AccountRow label="INDIRECT INCOME" underline />
                        {netProfit < 0 && <AccountRow label="Net Loss" value={Math.abs(netProfit)} bold />}
                        <TotalBox value={finalTotal} />
                      </div>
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
