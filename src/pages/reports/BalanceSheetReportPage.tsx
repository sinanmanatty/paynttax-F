import { useEffect, useMemo, useState } from "react";
import { Download, Eye, Filter, Printer, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getBalanceSheet, getReportErrorMessage } from "../../services/reports/reportsService";
import { useLanguage } from "../../i18n";

type BalanceSheetData = {
  asOf: string;
  assets: {
    cashAndBank: number;
    cashInHand?: number;
    bankAccounts?: number;
    accountsReceivable: number;
    inventoryValue: number;
    total: number;
    customerDetails?: BalanceDetail[];
    bankDetails?: BalanceDetail[];
  };
  liabilities: { accountsPayable: number; total: number; supplierDetails?: BalanceDetail[] };
  equity: {
    paidInCapital?: number;
    retainedEarnings: number;
    total: number;
    note: string;
  };
  totalLiabilitiesAndEquity: number;
  suspense?: { asset: number; liability: number; difference: number };
  statementTotal?: number;
};

type BalanceDetail = {
  id?: number | string;
  name: string;
  amount: number;
};

type RowProps = {
  label: string;
  value?: number | null;
  indent?: 0 | 1 | 2;
  bold?: boolean;
  blue?: boolean;
  action?: boolean;
  ledgerName?: string;
  onLedgerOpen?: (ledgerName: string) => void;
};

const today = new Date();
const defaultFrom = `${today.getFullYear()}-01-01`;
const defaultTo = today.toISOString().slice(0, 10);

const fmt = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function AccountHeader({ leftTitle }: { leftTitle: string }) {
  const { t } = useLanguage();
  return (
    <div dir="ltr" className="grid grid-cols-[minmax(0,1fr)_160px_36px] gap-3 bg-slate-100 px-4 py-3 text-xs font-semibold leading-5 text-slate-700">
      <span dir="auto" className="text-left">{t(leftTitle)}</span>
      <span className="text-right">{t("Amount")}</span>
      <span />
    </div>
  );
}

