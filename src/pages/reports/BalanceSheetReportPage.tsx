import { useEffect, useMemo, useState } from "react";
import { Download, Filter, Printer, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { getBalanceSheet, getReportErrorMessage } from "../../services/reports/reportsService";
import { useLanguage } from "../../i18n";
import { todayLocalDate } from "../../utils/localDate";
import { usePrintModal } from "../../context/PrintModalContext";

type BalanceSheetData = {
  asOf: string;
  assets: {
    cashAndBank: number;
    cashInHand?: number;
    bankAccounts?: number;
    accountsReceivable: number;
    inventoryValue: number;
    taxReceivable?: number;
    supplierAdvances?: number;
    operatingTotal?: number;
    total: number;
    customerDetails?: BalanceDetail[];
    supplierAdvanceDetails?: BalanceDetail[];
    bankDetails?: BalanceDetail[];
    otherGroups?: BalanceGroup[];
  };
  liabilities: {
    accountsPayable: number;
    taxPayable?: number;
    customerAdvances?: number;
    total: number;
    supplierDetails?: BalanceDetail[];
    customerAdvanceDetails?: BalanceDetail[];
    otherGroups?: BalanceGroup[];
  };
  equity: {
    paidInCapital?: number;
    retainedEarnings: number;
    total: number;
    note: string;
  };
  totalLiabilitiesAndEquity: number;
  gstSummary?: {
    outputTax: number;
    inputTax: number;
    netGst: number;
    taxPayable: number;
    taxReceivable: number;
  };
  suspense?: { asset: number; liability: number; difference: number };
  statementTotal?: number;
};

type BalanceDetail = {
  id?: number | string;
  name: string;
  amount: number;
};

type BalanceGroup = {
  name: string;
  amount: number;
  details?: BalanceDetail[];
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
const defaultTo = todayLocalDate();

// Negative amounts shown in standard accounting parentheses, e.g. "(8,814.50)",
// instead of a raw "-" sign.
const fmt = (n: number | null | undefined) => {
  const num = n ?? 0;
  const abs = Math.abs(num).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `(${abs})` : abs;
};

function AccountHeader({ leftTitle }: { leftTitle: string }) {
  const { t } = useLanguage();
  return (
    <div dir="ltr" className="grid grid-cols-[minmax(0,1fr)_220px] border-b border-slate-300 bg-[#eeeeee] px-4 py-4 text-sm font-bold leading-5 text-black">
      <span dir="auto" className="text-left">{t(leftTitle)}</span>
      <span className="text-center">{t("Amount")}</span>
    </div>
  );
}

function AccountRow({ label, value, indent = 0, bold = false, blue = false, action = false, ledgerName, onLedgerOpen }: RowProps) {
  const { t } = useLanguage();
  const indentClass = indent === 2 ? "pl-24" : indent === 1 ? "pl-9" : "";
  const targetLedger = ledgerName || label;

  return (
    <div dir="ltr" className={`grid grid-cols-[minmax(0,1fr)_220px] items-center gap-4 py-3 text-xs leading-5 ${bold ? "font-bold" : "font-semibold"}`}>
      <button
        type="button"
        disabled={!action}
        onClick={() => onLedgerOpen?.(targetLedger)}
        className={`min-w-0 text-left ${indentClass} ${blue ? "text-[#315bff]" : "text-black"} ${action ? "cursor-pointer hover:underline" : "cursor-default"}`}
      >
        {t(label)}
      </button>
      <span className={`text-center tabular-nums ${blue ? "text-[#315bff]" : "text-black"}`}>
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

  // Route printing through the shared pipeline (ReportPrintForm) instead of a
  // bare window.print() so Print Settings apply consistently. Amounts are
  // pre-formatted with the same fmt() used on screen.
  const handlePrint = () => {
    if (!data) return;

    const amount = (n?: number | null) => (n === null || n === undefined ? "" : fmt(n));
    const rows: Record<string, string>[] = [];
    const detailRows = (details?: BalanceDetail[], extra?: BalanceDetail[]) => {
      for (const detail of details || []) {
        rows.push({ particulars: `   ${detail.name}`, amount: amount(detail.amount) });
      }
      for (const detail of extra || []) {
        rows.push({ particulars: `   ${detail.name}`, amount: amount(detail.amount) });
      }
    };
    const groupRows = (groups?: BalanceGroup[]) => {
      for (const group of groups || []) {
        rows.push({ particulars: group.name, amount: amount(group.amount) });
        for (const detail of group.details || []) {
          rows.push({ particulars: `   ${detail.name}`, amount: amount(detail.amount) });
        }
      }
    };

    // Assets
    rows.push({ particulars: "ASSETS", amount: "" });
    rows.push({ particulars: "Cash & Bank", amount: amount(data.assets.cashAndBank) });
    rows.push({ particulars: "Accounts Receivable", amount: amount(data.assets.accountsReceivable) });
    rows.push({ particulars: "Inventory", amount: amount(data.assets.inventoryValue) });
    if (data.assets.taxReceivable != null) rows.push({ particulars: "Tax Receivable", amount: amount(data.assets.taxReceivable) });
    if (data.assets.supplierAdvances != null) rows.push({ particulars: "Supplier Advances", amount: amount(data.assets.supplierAdvances) });
    if (data.assets.operatingTotal != null) rows.push({ particulars: "Operating Total", amount: amount(data.assets.operatingTotal) });
    detailRows(data.assets.customerDetails, data.assets.bankDetails);
    detailRows(data.assets.supplierAdvanceDetails);
    groupRows(data.assets.otherGroups);
    rows.push({ particulars: "Total Assets", amount: amount(data.assets.total) });

    // Liabilities
    rows.push({ particulars: "LIABILITIES", amount: "" });
    rows.push({ particulars: "Accounts Payable", amount: amount(data.liabilities.accountsPayable) });
    if (data.liabilities.taxPayable != null) rows.push({ particulars: "Tax Payable", amount: amount(data.liabilities.taxPayable) });
    if (data.liabilities.customerAdvances != null) rows.push({ particulars: "Customer Advances", amount: amount(data.liabilities.customerAdvances) });
    detailRows(data.liabilities.supplierDetails, data.liabilities.customerAdvanceDetails);
    groupRows(data.liabilities.otherGroups);
    rows.push({ particulars: "Total Liabilities", amount: amount(data.liabilities.total) });

    // Equity
    rows.push({ particulars: "EQUITY", amount: "" });
    if (data.equity.paidInCapital != null) rows.push({ particulars: "Paid-in Capital", amount: amount(data.equity.paidInCapital) });
    rows.push({ particulars: "Retained Earnings", amount: amount(data.equity.retainedEarnings) });
    rows.push({ particulars: "Total Equity", amount: amount(data.equity.total) });

    // GST summary
    if (data.gstSummary) {
      rows.push({ particulars: "GST SUMMARY", amount: "" });
      rows.push({ particulars: "Output Tax", amount: amount(data.gstSummary.outputTax) });
      rows.push({ particulars: "Input Tax", amount: amount(data.gstSummary.inputTax) });
      rows.push({ particulars: "Net GST", amount: amount(data.gstSummary.netGst) });
      rows.push({ particulars: "GST Payable", amount: amount(data.gstSummary.taxPayable) });
      rows.push({ particulars: "GST Receivable", amount: amount(data.gstSummary.taxReceivable) });
    }

    // Suspense
    if (data.suspense) {
      rows.push({ particulars: "SUSPENSE", amount: "" });
      rows.push({ particulars: "Suspense (Asset)", amount: amount(data.suspense.asset) });
      rows.push({ particulars: "Suspense (Liability)", amount: amount(data.suspense.liability) });
      rows.push({ particulars: "Suspense Difference", amount: amount(data.suspense.difference) });
    }

    // Same balanced number as assetSideTotal/liabilitySideTotal above —
    // statementTotal first, not totalLiabilitiesAndEquity (that's the
    // pre-suspense raw total; see the comment on assetSideTotal).
    rows.push({
      particulars: "Total Liabilities & Equity",
      amount: amount(data.statementTotal ?? data.totalLiabilitiesAndEquity),
    });

    openPrintForm("report", {
      title: "Balance Sheet",
      subtitle: `As of ${toDate || "…"}`,
      columns: [
        { key: "particulars", label: "Particulars" },
        { key: "amount", label: "Amount", align: "right" },
      ],
      rows,
      totals: { amount: amount(data.statementTotal ?? data.totalLiabilitiesAndEquity) },
    });
  };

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
  const cashInHand = data?.assets.cashInHand ?? data?.assets.cashAndBank ?? 0;
  const bankAccounts = data?.assets.bankAccounts ?? 0;
  const taxPayable = data?.liabilities.taxPayable ?? 0;
  const taxReceivable = data?.assets.taxReceivable ?? 0;
  const supplierAdvances = data?.assets.supplierAdvances ?? 0;
  const customerAdvances = data?.liabilities.customerAdvances ?? 0;
  const customerDetails = data?.assets.customerDetails ?? [];
  const customerAdvanceDetails = data?.liabilities.customerAdvanceDetails ?? [];
  const bankDetails = data?.assets.bankDetails ?? [];
  const supplierDetails = data?.liabilities.supplierDetails ?? [];
  const supplierAdvanceDetails = data?.assets.supplierAdvanceDetails ?? [];
  const otherAssetGroups = data?.assets.otherGroups ?? [];
  const otherLiabilityGroups = data?.liabilities.otherGroups ?? [];
  const reservesSurplus = currentPeriodProfit;

  // Both column footers must show the SAME number — that's what "balance
  // sheet" means. data.assets.total / data.totalLiabilitiesAndEquity are
  // each the raw side total BEFORE the suspense plug (see
  // reportsRepository.py's get_balance_sheet — that comment is explicit:
  // suspense is "never added into assets.total / liabilities.total
  // themselves"). The Suspense A/C row is still rendered inline in both
  // columns above the footer, so a footer built from the raw total omits
  // a line item the reader can see right above it. data.statementTotal is
  // the one number the backend already computed as balanced (the suspense
  // plug applied to whichever side needed it) — use it for both footers
  // instead of re-deriving two different totals that only agree when
  // suspense happens to be zero.
  const assetSideTotal = useMemo(() => {
    if (!data) return 0;
    return data.statementTotal ?? data.assets.total;
  }, [data]);
  const liabilitySideTotal = useMemo(() => {
    if (!data) return 0;
    return data.statementTotal ?? data.totalLiabilitiesAndEquity;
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
      ["Liabilities & Equity", ""],
      ["Capital Account", fmt(paidInCapital)],
      ["Reserves & Surplus", fmt(reservesSurplus)],
      ["Current Period Loss", currentPeriodProfit < 0 ? fmt(currentPeriodProfit) : ""],
      ["Current Period Profit", currentPeriodProfit > 0 ? fmt(currentPeriodProfit) : ""],
      ["Loans (Liabilities)", ""],
      ["Current Liabilities", fmt(data.liabilities.accountsPayable)],
      ["Duties & Taxes", fmt(taxPayable)],
      ["Net GST Payable", fmt(taxPayable)],
      ...supplierDetails.map((item) => [item.name, fmt(item.amount)]),
      ["Customer Advances", fmt(customerAdvances)],
      ...customerAdvanceDetails.map((item) => [item.name, fmt(item.amount)]),
      ...otherLiabilityGroups.flatMap((group) => [
        [group.name, fmt(group.amount)],
        ...(group.details ?? []).map((item) => [item.name, fmt(item.amount)]),
      ]),
      ["Suspense A/C", fmt(data.suspense?.liability)],
      ["Net Profit", fmt(Math.max(currentPeriodProfit, 0))],
      [],
      ["Assets", ""],
      ["Fixed Asset", fmt(0)],
      ["Investment", fmt(0)],
      ["Current Asset", fmt(data.assets.total)],
      ["GST Input Credit / GST Receivable", fmt(taxReceivable)],
      ["Cash-in-Hand", fmt(cashInHand)],
      ["Stock in Hand", fmt(data.assets.inventoryValue)],
      ["Sundry Debtors", fmt(data.assets.accountsReceivable)],
      ...customerDetails.map((item) => [item.name, fmt(item.amount)]),
      ["Bank Accounts", fmt(bankAccounts)],
      ...bankDetails.map((item) => [item.name, fmt(item.amount)]),
      ["Supplier Advances", fmt(supplierAdvances)],
      ...supplierAdvanceDetails.map((item) => [item.name, fmt(item.amount)]),
      ...otherAssetGroups.flatMap((group) => [
        [group.name, fmt(group.amount)],
        ...(group.details ?? []).map((item) => [item.name, fmt(item.amount)]),
      ]),
      ["Suspense A/C", fmt(data.suspense?.asset)],
      ["Total", fmt(assetSideTotal)],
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
                <div dir="ltr" className="grid min-h-[640px] gap-0 rounded-b-md bg-white pb-4 xl:grid-cols-2">
                  <section className="flex min-h-[640px] flex-col border-r border-gray-300 pr-4">
                    <AccountHeader leftTitle="Liabilities & Equity" />
                    <div className="flex flex-1 flex-col px-4 pt-1">
                      <div className="flex-1">
                      <AccountRow label="CAPITAL ACCOUNT" bold />
                      <AccountRow label="RESERVES & SURPLUS" value={reservesSurplus || undefined} indent={1} blue />
                      {currentPeriodProfit < 0 && <AccountRow label="Current Period Loss" value={currentPeriodProfit} indent={2} blue />}
                      {currentPeriodProfit > 0 && <AccountRow label="Current Period Profit" value={currentPeriodProfit} indent={2} blue />}
                      {paidInCapital !== 0 && <AccountRow label="PAID-IN CAPITAL" value={paidInCapital} indent={1} blue />}

                      <AccountRow label="LOANS (LIABILITIES)" bold />
                      <AccountRow label="UNSECURED LOANS" indent={1} blue />
                      <AccountRow label="SECURED LOANS" indent={1} blue />
                      <AccountRow label="BANK OD A/C" indent={1} blue />

                      <AccountRow label="CURRENT LIABILITIES" bold />
                      <AccountRow label="DUTIES & TAXES" value={taxPayable} indent={1} blue />
                      {taxPayable > 0 && <AccountRow label="Net GST Payable" value={taxPayable} indent={2} blue />}
                      <AccountRow label="SUNDRY CREDITORS" value={data.liabilities.accountsPayable} indent={1} blue />
                      {supplierDetails.map((item) => (
                        <AccountRow key={`supplier-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}
                      {customerAdvances > 0 && <AccountRow label="CUSTOMER ADVANCES" value={customerAdvances} indent={1} blue />}
                      {customerAdvanceDetails.map((item) => (
                        <AccountRow key={`customer-advance-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}
                      <AccountRow label="PROVISIONS" indent={1} blue />
                      {otherLiabilityGroups.map((group) => (
                        <div key={`liability-group-${group.name}`}>
                          <AccountRow label={group.name.toUpperCase()} value={group.amount} indent={1} blue />
                          {(group.details ?? []).map((item) => (
                            <AccountRow key={`liability-group-${group.name}-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                          ))}
                        </div>
                      ))}

                      <AccountRow label="SUSPENSE A/C" value={(data.suspense?.liability ?? 0) || undefined} bold />
                      </div>

                      <TotalRow value={liabilitySideTotal} />
                    </div>
                  </section>

                  <section className="flex min-h-[640px] flex-col pl-4">
                    <AccountHeader leftTitle="Assets" />
                    <div className="flex flex-1 flex-col px-4 pt-1">
                      <div className="flex-1">
                      <AccountRow label="FIXED ASSET" bold />
                      <AccountRow label="INVESTMENT" bold />
                      <AccountRow label="CURRENT ASSET" bold />
                      <AccountRow label="DEPOSITS(ASSETS)" indent={1} blue />
                      {taxReceivable > 0 && <AccountRow label="GST INPUT CREDIT / GST RECEIVABLE" value={taxReceivable} indent={1} blue />}
                      <AccountRow label="SUNDRY DEBTORS" value={data.assets.accountsReceivable} indent={1} blue />
                      {customerDetails.map((item) => (
                        <AccountRow key={`customer-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}
                      <AccountRow label="BANK ACCOUNTS" value={bankAccounts} indent={1} blue />
                      {bankDetails.map((item) => (
                        <AccountRow key={`bank-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}
                      <AccountRow label="LOANS & ADVANCES(ASSET)" indent={1} blue />
                      {supplierAdvances > 0 && <AccountRow label="SUPPLIER ADVANCES" value={supplierAdvances} indent={2} blue />}
                      {supplierAdvanceDetails.map((item) => (
                        <AccountRow key={`supplier-advance-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                      ))}
                      <AccountRow label="CASH-IN-HAND" value={cashInHand} indent={1} blue action ledgerName="CASH" onLedgerOpen={openLedgerReport} />
                      <AccountRow label="STOCK IN HAND" value={data.assets.inventoryValue} indent={1} blue />
                      {otherAssetGroups.map((group) => (
                        <div key={`asset-group-${group.name}`}>
                          <AccountRow label={group.name.toUpperCase()} value={group.amount} indent={1} blue />
                          {(group.details ?? []).map((item) => (
                            <AccountRow key={`asset-group-${group.name}-${item.id ?? item.name}`} label={item.name} value={item.amount} indent={2} blue action onLedgerOpen={openLedgerReport} />
                          ))}
                        </div>
                      ))}
                      {(data.suspense?.asset ?? 0) > 0 && <AccountRow label="SUSPENSE A/C" value={data.suspense?.asset ?? 0} bold />}
                      {!otherAssetGroups.some((group) => group.name.trim().toLowerCase() === "branch/divisions") && <AccountRow label="BRANCH/DIVISIONS" bold />}
                      </div>

                      <TotalRow value={assetSideTotal} />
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
