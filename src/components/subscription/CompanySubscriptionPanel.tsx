import { useEffect, useMemo, useState } from "react";
import {
  PAYMENT_METHODS,
  apiErrorMessage,
  formatDate,
  formatMoney,
  getActivePlans,
  getCompanySubscription,
  recordCompanyPayment,
  startCompanyTrial,
  voidCompanyPayment,
  type BillingInterval,
  type CompanySubscription,
  type Plan,
} from "../../services/subscriptionService";

const STATE_LABEL: Record<string, { label: string; className: string }> = {
  legacy: { label: "No plan (legacy)", className: "bg-gray-100 text-gray-700 border-gray-200" },
  trial: { label: "Trial", className: "bg-blue-100 text-blue-700 border-blue-200" },
  active: { label: "Active", className: "bg-green-100 text-green-700 border-green-200" },
  grace: { label: "Grace period", className: "bg-amber-100 text-amber-700 border-amber-200" },
  expired: { label: "Expired (read-only)", className: "bg-red-100 text-red-700 border-red-200" },
};

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#0146AD] focus:outline-none disabled:bg-gray-100";
const labelClass = "mb-1 block text-xs font-semibold text-gray-600";
const buttonClass =
  "rounded-md bg-[#0146AD] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50";

type Props = {
  adminId: number;
  companyName: string;
  /** Currency preselected for a payment (the company's own currency). */
  defaultCurrency?: string | null;
  /** Called after any change, so the company list can refresh users/branches/expiry. */
  onChanged?: () => void;
};

