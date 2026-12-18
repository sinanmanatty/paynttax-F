import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Receipt } from "lucide-react";
import {
  CASH_LIMIT_INR,
  PAYMENT_METHODS,
  REFERENCE_HINTS,
  apiErrorMessage,
  formatDate,
  formatMoney,
  getActivePlans,
  getCompanySubscription,
  recordCompanyPayment,
  startCompanyTrial,
  extendCompanyTrial,
  voidCompanyPayment,
  type BillingInterval,
  type CompanySubscription,
  type Plan,
} from "../../services/subscriptionService";

const STATE_LABEL: Record<string, { label: string; className: string }> = {
  legacy: { label: "No plan", className: "bg-gray-100 text-gray-700 border-gray-200" },
  trial: { label: "Trial", className: "bg-blue-100 text-blue-700 border-blue-200" },
  active: { label: "Active", className: "bg-green-100 text-green-700 border-green-200" },
  grace: { label: "Grace period", className: "bg-amber-100 text-amber-700 border-amber-200" },
  expired: { label: "Expired · read-only", className: "bg-red-100 text-red-700 border-red-200" },
};

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-[#0146AD] focus:outline-none focus:ring-1 focus:ring-[#0146AD] disabled:bg-gray-100";
const labelClass = "mb-1 block text-xs font-semibold text-gray-600";
const primaryButton =
  "rounded-md bg-[#0146AD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#013a8f] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton = "rounded-md bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200";

const MONTHS: Record<BillingInterval, number> = { monthly: 1, yearly: 12 };

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Calendar months, day clamped (31 Jan + 1 month = end of Feb). Same rule as the server. */
const addMonths = (value: Date, months: number) => {
  const target = new Date(value.getTime());
  const day = target.getDate();
  target.setDate(1);
  target.setMonth(target.getMonth() + months);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return target;
};

const roundMoney = (value: number) => Math.round(value * 100) / 100;

type Props = {
  adminId: number;
  companyName: string;
  /** Called after any change, so the company list can refresh users/branches/expiry. */
  onChanged?: () => void;
};

/** One company's subscription: status, trial, recording and voiding payments. */
export default function CompanySubscriptionPanel({ adminId, companyName, onChanged }: Props) {
  const [data, setData] = useState<CompanySubscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [planId, setPlanId] = useState<number | "">("");
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [periods, setPeriods] = useState(1);
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(todayIso());
  const [method, setMethod] = useState("bank_transfer");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [planChangeWarning, setPlanChangeWarning] = useState("");

  const [voidId, setVoidId] = useState<number | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [extendDays, setExtendDays] = useState(2);
  const [extendReason, setExtendReason] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    Promise.all([getCompanySubscription(adminId), getActivePlans(adminId)])
      .then(([company, active]) => {
        if (cancelled) return;
        setData(company);
        setPlans(active);
        // An open plan request decides what to record; else the current plan.
        const wanted = company.pending_request?.plan_id ?? company.subscription.plan?.id;
        const initial = active.find((p) => p.id === wanted) ?? active[0];
        if (initial) setPlanId(initial.id);
        const wantedInterval = company.pending_request?.billing_interval ?? company.subscription.billing_interval;
        if (wantedInterval) setInterval(wantedInterval);
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, "Could not load the subscription.")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [adminId]);

  const currency = data?.billing.currency ?? "";
  const selectedPlan = plans.find((p) => p.id === planId);
  const priceRow = selectedPlan?.prices.find(
    (p) => p.currency === currency && p.billing_interval === interval,
  );
  const unitPrice = priceRow?.amount;
  const offerUnitPrice =
    priceRow?.offer_amount != null && priceRow.offer_amount < priceRow.amount ? priceRow.offer_amount : null;
  const listTotal = unitPrice !== undefined ? roundMoney(unitPrice * periods) : null;
  const offerTotal = offerUnitPrice !== null ? roundMoney(offerUnitPrice * periods) : null;
  const activeOffer = offerTotal !== null ? (priceRow?.offer ?? null) : null;

  // Prefill with the active offer price (or list price); it stays editable for an extra discount.
  useEffect(() => {
    const prefill = offerTotal ?? listTotal;
    if (prefill !== null) setAmount(prefill.toFixed(2));
  }, [offerTotal, listTotal]);

  const sub = data?.subscription;
  const net = Number(amount) > 0 ? roundMoney(Number(amount)) : 0;
  const discount = listTotal !== null && net > 0 && net < listTotal ? roundMoney(listTotal - net) : 0;
  const taxRate = data?.billing.tax_rate ?? 0;
  const tax = roundMoney((net * taxRate) / 100);
  const total = roundMoney(net + tax);
  const referenceHint = REFERENCE_HINTS[method] ?? REFERENCE_HINTS.other;
  const cashOverLimit = method === "cash" && currency === "INR" && total >= CASH_LIMIT_INR;

  // New paid period, same rule as the server: a renewal of the same plan
  // continues from the current end; anything else starts today.
  const period = useMemo(() => {
    if (!sub) return null;
    const renewing =
      (sub.state === "active" || sub.state === "grace") && sub.plan?.id === planId && sub.ends_at;
    const start = renewing ? new Date(sub.ends_at as string) : new Date();
    return { start, end: addMonths(start, MONTHS[interval] * periods), renewing: Boolean(renewing) };
  }, [sub, planId, interval, periods]);

  const apply = (next: CompanySubscription, message: string) => {
    setData(next);
    setNotice(message);
    setError("");
    onChanged?.();
  };

  const handleStartTrial = async () => {
    setBusy(true);
    setNotice("");
    try {
      apply(await startCompanyTrial(adminId), "Trial started.");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not start the trial."));
    } finally {
      setBusy(false);
    }
  };

  const handleExtendTrial = async () => {
    const reason = extendReason.trim();
    if (reason.length < 3) {
      setNotice("");
      setError("Enter a reason for the extension (at least 3 characters).");
      return;
    }
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const next = await extendCompanyTrial(adminId, extendDays, reason);
      setExtendReason("");
      apply(
        next,
        `Trial extended by ${extendDays} day${extendDays === 1 ? "" : "s"}. Now valid until ${formatDate(next.subscription.ends_at)}.`,
      );
    } catch (err) {
      setError(apiErrorMessage(err, "Could not extend the trial."));
    } finally {
      setBusy(false);
    }
  };

  const validate = () => {
    if (!selectedPlan) return "Choose a plan.";
    if (unitPrice === undefined) return `${selectedPlan.name} has no ${interval} price in ${currency}. Add it under Plans.`;
    if (!(net > 0)) return "Enter the price before tax.";
    if (!paidOn || paidOn > todayIso()) return "Enter the date the payment was received (not in the future).";
    if (referenceHint.required && !reference.trim()) return "Enter the payment reference.";
    return "";
  };

  const handleRecordPayment = async (confirmPlanChange = false) => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const next = await recordCompanyPayment(adminId, {
        plan_id: selectedPlan!.id,
        billing_interval: interval,
        periods,
        currency,
        amount: net,
        method,
        paid_on: paidOn,
        reference: reference.trim() || undefined,
        note: note.trim() || undefined,
        plan_change_confirmed: confirmPlanChange,
        offer_id: activeOffer && offerTotal !== null && net <= offerTotal ? activeOffer.id : undefined,
      });
      setReference("");
      setNote("");
      setPaidOn(todayIso());
      setPlanChangeWarning("");
      apply(next, `Payment recorded. Paid until ${formatDate(next.subscription.ends_at)}.`);
    } catch (err) {
      const message = apiErrorMessage(err, "Could not record the payment.");
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409 && message.startsWith("Changing plan now")) setPlanChangeWarning(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  };

  const handleVoid = async () => {
    if (voidId === null || !voidReason.trim()) {
      setError("Enter a reason to void the payment.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      apply(await voidCompanyPayment(adminId, voidId, voidReason.trim()), "Payment voided. Previous plan and dates restored.");
      setVoidId(null);
      setVoidReason("");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not void the payment."));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-gray-500">Loading subscription...</p>;
  if (!data || !sub) return <p className="text-sm text-red-600">{error || "Subscription not available."}</p>;

  const badge = STATE_LABEL[sub.state] ?? STATE_LABEL.legacy;
  const latestLiveId = data.payments.find((p) => !p.voided)?.id;
  const periodWord = interval === "yearly" ? (periods === 1 ? "year" : "years") : periods === 1 ? "month" : "months";
  const taxText = data.billing.tax_label ? `${data.billing.tax_label} ${taxRate}%` : "Tax";

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* SUMMARY */}
      <section className="rounded-lg border border-gray-200 p-4">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-gray-900">{companyName}</h3>
            <p className="text-xs text-gray-500">
              {data.billing.country || "Country not set"} · billed in {currency || "-"}
            </p>
          </div>
          <span className={`whitespace-nowrap rounded-full border px-3 py-0.5 text-xs font-semibold ${badge.className}`}>
            {badge.label}
          </span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-gray-500">Plan</dt>
          <dd className="text-gray-900">{sub.plan?.name ?? "-"}</dd>
          <dt className="text-gray-500">{sub.state === "trial" ? "Trial ends" : "Paid until"}</dt>
          <dd className="text-gray-900">
            {formatDate(sub.ends_at)}
            {sub.days_left !== null && sub.state !== "expired" && sub.state !== "legacy" && (
              <span className="ms-1 text-gray-500">({sub.days_left} days left)</span>
            )}
          </dd>
          {sub.state === "grace" && (
            <>
              <dt className="text-gray-500">Read-only from</dt>
              <dd className="text-gray-900">{formatDate(sub.grace_ends_at)}</dd>
            </>
          )}
          {sub.plan && (
            <>
              <dt className="text-gray-500">Limits</dt>
              <dd className="text-gray-900">
                {sub.plan.max_users} users · {sub.plan.max_branches} branches ·{" "}
                {sub.plan.max_warehouses === null ? "unlimited" : sub.plan.max_warehouses} warehouses
              </dd>
            </>
          )}
        </dl>
        {sub.state === "legacy" && (
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
            <p className="text-xs text-gray-500">No plan yet, so the company is not restricted.</p>
            <button type="button" className={primaryButton} disabled={busy} onClick={handleStartTrial}>
              Start trial
            </button>
          </div>
        )}
        {(sub.state === "trial" || (sub.state === "expired" && (sub.trial_days !== null || sub.plan?.code === "trial"))) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
            <div>
              <p className="text-xs font-semibold text-gray-800">Extend Free Trial</p>
              <p className="text-[11px] text-gray-500">
                Grant extra trial days if the customer requested more evaluation time.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Extra trial days"
                value={extendDays}
                onChange={(e) => setExtendDays(Number(e.target.value))}
                disabled={busy}
                className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs font-medium text-gray-700 focus:border-[#0146AD] focus:outline-none"
              >
                <option value={1}>+1 Day</option>
                <option value={2}>+2 Days</option>
                <option value={3}>+3 Days</option>
                <option value={7}>+7 Days (1 Week)</option>
                <option value={14}>+14 Days</option>
              </select>
              <input
                type="text"
                aria-label="Reason for extension"
                placeholder="Reason (required)"
                maxLength={300}
                value={extendReason}
                onChange={(e) => setExtendReason(e.target.value)}
                disabled={busy}
                className="h-8 w-44 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-700 focus:border-[#0146AD] focus:outline-none"
              />
              <button
                type="button"
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                disabled={busy}
                onClick={handleExtendTrial}
              >
                {busy ? "Extending..." : "Extend Trial"}
              </button>
            </div>
          </div>
        )}
      </section>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}
      {notice && <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-green-700">{notice}</p>}

      {data?.pending_request && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <p className="font-semibold">
            Plan request: {data.pending_request.plan_name} ({data.pending_request.billing_interval})
          </p>
          <p className="text-xs text-blue-800">
            Asked on {formatDate(data.pending_request.updated_at)}
            {data.pending_request.requested_by_name ? ` by ${data.pending_request.requested_by_name}` : ""}.
            The form below is filled with it; recording the payment closes the request.
          </p>
          {data.pending_request.note && <p className="mt-1 text-xs italic text-blue-800">“{data.pending_request.note}”</p>}
        </div>
      )}

      {/* RECORD PAYMENT */}
      <section className="rounded-lg border border-gray-200 p-4">
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-gray-900">
          <Receipt className="h-4 w-4 text-[#0146AD]" aria-hidden="true" /> Record payment
        </h3>

        <div className="space-y-3">
          <div>
            <label className={labelClass} htmlFor="sub-plan">Plan</label>
            <select
              id="sub-plan"
              className={inputClass}
              value={planId}
              disabled={busy}
              onChange={(e) => {
                setPlanId(e.target.value ? Number(e.target.value) : "");
                setPlanChangeWarning("");
              }}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.max_users} users, {p.max_branches} branches
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className={labelClass}>Billing cycle</span>
              <div className="inline-flex w-full rounded-md border border-gray-300 p-0.5" role="radiogroup" aria-label="Billing cycle">
                {(["monthly", "yearly"] as BillingInterval[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={interval === value}
                    disabled={busy}
                    onClick={() => setInterval(value)}
                    className={`flex-1 rounded px-3 py-1.5 text-sm font-medium ${
                      interval === value ? "bg-[#0146AD] text-white" : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {value === "monthly" ? "Monthly" : "Yearly"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={labelClass} htmlFor="sub-periods">
                Number of {interval === "yearly" ? "years" : "months"}
              </label>
              <input
                id="sub-periods"
                type="number"
                min={1}
                max={36}
                className={inputClass}
                value={periods}
                disabled={busy}
                onChange={(e) => setPeriods(Math.min(36, Math.max(1, Number(e.target.value) || 1)))}
              />
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="sub-amount">Price before tax ({currency})</label>
            <input
              id="sub-amount"
              type="number"
              min={0}
              step="0.01"
              className={inputClass}
              value={amount}
              disabled={busy}
              onChange={(e) => setAmount(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-gray-500">
              {activeOffer && offerTotal !== null && listTotal !== null
                ? `List ${formatMoney(listTotal, currency)} · Offer "${activeOffer.name}" ${formatMoney(offerTotal, currency)}. Enter less for an extra discount.`
                : listTotal !== null
                  ? `List price ${formatMoney(listTotal, currency)}. Enter less to give a discount.`
                  : `No ${interval} ${currency} price for this plan.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="sub-paid-on">Payment received on</label>
              <input
                id="sub-paid-on"
                type="date"
                className={inputClass}
                value={paidOn}
                max={todayIso()}
                disabled={busy}
                onChange={(e) => setPaidOn(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="sub-method">Payment mode</label>
              <select id="sub-method" className={inputClass} value={method} disabled={busy}
                onChange={(e) => setMethod(e.target.value)}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="sub-reference">{referenceHint.label}</label>
            <input id="sub-reference" className={inputClass} value={reference} maxLength={120} disabled={busy}
              placeholder={referenceHint.placeholder}
              onChange={(e) => setReference(e.target.value)} />
            {cashOverLimit && (
              <p className="mt-1 text-xs text-amber-700">
                Cash of INR 2,00,000 or more in one day is restricted under Income-tax Act s.269ST. Prefer bank transfer or UPI.
              </p>
            )}
          </div>
          <div>
            <label className={labelClass} htmlFor="sub-note">Note (optional)</label>
            <input id="sub-note" className={inputClass} value={note} maxLength={500} disabled={busy}
              onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

        {/* SUMMARY OF THIS PAYMENT */}
        <div className="mt-4 space-y-1 rounded-md bg-gray-50 p-3 text-sm">
          <Row label={`${selectedPlan?.name ?? "Plan"} · ${periods} ${periodWord}`} value={formatMoney(listTotal ?? net, currency)} />
          {discount > 0 && (
            <Row
              label={activeOffer && offerTotal !== null && net <= offerTotal ? `Offer (${activeOffer.name})` : "Discount"}
              value={`- ${formatMoney(discount, currency)}`}
            />
          )}
          <Row label="Subtotal" value={formatMoney(net, currency)} />
          <Row label={taxText} value={formatMoney(tax, currency)} />
          <div className="flex justify-between border-t border-gray-200 pt-1.5 text-base font-semibold text-gray-900">
            <span>Total to collect</span>
            <span>{formatMoney(total, currency)}</span>
          </div>
          {period && (
            <p className="flex items-center gap-1.5 pt-1 text-xs text-gray-600">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              {period.renewing ? "Extends" : "Starts"}: {formatDate(period.start.toISOString())} to{" "}
              {formatDate(period.end.toISOString())}
            </p>
          )}
        </div>

        {planChangeWarning ? (
          <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-800">
            <p className="mb-2">{planChangeWarning}</p>
            <div className="flex gap-2">
              <button type="button" className={primaryButton} disabled={busy} onClick={() => handleRecordPayment(true)}>
                Change plan and record
              </button>
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => setPlanChangeWarning("")}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex justify-end">
            <button type="button" className={primaryButton} disabled={busy} onClick={() => handleRecordPayment(false)}>
              {busy ? "Saving..." : `Record ${formatMoney(total, currency)}`}
            </button>
          </div>
        )}
      </section>

      {/* HISTORY */}
      <section className="rounded-lg border border-gray-200 p-4">
        <h3 className="mb-2 text-base font-semibold text-gray-900">Payment history</h3>
        {data.payments.length === 0 ? (
          <p className="text-xs text-gray-500">No payments recorded yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100">
            {data.payments.map((p) => (
              <li key={p.id} className={`py-2.5 ${p.voided ? "opacity-60" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-semibold text-gray-900 ${p.voided ? "line-through" : ""}`}>
                    {formatMoney(p.total_amount, p.currency)}
                  </span>
                  <span className="text-xs text-gray-500">{formatDate(p.paid_on ?? p.created_at)}</span>
                </div>
                <div className="text-xs text-gray-600">
                  {p.plan_name} · {formatDate(p.period_start)} to {formatDate(p.period_end)}
                </div>
                <div className="text-xs text-gray-500">
                  {formatMoney(p.amount, p.currency)}
                  {p.list_amount > p.amount
                    ? ` (list ${formatMoney(p.list_amount, p.currency)}${p.offer_name ? ` · ${p.offer_name}` : ""})`
                    : ""}
                  {p.tax_amount > 0 ? ` + ${p.tax_label} ${p.tax_rate}% ${formatMoney(p.tax_amount, p.currency)}` : ""}
                  {" · "}
                  {PAYMENT_METHODS.find((m) => m.value === p.method)?.label ?? p.method} · {p.reference}
                </div>
                {p.seller_name && (
                  <div className="text-xs text-gray-500">
                    Billed by {p.seller_name}
                    {p.seller_tax_number ? ` · ${p.seller_tax_number}` : ""}
                    {p.recorded_by_name ? ` · recorded by ${p.recorded_by_name}` : ""}
                  </div>
                )}
                {p.voided && <div className="text-xs text-red-600">Voided: {p.void_reason}</div>}
                {!p.voided && p.id === latestLiveId && voidId !== p.id && (
                  <button
                    type="button"
                    className="mt-1 text-xs font-semibold text-red-600 hover:underline"
                    disabled={busy}
                    onClick={() => {
                      setVoidId(p.id);
                      setVoidReason("");
                    }}
                  >
                    Void this payment
                  </button>
                )}
                {voidId === p.id && (
                  <div className="mt-2 flex flex-col gap-2 rounded-md border border-red-200 bg-red-50 p-2">
                    <p className="text-xs text-red-700">
                      Voiding restores the plan, limits and dates the company had before this payment.
                    </p>
                    <input className={inputClass} placeholder="Reason" value={voidReason} maxLength={300}
                      disabled={busy} onChange={(e) => setVoidReason(e.target.value)} />
                    <div className="flex gap-2">
                      <button type="button" disabled={busy} onClick={handleVoid}
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                        Void payment
                      </button>
                      <button type="button" disabled={busy} onClick={() => setVoidId(null)}
                        className="rounded-md bg-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-gray-700">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