function AccountRow({ label, value, indent = 0, bold = false, blue = false, action = false, ledgerName, onLedgerOpen }: RowProps) {
  const { t } = useLanguage();
  const indentClass = indent === 2 ? "pl-24" : indent === 1 ? "pl-10" : "";
  const targetLedger = ledgerName || label;

  return (
    <div dir="ltr" className={`grid grid-cols-[minmax(0,1fr)_160px_36px] items-center gap-3 py-2 text-xs leading-5 ${bold ? "font-semibold" : "font-normal"}`}>
      <span dir="auto" className={`min-w-0 text-left ${indentClass} ${blue ? "font-medium text-[#0146AD]" : bold ? "text-slate-900" : "text-slate-700"}`}>{t(label)}</span>
      <span className={`text-right tabular-nums ${blue ? "font-medium text-[#0146AD]" : bold ? "font-semibold text-slate-900" : "font-medium text-slate-700"}`}>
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

function TotalRow({ value }: { value: number }) {
  const { t } = useLanguage();
  return (
    <div dir="ltr" className="mt-10 grid grid-cols-[minmax(0,1fr)_160px_36px] items-center gap-3 text-slate-900">
      <span className="text-sm font-semibold leading-5">{t("Total")}</span>
      <div className="bg-gray-100 px-6 py-2.5 text-right text-sm font-semibold leading-5 tabular-nums">{fmt(value)}</div>
      <span />
    </div>
  );
}

export default function BalanceSheetReportPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [data, setData] = useState<BalanceSheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);

  const loadReport = () => {
    setErrorMessage(null);
    setLoading(true);
    getBalanceSheet(toDate || undefined)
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
  }, []);

  const currentPeriodProfit = data?.equity.retainedEarnings ?? 0;
  const paidInCapital = data?.equity.paidInCapital ?? 0;
  const retainedOpening = Math.max(0, (data?.equity.retainedEarnings ?? 0) - currentPeriodProfit);
  const cashInHand = data?.assets.cashInHand ?? data?.assets.cashAndBank ?? 0;
  const bankAccounts = data?.assets.bankAccounts ?? 0;
  const customerDetails = data?.assets.customerDetails ?? [];
  const bankDetails = data?.assets.bankDetails ?? [];
  const supplierDetails = data?.liabilities.supplierDetails ?? [];

  const statementTotal = useMemo(() => {
    if (!data) return 0;
    return data.statementTotal ?? Math.max(data.totalLiabilitiesAndEquity, data.assets.total, data.liabilities.total + data.equity.total);
  }, [data]);

  const openLedgerReport = (ledgerName: string) => {
    const params = new URLSearchParams();
    params.set("ledger", ledgerName);
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    params.set("source", "balance-sheet");
    navigate(`/report/ledger-report?${params.toString()}`);
  };

  const exportReport = () => {
    if (!data) return;

    const rows = [
      ["Balance Sheet"],
      ["From", fromDate || "Start", "To", toDate || data.asOf],
      [],
      ["Liabilities", ""],
      ["Capital Account", fmt(paidInCapital)],
      ["Reserves & Surplus", fmt(data.equity.retainedEarnings)],
      ["Loans (Liabilities)", ""],
      ["Current Liabilities", fmt(data.liabilities.accountsPayable)],
      ...supplierDetails.map((item) => [item.name, fmt(item.amount)]),
      ["Suspense A/C", fmt(data.suspense?.liability)],
      ["Net Profit", fmt(Math.max(currentPeriodProfit, 0))],
      [],
      ["Assets", ""],
      ["Fixed Asset", fmt(0)],
      ["Investment", fmt(0)],
      ["Current Asset", fmt(data.assets.total)],
      ["Cash-in-Hand", fmt(cashInHand)],
      ["Stock in Hand", fmt(data.assets.inventoryValue)],
      ["Sundry Debtors", fmt(data.assets.accountsReceivable)],
      ...customerDetails.map((item) => [item.name, fmt(item.amount)]),
      ["Bank Accounts", fmt(bankAccounts)],
      ...bankDetails.map((item) => [item.name, fmt(item.amount)]),
      ["Suspense A/C", fmt(data.suspense?.asset)],
      ["Total", fmt(statementTotal)],
    ];

    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "balance-sheet.csv";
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
                <h1 className="text-lg font-semibold text-slate-800">{t("Balance Sheet")}</h1>
                <p className="mt-1 text-sm text-slate-500">{t("Keep track of all Assets and Liabilities.")}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => window.print()} className="flex h-9 items-center gap-1 rounded-md bg-[#0146AD] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]">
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
                  {t(errorMessage || "Unable to load Balance Sheet data.")}
                </div>
              )}

              {data && (
                <div dir="ltr" className="grid gap-6 pb-20 xl:grid-cols-2">
                  <section className="border-r border-gray-300 pr-6">
                    <AccountHeader leftTitle="Liabilities" />
                    <div className="px-4 pt-3">
                      <AccountRow label="CAPITAL ACCOUNT" bold />
                      <AccountRow label="RESERVES & SURPLUS" value={data.equity.retainedEarnings} indent={1} blue />
                      {paidInCapital !== 0 && <AccountRow label="PAID-IN CAPITAL" value={paidInCapital} indent={1} blue />}

                      <AccountRow label="LOANS (LIABILITIES)" bold />
                      <AccountRow label="SECURED LOANS" indent={1} blue />
                      <AccountRow label="BANK OD A/C" indent={2} blue />
                      <AccountRow label="UNSECURED LOANS" indent={1} blue />

                      <AccountRow label="CURRENT LIABILITIES" bold />
                      <AccountRow label="DUTIES & TAXES" indent={1} blue />
                      <AccountRow label="PROVISIONS" indent={1} blue />
                      <AccountRow label="SUNDRY CREDITORS" value={data.liabilities.accountsPayable} indent={1} blue />
                      {supplierDetails.map((item) => (
                        <AccountRow key={`supplier-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}

                      <AccountRow label="SUSPENSE A/C" value={data.suspense?.liability ?? 0} bold />
                      {currentPeriodProfit >= 0 && <AccountRow label="Net Profit" value={currentPeriodProfit} bold />}
                      {currentPeriodProfit < 0 && <AccountRow label="Net Loss" value={Math.abs(currentPeriodProfit)} bold />}
                      <AccountRow label="Opening" value={retainedOpening} indent={1} blue />
                      <AccountRow label="Transferred" value={0} indent={1} blue />
                      <AccountRow label="Current Period" value={Math.abs(currentPeriodProfit)} indent={1} blue />

                      <TotalRow value={statementTotal} />
                    </div>
                  </section>

                  <section className="pl-1">
                    <AccountHeader leftTitle="Assets" />
                    <div className="px-4 pt-3">
                      <AccountRow label="FIXED ASSET" bold />
                      <AccountRow label="INVESTMENT" bold />
                      <AccountRow label="CURRENT ASSET" value={data.assets.total} bold />
                      <AccountRow label="CASH-IN-HAND" value={cashInHand} indent={1} blue />
                      <AccountRow label="CASH" value={cashInHand} indent={2} blue action ledgerName="CASH" onLedgerOpen={openLedgerReport} />
                      <AccountRow label="STOCK IN HAND" value={data.assets.inventoryValue} indent={1} blue />
                      <AccountRow label="SUNDRY DEBTORS" value={data.assets.accountsReceivable} indent={1} blue />
                      {customerDetails.map((item) => (
                        <AccountRow key={`customer-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}
                      <AccountRow label="BANK ACCOUNTS" value={bankAccounts} indent={1} blue />
                      {bankDetails.map((item) => (
                        <AccountRow key={`bank-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}
                      <AccountRow label="DEPOSITS(ASSETS)" indent={1} blue />
                      <AccountRow label="LOANS & ADVANCES(ASSET)" indent={1} blue />
                      {(data.suspense?.asset ?? 0) > 0 && <AccountRow label="SUSPENSE A/C" value={data.suspense?.asset ?? 0} bold />}
                      <AccountRow label="BRANCH/DIVISIONS" bold />

                      <TotalRow value={statementTotal} />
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