/** Super Admin view of one company's subscription: status, trial, payments. */
export default function CompanySubscriptionPanel({ adminId, companyName, defaultCurrency, onChanged }: Props) {
  const [data, setData] = useState<CompanySubscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [planId, setPlanId] = useState<number | "">("");
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [periods, setPeriods] = useState(1);
  const [currency, setCurrency] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("bank_transfer");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [needsPlanChangeConfirm, setNeedsPlanChangeConfirm] = useState("");

  const [voidId, setVoidId] = useState<number | null>(null);
  const [voidReason, setVoidReason] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    Promise.all([getCompanySubscription(adminId), getActivePlans()])
      .then(([company, active]) => {
        if (cancelled) return;
        setData(company);
        setPlans(active);
        const current = company.subscription.plan?.id;
        const initialPlan = active.find((p) => p.id === current) ?? active[0];
        if (initialPlan) setPlanId(initialPlan.id);
        setCurrency(company.subscription.currency || defaultCurrency || initialPlan?.prices[0]?.currency || "");
        if (company.subscription.billing_interval) setInterval(company.subscription.billing_interval);
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, "Could not load the subscription.")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [adminId, defaultCurrency]);

  const selectedPlan = plans.find((p) => p.id === planId);
  const currencies = useMemo(
    () => Array.from(new Set((selectedPlan?.prices ?? []).map((p) => p.currency))).sort(),
    [selectedPlan],
  );
  const listPrice = selectedPlan?.prices.find(
    (p) => p.currency === currency && p.billing_interval === interval,
  );
  const listTotal = listPrice ? listPrice.amount * periods : null;

  // Prefill the amount with the list price; it stays editable for discounts.
  useEffect(() => {
    if (listTotal !== null) setAmount(listTotal.toFixed(2));
  }, [listTotal]);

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

  const handleRecordPayment = async (confirmPlanChange = false) => {
    if (!selectedPlan || !currency || !reference.trim() || !(Number(amount) > 0)) {
      setError("Choose a plan and currency, and enter the amount and payment reference.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const next = await recordCompanyPayment(adminId, {
        plan_id: selectedPlan.id,
        billing_interval: interval,
        periods,
        currency,
        amount: Number(amount),
        method,
        reference: reference.trim(),
        note: note.trim() || undefined,
        plan_change_confirmed: confirmPlanChange,
      });
      setReference("");
      setNote("");
      setNeedsPlanChangeConfirm("");
      apply(next, "Payment recorded.");
    } catch (err) {
      const message = apiErrorMessage(err, "Could not record the payment.");
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409 && message.startsWith("Changing plan now")) {
        setNeedsPlanChangeConfirm(message);
      } else {
        setError(message);
      }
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
      apply(await voidCompanyPayment(adminId, voidId, voidReason.trim()), "Payment voided.");
      setVoidId(null);
      setVoidReason("");
    } catch (err) {
      setError(apiErrorMessage(err, "Could not void the payment."));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-sm text-gray-500">Loading subscription...</p>;
  if (!data) return <p className="text-sm text-red-600">{error || "Subscription not available."}</p>;

  const sub = data.subscription;
  const badge = STATE_LABEL[sub.state] ?? STATE_LABEL.legacy;
  const latestLiveId = data.payments.find((p) => !p.voided)?.id;

  return (
    <div className="flex flex-col gap-5 text-sm">
      {/* STATUS */}
      <section className="rounded-md border border-gray-200 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold text-gray-800">{companyName}</h3>
          <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${badge.className}`}>
            {badge.label}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          <dt className="text-gray-500">Plan</dt>
          <dd className="text-gray-800">{sub.plan?.name ?? "-"}</dd>
          <dt className="text-gray-500">{sub.state === "trial" ? "Trial ends" : "Paid until"}</dt>
          <dd className="text-gray-800">{formatDate(sub.ends_at)}</dd>
          {sub.state === "grace" && (
            <>
              <dt className="text-gray-500">Read-only from</dt>
              <dd className="text-gray-800">{formatDate(sub.grace_ends_at)}</dd>
            </>
          )}
          {sub.plan && (
            <>
              <dt className="text-gray-500">Limits</dt>
              <dd className="text-gray-800">
                {sub.plan.max_users} users, {sub.plan.max_branches} branches
              </dd>
            </>
          )}
        </dl>
        {sub.state === "legacy" && (
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
            <span className="text-xs text-gray-500">
              This company has no plan and is not restricted. Starting a trial or recording a payment puts it on a plan.
            </span>
            <button type="button" className={buttonClass} disabled={busy} onClick={handleStartTrial}>
              Start trial
            </button>
          </div>
        )}
      </section>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}
      {notice && <p className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-green-700">{notice}</p>}

      {/* RECORD PAYMENT */}
      <section className="rounded-md border border-gray-200 p-3">
        <h3 className="mb-3 font-semibold text-gray-800">Record payment</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className={labelClass} htmlFor="sub-plan">Plan</label>
            <select
              id="sub-plan"
              className={inputClass}
              value={planId}
              disabled={busy}
              onChange={(e) => {
                setPlanId(e.target.value ? Number(e.target.value) : "");
                setNeedsPlanChangeConfirm("");
              }}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.max_users} users, {p.max_branches} branches)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="sub-interval">Billing</label>
            <select
              id="sub-interval"
              className={inputClass}
              value={interval}
              disabled={busy}
              onChange={(e) => setInterval(e.target.value as BillingInterval)}
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="sub-periods">
              {interval === "yearly" ? "Years" : "Months"}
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
          <div>
            <label className={labelClass} htmlFor="sub-currency">Currency</label>
            <select
              id="sub-currency"
              className={inputClass}
              value={currency}
              disabled={busy}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {!currencies.includes(currency) && <option value="">Select</option>}
              {currencies.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="sub-amount">Amount received</label>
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
            {listTotal !== null && (
              <p className="mt-1 text-[11px] text-gray-500">List price {formatMoney(listTotal, currency)}</p>
            )}
          </div>
          <div>
            <label className={labelClass} htmlFor="sub-method">Method</label>
            <select
              id="sub-method"
              className={inputClass}
              value={method}
              disabled={busy}
              onChange={(e) => setMethod(e.target.value)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="sub-reference">Reference / UTR</label>
            <input
              id="sub-reference"
              className={inputClass}
              value={reference}
              maxLength={120}
              disabled={busy}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>
          <div className="col-span-2">
            <label className={labelClass} htmlFor="sub-note">Note (optional)</label>
            <input
              id="sub-note"
              className={inputClass}
              value={note}
              maxLength={500}
              disabled={busy}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        {needsPlanChangeConfirm ? (
          <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-800">
            <p className="mb-2">{needsPlanChangeConfirm}</p>
            <div className="flex gap-2">
              <button type="button" className={buttonClass} disabled={busy} onClick={() => handleRecordPayment(true)}>
                Change plan and record
              </button>
              <button
                type="button"
                className="rounded-md bg-gray-200 px-4 py-2 text-sm font-semibold text-gray-700"
                disabled={busy}
                onClick={() => setNeedsPlanChangeConfirm("")}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex justify-end">
            <button type="button" className={buttonClass} disabled={busy} onClick={() => handleRecordPayment(false)}>
              {busy ? "Saving..." : "Record payment"}
            </button>
          </div>
        )}
      </section>

      {/* HISTORY */}
      <section className="rounded-md border border-gray-200 p-3">
        <h3 className="mb-2 font-semibold text-gray-800">Payment history</h3>
        {data.payments.length === 0 ? (
          <p className="text-xs text-gray-500">No payments recorded.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100">
            {data.payments.map((p) => (
              <li key={p.id} className={`py-2 ${p.voided ? "opacity-60" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-semibold ${p.voided ? "line-through" : ""}`}>
                    {formatMoney(p.amount, p.currency)}
                  </span>
                  <span className="text-xs text-gray-500">{formatDate(p.created_at)}</span>
                </div>
                <div className="text-xs text-gray-600">
                  {p.plan_name}, {p.periods} {p.billing_interval === "yearly" ? "year(s)" : "month(s)"}:{" "}
                  {formatDate(p.period_start)} to {formatDate(p.period_end)}
                </div>
                <div className="text-xs text-gray-500">
                  {p.method.replace("_", " ")} · {p.reference}
                  {p.recorded_by_name ? ` · by ${p.recorded_by_name}` : ""}
                </div>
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
                    <input
                      className={inputClass}
                      placeholder="Reason"
                      value={voidReason}
                      maxLength={300}
                      disabled={busy}
                      onChange={(e) => setVoidReason(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        disabled={busy}
                        onClick={handleVoid}
                      >
                        Void payment
                      </button>
                      <button
                        type="button"
                        className="rounded-md bg-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700"
                        disabled={busy}
                        onClick={() => setVoidId(null)}
                      >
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
