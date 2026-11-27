import { useCallback, useEffect, useState } from "react";
import { Bell, Download, Printer, RefreshCw } from "lucide-react";
import RightDrawer from "../common/RightDrawer";
import CompanySubscriptionPanel from "./CompanySubscriptionPanel";
import { usePrintModal } from "../../context/PrintModalContext";
import { useAuthStore } from "../../store/authStore";
import { exportTableToExcel } from "../../utils/exportToExcel";
import {
  PAYMENT_METHODS,
  apiErrorMessage,
  formatDate,
  formatMoney,
  getSubscriptionPaymentsReport,
  getSubscriptionRenewalsReport,
  runSubscriptionReminders,
  sendCompanyReminder,
  type SubscriptionPaymentReportRow,
  type SubscriptionPaymentsReport,
  type SubscriptionRenewalReportRow,
  type SubscriptionRenewalsReport,
  type SubscriptionStateName,
} from "../../services/subscriptionService";

const inputClass =
  "rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#0146AD] focus:outline-none";

const STATE_BADGE: Record<SubscriptionStateName, { label: string; cls: string }> = {
  legacy: { label: "Legacy", cls: "bg-gray-100 text-gray-700 border-gray-200" },
  trial: { label: "Trial", cls: "bg-blue-100 text-blue-700 border-blue-200" },
  active: { label: "Active", cls: "bg-green-100 text-green-700 border-green-200" },
  grace: { label: "Grace", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  expired: { label: "Expired", cls: "bg-red-100 text-red-700 border-red-200" },
};

const methodLabel = (value: string) =>
  PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value.replace(/_/g, " ");

export default function SubscriptionReportsPanel({ mode }: { mode: "payments" | "renewals" }) {
  if (mode === "renewals") return <RenewalsReportView />;
  return <PaymentsReportView />;
}

function PaymentsReportView() {
  const { openPrintForm } = usePrintModal();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currency, setCurrency] = useState("");
  const [includeVoided, setIncludeVoided] = useState(false);
  const [data, setData] = useState<SubscriptionPaymentsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getSubscriptionPaymentsReport({
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
      currency: currency || undefined,
      include_voided: includeVoided,
    })
      .then(setData)
      .catch((err) => setError(apiErrorMessage(err, "Could not load plan payments report.")))
      .finally(() => setLoading(false));
  }, [fromDate, toDate, currency, includeVoided]);

  useEffect(() => {
    load();
  }, [load]);

  const rows: SubscriptionPaymentReportRow[] = data?.rows ?? [];

  const exportRows = rows.map((r) => ({
    paid_on: formatDate(r.paid_on ?? r.created_at),
    company_name: r.company_name ?? "-",
    country: r.country ?? "-",
    plan: `${r.plan_name} (${r.periods}x ${r.billing_interval})`,
    currency: r.currency,
    list_amount: r.list_amount.toFixed(2),
    discount: `${(r.discount_amount ?? 0).toFixed(2)}${r.offer_name ? ` (${r.offer_name})` : ""}`,
    amount: r.amount.toFixed(2),
    tax: `${r.tax_amount.toFixed(2)}${r.tax_label ? ` (${r.tax_label} ${r.tax_rate ?? 0}%)` : ""}`,
    total_amount: r.total_amount.toFixed(2),
    method: methodLabel(r.method),
    reference: r.reference,
    seller_name: r.seller_name ?? "PAYNTTAX",
    status: r.voided ? "Voided" : "Paid",
  }));

  const columns = [
    { key: "paid_on", label: "Paid On", align: "left" as const, format: "text" as const },
    { key: "company_name", label: "Company", align: "left" as const, format: "text" as const },
    { key: "country", label: "Country", align: "left" as const, format: "text" as const },
    { key: "plan", label: "Plan", align: "left" as const, format: "text" as const },
    { key: "currency", label: "Cur", align: "left" as const, format: "text" as const },
    { key: "list_amount", label: "List", align: "right" as const, format: "text" as const },
    { key: "discount", label: "Discount / Offer", align: "right" as const, format: "text" as const },
    { key: "amount", label: "Net", align: "right" as const, format: "text" as const },
    { key: "tax", label: "Tax", align: "right" as const, format: "text" as const },
    { key: "total_amount", label: "Total Paid", align: "right" as const, format: "text" as const },
    { key: "reference", label: "Reference", align: "left" as const, format: "text" as const },
    { key: "status", label: "Status", align: "left" as const, format: "text" as const },
  ];

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Plan Payments Report",
      columns,
      rows: exportRows,
    });
  };

  const handleExport = () => {
    exportTableToExcel(
      columns.map((c) => ({ key: c.key, label: c.label })),
      exportRows,
      "Plan_Payments_Report",
    );
  };

  return (
    <div className="space-y-4 p-4 text-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-gray-500" htmlFor="rep-from">From</label>
            <input id="rep-from" type="date" className={inputClass} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-gray-500" htmlFor="rep-to">To</label>
            <input id="rep-to" type="date" className={inputClass} value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-gray-500" htmlFor="rep-cur">Currency</label>
            <select id="rep-cur" className={inputClass} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="">All currencies</option>
              <option value="INR">INR</option>
              <option value="AED">AED</option>
              <option value="SAR">SAR</option>
            </select>
          </div>
          <label className="flex items-center gap-1.5 pb-1.5 text-xs text-gray-600">
            <input type="checkbox" checked={includeVoided} onChange={(e) => setIncludeVoided(e.target.checked)} />
            Include voided
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Excel
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1 rounded-md bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print
          </button>
        </div>
      </div>

      {data && data.totals_by_currency.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.totals_by_currency.map((t) => (
            <div key={t.currency} className="rounded-lg border border-gray-200 bg-gray-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-gray-500">{t.currency} Summary</span>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-[#0146AD]">
                  {t.payment_count} {t.payment_count === 1 ? "payment" : "payments"}
                </span>
              </div>
              <p className="mt-1 text-lg font-bold text-gray-900">{formatMoney(t.total_amount, t.currency)}</p>
              <p className="mt-0.5 text-xs text-gray-600">
                Net {formatMoney(t.net_amount, t.currency)} · Tax {formatMoney(t.tax_amount, t.currency)}
                {t.discount_amount > 0 ? ` · Discounts -${formatMoney(t.discount_amount, t.currency)}` : ""}
              </p>
            </div>
          ))}
        </div>
      )}

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{error}</div>}

      {loading ? (
        <div className="rounded-lg border border-gray-200 p-6 text-center text-xs text-gray-500">Loading plan payments...</div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-gray-200 p-6 text-center text-xs text-gray-500">
          No subscription payments match the selected filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Paid On</th>
                <th className="px-3 py-2 font-semibold">Company</th>
                <th className="px-3 py-2 font-semibold">Plan</th>
                <th className="px-3 py-2 text-right font-semibold">List</th>
                <th className="px-3 py-2 text-right font-semibold">Offer / Disc.</th>
                <th className="px-3 py-2 text-right font-semibold">Net</th>
                <th className="px-3 py-2 text-right font-semibold">Tax</th>
                <th className="px-3 py-2 text-right font-semibold">Total</th>
                <th className="px-3 py-2 font-semibold">Mode / Ref</th>
                <th className="px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => {
                const disc = r.discount_amount ?? Math.max(0, r.list_amount - r.amount);
                return (
                  <tr key={r.id} className={`hover:bg-gray-50 ${r.voided ? "opacity-60" : ""}`}>
                    <td className="whitespace-nowrap px-3 py-2.5 text-gray-700">{formatDate(r.paid_on ?? r.created_at)}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-gray-900">{r.company_name ?? "-"}</div>
                      <div className="text-[11px] text-gray-500">
                        {r.country ?? "-"}
                        {r.seller_name ? ` · ${r.seller_name}` : ""}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="font-medium text-gray-900">{r.plan_name}</span>
                      <div className="text-[11px] text-gray-500">
                        {r.periods} × {r.billing_interval}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-gray-600">
                      {formatMoney(r.list_amount, r.currency)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-emerald-700">
                      {disc > 0 ? (
                        <>
                          <div>-{formatMoney(disc, r.currency)}</div>
                          {r.offer_name && <div className="text-[11px]">{r.offer_name}</div>}
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">{formatMoney(r.amount, r.currency)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-gray-600">
                      {r.tax_amount > 0
                        ? `${formatMoney(r.tax_amount, r.currency)}${r.tax_label ? ` (${r.tax_label} ${r.tax_rate ?? 0}%)` : ""}`
                        : "-"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-gray-900">
                      {formatMoney(r.total_amount, r.currency)}
                    </td>
                    <td className="px-3 py-2.5 text-gray-600">
                      <div>{methodLabel(r.method)}</div>
                      <div className="font-mono text-[11px]">{r.reference}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          r.voided
                            ? "border-red-200 bg-red-100 text-red-700"
                            : "border-green-200 bg-green-100 text-green-700"
                        }`}
                      >
                        {r.voided ? "Voided" : "Paid"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function RenewalsReportView() {
  const { openPrintForm } = usePrintModal();
  const role = useAuthStore((s) => s.role);
  const [days, setDays] = useState(30);
  const [stateFilter, setStateFilter] = useState("");
  const [data, setData] = useState<SubscriptionRenewalsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [remindingId, setRemindingId] = useState<number | null>(null);
  const [runningBatch, setRunningBatch] = useState(false);
  const [selected, setSelected] = useState<SubscriptionRenewalReportRow | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getSubscriptionRenewalsReport({
      days,
      state: stateFilter || undefined,
    })
      .then(setData)
      .catch((err) => setError(apiErrorMessage(err, "Could not load renewals report.")))
      .finally(() => setLoading(false));
  }, [days, stateFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRunAll = async () => {
    setRunningBatch(true);
    setError("");
    setNotice("");
    try {
      const res = await runSubscriptionReminders();
      setNotice(`Checked ${res.checked} subscription(s): ${res.sent} sent, ${res.skipped} already sent, ${res.failed} failed.`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not run due reminders."));
    } finally {
      setRunningBatch(false);
    }
  };

  const handleRemindOne = async (row: SubscriptionRenewalReportRow) => {
    setRemindingId(row.admin_id);
    setError("");
    setNotice("");
    try {
      const res = await sendCompanyReminder(row.admin_id);
      setNotice(`Reminder sent to ${row.company_name ?? res.recipient} via ${res.sent_channels.join(", ")}.`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not send reminder."));
    } finally {
      setRemindingId(null);
    }
  };

  const rows = data?.rows ?? [];
  const counts = data?.counts;

  const exportRows = rows.map((r) => ({
    company_name: r.company_name ?? "-",
    country: r.country ?? "-",
    contact: [r.contact_name, r.contact_email, r.contact_phone].filter(Boolean).join(" / "),
    plan_name: r.plan_name,
    state: STATE_BADGE[r.state]?.label ?? r.state,
    days_left: r.days_left,
    ends_at: formatDate(r.ends_at),
    seller_name: r.seller_name ?? "PAYNTTAX",
  }));

  const columns = [
    { key: "company_name", label: "Company", align: "left" as const, format: "text" as const },
    { key: "country", label: "Country", align: "left" as const, format: "text" as const },
    { key: "contact", label: "Contact", align: "left" as const, format: "text" as const },
    { key: "plan_name", label: "Plan", align: "left" as const, format: "text" as const },
    { key: "state", label: "Status", align: "left" as const, format: "text" as const },
    { key: "days_left", label: "Days Left", align: "right" as const, format: "number" as const },
    { key: "ends_at", label: "Ends On", align: "left" as const, format: "text" as const },
  ];

  return (
    <div className="space-y-4 p-4 text-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-gray-500" htmlFor="ren-state">Status</label>
            <select id="ren-state" className={inputClass} value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <option value="">Needs attention (trials, grace, expired, expiring)</option>
              <option value="all">All subscriptions</option>
              <option value="trial">Trial</option>
              <option value="grace">Grace</option>
              <option value="expired">Expired (read-only)</option>
              <option value="active">Active</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-gray-500" htmlFor="ren-days">Expiring within</label>
            <select id="ren-days" className={inputClass} value={days} onChange={(e) => setDays(Number(e.target.value))}>
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {role === "administrator" && (
            <button
              type="button"
              onClick={handleRunAll}
              disabled={runningBatch}
              className="inline-flex items-center gap-1 rounded-md border border-[#0146AD] bg-white px-3 py-1.5 text-xs font-semibold text-[#0146AD] hover:bg-blue-50 disabled:opacity-40"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              {runningBatch ? "Sending..." : "Run due reminders"}
            </button>
          )}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
          </button>
          <button
            type="button"
            onClick={() =>
              exportTableToExcel(
                columns.map((c) => ({ key: c.key, label: c.label })),
                exportRows,
                "Subscription_Renewals_Report",
              )
            }
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Excel
          </button>
          <button
            type="button"
            onClick={() => openPrintForm("report", { title: "Renewals & Expiring Plans", columns, rows: exportRows })}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1 rounded-md bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print
          </button>
        </div>
      </div>

      {counts && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 font-semibold text-red-700">
            Expired: {counts.expired}
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800">
            Grace: {counts.grace}
          </span>
          <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-semibold text-blue-700">
            Trial: {counts.trial}
          </span>
          <span className="rounded-full border border-green-200 bg-green-50 px-3 py-1 font-semibold text-green-700">
            Active expiring (≤{days}d): {counts.active_expiring}
          </span>
        </div>
      )}

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{error}</div>}
      {notice && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-xs text-green-800">{notice}</div>}

      {loading ? (
        <div className="rounded-lg border border-gray-200 p-6 text-center text-xs text-gray-500">Loading renewals...</div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-gray-200 p-6 text-center text-xs text-gray-500">
          No subscriptions match the selected filter.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Company</th>
                <th className="px-3 py-2 font-semibold">Contact</th>
                <th className="px-3 py-2 font-semibold">Plan</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 text-right font-semibold">Days Left</th>
                <th className="px-3 py-2 font-semibold">Ends On</th>
                <th className="px-3 py-2 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => {
                const badge = STATE_BADGE[r.state] ?? STATE_BADGE.legacy;
                return (
                  <tr key={r.admin_id} className="hover:bg-gray-50">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-gray-900">{r.company_name ?? "-"}</div>
                      <div className="text-[11px] text-gray-500">
                        {r.country ?? "-"}
                        {r.seller_name ? ` · ${r.seller_name}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-gray-600">
                      <div>{r.contact_name ?? "-"}</div>
                      <div className="text-[11px]">{[r.contact_email, r.contact_phone].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="font-medium text-gray-900">{r.plan_name}</span>
                      {r.billing_interval && (
                        <div className="text-[11px] capitalize text-gray-500">{r.billing_interval}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-gray-900">
                      {r.days_left}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-gray-600">{formatDate(r.ends_at)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        disabled={remindingId === r.admin_id}
                        onClick={() => handleRemindOne(r)}
                        className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                      >
                        {remindingId === r.admin_id ? "Sending..." : "Remind"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelected(r)}
                        className="rounded-md bg-[#0146AD] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RightDrawer
        open={selected !== null}
        onClose={() => {
          setSelected(null);
          load();
        }}
        title="Subscription"
        showFooter={false}
        widthClassName="w-full sm:w-[520px]"
      >
        {selected && (
          <CompanySubscriptionPanel
            key={selected.admin_id}
            adminId={selected.admin_id}
            companyName={selected.company_name ?? ""}
            onChanged={load}
          />
        )}
      </RightDrawer>
    </div>
  );
}
