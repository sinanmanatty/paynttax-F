import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CalendarClock,
  Check,
  Clock,
  Download,
  Mail,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import {
  apiErrorMessage,
  cancelPlanRequest,
  createPlanRequest,
  formatDate,
  formatMoney,
  getActivePlans,
  getBillingOverview,
  type BillingInterval,
  type BillingOverview,
  type LimitUsage,
  type Plan,
  type PlanRequest,
  type SubscriptionStateName,
} from "../../services/subscriptionService";

// Only used to draw the trial progress bar.
const TRIAL_LENGTH_DAYS = 14;

const STATE_BADGE: Record<SubscriptionStateName, { label: string; cls: string }> = {
  legacy: { label: "Active", cls: "bg-green-100 text-green-800 ring-green-200" },
  trial: { label: "Free trial", cls: "bg-blue-100 text-blue-800 ring-blue-200" },
  active: { label: "Active", cls: "bg-green-100 text-green-800 ring-green-200" },
  grace: { label: "Renewal due", cls: "bg-amber-100 text-amber-800 ring-amber-200" },
  expired: { label: "Read-only", cls: "bg-red-100 text-red-800 ring-red-200" },
};

const dayText = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;
const limitText = (value: number | null) => (value === null || value === undefined ? "Unlimited" : String(value));

function UsageTile({ icon: Icon, label, usage, trial }: { icon: typeof Users; label: string; usage: LimitUsage; trial: boolean }) {
  const unlimited = usage.allowed === null || usage.allowed === undefined;
  const pct = unlimited || !usage.allowed ? 0 : Math.min(100, Math.round((usage.used / usage.allowed) * 100));
  const excluded = usage.allowed === 0;
  const full = !unlimited && !excluded && usage.used >= (usage.allowed ?? 0);
  // On trial the cap is by design, not a problem: keep it calm.
  const alarm = full && !trial;
  const near = !unlimited && !full && pct >= 80;
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase text-gray-500">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#0146AD]">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-1 text-2xl font-bold text-gray-900">
        {usage.used}
        <span className="text-base font-medium text-gray-400"> / {limitText(usage.allowed)}</span>
      </p>
      {unlimited ? (
        <p className="mt-2 text-xs text-gray-500">No limit on your plan</p>
      ) : excluded ? (
        <p className="mt-2 text-xs text-gray-500">Not included in the free trial</p>
      ) : (
        <>
          <div className="mt-2 h-1.5 rounded-full bg-gray-100">
            <div
              className={`h-1.5 rounded-full ${alarm ? "bg-red-500" : near ? "bg-amber-500" : "bg-[#0146AD]"}`}
              style={{ width: `${Math.max(pct, usage.used ? 4 : 0)}%` }}
            />
          </div>
          <p className={`mt-1.5 text-xs ${alarm ? "font-semibold text-red-600" : "text-gray-500"}`}>
            {full
              ? trial
                ? `Free trial includes ${usage.allowed}. Choose a plan for more.`
                : "Limit reached. Upgrade to add more."
              : `${(usage.allowed ?? 0) - usage.used} remaining`}
          </p>
        </>
      )}
    </div>
  );
}

type RequestDraft = { plan: Plan; interval: BillingInterval };

/** Company admin: current plan, limits used, available plans, payments and who to pay. */
export default function BillingPage() {
  const [data, setData] = useState<BillingOverview | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [interval, setBillingInterval] = useState<BillingInterval>("yearly");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<RequestDraft | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const load = () =>
    getBillingOverview()
      .then((overview) => {
        setData(overview);
        const preferred = overview.pending_request?.billing_interval ?? overview.subscription.billing_interval;
        if (preferred) setBillingInterval(preferred);
      })
      .catch((err) => setError(apiErrorMessage(err, "Could not load your plan.")));

  useEffect(() => {
    load();
    // Plans are extra information: the page still works without them.
    getActivePlans().then(setPlans).catch(() => setPlans([]));
  }, []);

  const pending: PlanRequest | null = data?.pending_request ?? null;

  const openRequest = (plan: Plan, value: BillingInterval) => {
    setDraft({ plan, interval: value });
    setNote(pending && pending.plan_id === plan.id ? pending.note ?? "" : "");
    setFormError("");
  };

  const sendRequest = async () => {
    if (!draft) return;
    try {
      setBusy(true);
      setFormError("");
      const res = await createPlanRequest({
        plan_id: draft.plan.id,
        billing_interval: draft.interval,
        note: note.trim() || undefined,
      });
      setDraft(null);
      setNotice(res.message);
      await load();
    } catch (err) {
      setFormError(apiErrorMessage(err, "Could not send the request."));
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    if (!pending) return;
    try {
      setBusy(true);
      await cancelPlanRequest(pending.id);
      setNotice("Request cancelled.");
      await load();
    } catch (err) {
      setNotice(apiErrorMessage(err, "Could not cancel the request."));
    } finally {
      setBusy(false);
    }
  };

  const scrollToPlans = () => document.getElementById("available-plans")?.scrollIntoView({ behavior: "smooth" });

  const currency = data?.billing.currency ?? null;
  const sellable = useMemo(
    () =>
      plans
        .filter((p) => p.is_sellable && p.prices.some((pr) => pr.currency === currency))
        .sort((a, b) => a.sort_order - b.sort_order),
    [plans, currency],
  );

  const body = () => {
    if (error) return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;
    if (!data) {
      return (
        <div className="space-y-3" aria-busy="true">
          <div className="h-40 animate-pulse rounded-xl bg-white" />
          <div className="grid gap-3 md:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-white" />)}
          </div>
        </div>
      );
    }

    const sub = data.subscription;
    const badge = STATE_BADGE[sub.state];
    const days = Math.max(0, sub.days_left ?? 0);
    const payments = data.payments.filter((p) => !p.voided);
    const isTrial = sub.state === "trial";
    const trialPct = Math.min(100, Math.max(4, ((TRIAL_LENGTH_DAYS - days) / TRIAL_LENGTH_DAYS) * 100));
    const tax = data.billing.tax_label ? `${data.billing.tax_label} ${data.billing.tax_rate}%` : null;

    let dateLabel = "";
    let dateValue = "";
    if (isTrial) [dateLabel, dateValue] = ["Trial ends", formatDate(sub.ends_at)];
    else if (sub.state === "active") [dateLabel, dateValue] = ["Next renewal", formatDate(sub.ends_at)];
    else if (sub.state === "grace") [dateLabel, dateValue] = ["Read-only from", formatDate(sub.grace_ends_at)];
    else if (sub.state === "expired") [dateLabel, dateValue] = ["Ended on", formatDate(sub.ends_at)];

    return (
      <div className="space-y-4">
        {/* Plan summary */}
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-[#0146AD] to-blue-500 text-white">
                {isTrial ? <Sparkles className="h-6 w-6" aria-hidden="true" /> : <ShieldCheck className="h-6 w-6" aria-hidden="true" />}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-gray-900">
                    {sub.plan?.name ?? (sub.state === "legacy" ? "Standard" : "No plan")}
                  </h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${badge.cls}`}>{badge.label}</span>
                </div>
                <p className="mt-0.5 text-sm text-gray-500">
                  {isTrial
                    ? "Every module is open. The trial uses your built-in branch, warehouse and stock location."
                    : sub.billing_interval
                      ? `Billed ${sub.billing_interval} in ${currency ?? "-"}${tax ? ` + ${tax}` : ""}`
                      : `Billed in ${currency ?? "-"}${tax ? ` + ${tax}` : ""}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              {dateLabel && (
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-5 w-5 text-gray-400" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-gray-500">{dateLabel}</p>
                    <p className="text-sm font-semibold text-gray-900">{dateValue}</p>
                  </div>
                </div>
              )}
              {sub.days_left !== null && sub.state !== "expired" && (
                <div>
                  <p className="text-xs text-gray-500">{sub.state === "grace" ? "Grace left" : "Days left"}</p>
                  <p className="text-sm font-semibold text-gray-900">{dayText(days)}</p>
                </div>
              )}
              {(() => {
                const current = sellable.find((p) => p.id === sub.plan?.id);
                const renew = (sub.state === "grace" || sub.state === "expired") && current;
                return (
                  <button
                    type="button"
                    onClick={() => (renew ? openRequest(current, sub.billing_interval ?? interval) : scrollToPlans())}
                    className="rounded-lg bg-[#0146AD] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    {isTrial ? "Choose a plan" : renew ? "Renew now" : "Upgrade"}
                  </button>
                );
              })()}
            </div>
          </div>
          {isTrial && (
            <div className="border-t border-gray-100 bg-blue-50/50 px-5 py-3">
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 rounded-full bg-white ring-1 ring-blue-100">
                  <div className="h-2 rounded-full bg-[#0146AD]" style={{ width: `${trialPct}%` }} />
                </div>
                <span className="shrink-0 text-xs font-medium text-gray-600">
                  Day {Math.min(TRIAL_LENGTH_DAYS, TRIAL_LENGTH_DAYS - days + 1)} of {TRIAL_LENGTH_DAYS}
                </span>
              </div>
            </div>
          )}
        </section>

        {notice && (
          <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-800" role="status">
            <span>{notice}</span>
            <button type="button" aria-label="Close" onClick={() => setNotice("")} className="text-green-700 hover:text-green-900">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {pending && (
          <section className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex-1 text-sm">
              <p className="font-semibold text-gray-900">
                Request pending: {pending.plan_name} ({pending.billing_interval})
                {pending.quote?.total_amount != null && ` · ${formatMoney(pending.quote.total_amount, pending.quote.currency)} incl. tax`}
              </p>
              <p className="text-gray-600">
                Sent on {formatDate(pending.updated_at)}. {data.contact?.name ?? "Your account manager"} will contact you to
                complete the payment; the plan starts as soon as it is recorded.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={withdraw}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
            >
              Cancel request
            </button>
          </section>
        )}

        {/* Usage */}
        <div className="grid gap-3 md:grid-cols-3">
          <UsageTile icon={Users} label="Users" usage={data.usage.users} trial={isTrial} />
          <UsageTile icon={Building2} label="Branches" usage={data.usage.branches} trial={isTrial} />
          <UsageTile icon={Warehouse} label="Warehouses" usage={data.usage.warehouses} trial={isTrial} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {/* Available plans */}
          <section id="available-plans" className="scroll-mt-4 rounded-xl border border-gray-200 bg-white lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">Available plans</h3>
                <p className="text-xs text-gray-500">
                  Prices in {currency ?? "-"}{tax ? `, excluding ${tax}` : ""}.
                </p>
              </div>
              <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-sm" role="group" aria-label="Billing period">
                {(["monthly", "yearly"] as BillingInterval[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={interval === value}
                    onClick={() => setBillingInterval(value)}
                    className={`rounded-md px-3 py-1 font-medium capitalize ${
                      interval === value ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            {sellable.length === 0 ? (
              <p className="px-5 py-6 text-sm text-gray-500">Contact your account manager for plan prices.</p>
            ) : (
              <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
                {sellable.map((plan) => {
                  const price = plan.prices.find((p) => p.currency === currency && p.billing_interval === interval);
                  const current = !isTrial && sub.plan?.id === plan.id;
                  const requested = pending?.plan_id === plan.id && pending.billing_interval === interval;
                  return (
                    <div
                      key={plan.id}
                      className={`flex flex-col rounded-xl border p-4 ${current ? "border-[#0146AD] ring-1 ring-[#0146AD]" : "border-gray-200"}`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-gray-900">{plan.name}</p>
                        {current && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-800">Current</span>}
                      </div>
                      <p className="mt-2 text-xl font-bold text-gray-900">
                        {price ? formatMoney(price.amount, price.currency) : "On request"}
                        {price && <span className="text-xs font-medium text-gray-500"> / {interval === "yearly" ? "year" : "month"}</span>}
                      </p>
                      <ul className="mt-3 flex-1 space-y-1.5 text-sm text-gray-600">
                        <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 text-green-600" aria-hidden="true" />{plan.max_users} users</li>
                        <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 text-green-600" aria-hidden="true" />{plan.max_branches} {plan.max_branches === 1 ? "branch" : "branches"}</li>
                        <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 text-green-600" aria-hidden="true" />{limitText(plan.max_warehouses)} warehouses</li>
                      </ul>
                      {price && (
                        <button
                          type="button"
                          disabled={requested}
                          onClick={() => openRequest(plan, interval)}
                          className={`mt-4 rounded-lg px-3 py-2 text-center text-sm font-semibold disabled:cursor-default ${
                            requested
                              ? "bg-amber-100 text-amber-800"
                              : current
                                ? "border border-gray-300 text-gray-700 hover:bg-gray-50"
                                : "bg-[#0146AD] text-white hover:bg-blue-800"
                          }`}
                        >
                          {requested ? "Requested" : current ? "Renew" : "Request this plan"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Account manager */}
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-gray-900">Your account manager</h3>
            <p className="mt-1 text-xs text-gray-500">Plan changes, renewals and invoices are handled by:</p>
            {data.contact ? (
              <div className="mt-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-[#0146AD]">
                    {data.contact.name.slice(0, 1).toUpperCase()}
                  </span>
                  <p className="font-semibold text-gray-900">{data.contact.name}</p>
                </div>
                <div className="mt-4 space-y-2 text-sm">
                  {data.contact.email && (
                    <a className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-gray-700 hover:bg-gray-50" href={`mailto:${data.contact.email}`}>
                      <Mail className="h-4 w-4 text-gray-400" aria-hidden="true" /> {data.contact.email}
                    </a>
                  )}
                  {data.contact.phone && (
                    <a className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-gray-700 hover:bg-gray-50" href={`tel:${data.contact.phone.replace(/\s/g, "")}`}>
                      <Phone className="h-4 w-4 text-gray-400" aria-hidden="true" /> {data.contact.phone}
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-gray-500">Contact PAYNTTAX support.</p>
            )}
            <div className="mt-5 rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
              <p className="font-semibold text-gray-700">Your data is safe</p>
              <p className="mt-0.5">If a plan ends, the account turns read-only. Nothing is deleted, and you can still view, print and export.</p>
            </div>
          </section>
        </div>

        {/* Payment history */}
        <section className="rounded-xl border border-gray-200 bg-white">
          <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-3">
            <Receipt className="h-4 w-4 text-gray-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-gray-900">Payment history</h3>
          </div>
          {payments.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-10 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                <Download className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-medium text-gray-700">No payments yet</p>
              <p className="text-xs text-gray-500">Payments recorded by your account manager will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Paid on</th>
                    <th className="px-5 py-2.5 font-semibold">Plan</th>
                    <th className="px-5 py-2.5 font-semibold">Period</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Amount</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Tax</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Total</th>
                    <th className="px-5 py-2.5 font-semibold">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-5 py-2.5">{formatDate(p.paid_on ?? p.created_at)}</td>
                      <td className="px-5 py-2.5">
                        <span className="font-medium text-gray-900">{p.plan_name}</span>
                        <span className="text-gray-500"> · {p.periods} × {p.billing_interval}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-gray-600">{formatDate(p.period_start)} – {formatDate(p.period_end)}</td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right">{formatMoney(p.amount, p.currency)}</td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right text-gray-600">
                        {p.tax_amount ? `${formatMoney(p.tax_amount, p.currency)}${p.tax_label ? ` (${p.tax_label} ${p.tax_rate}%)` : ""}` : "-"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right font-semibold">{formatMoney(p.total_amount, p.currency)}</td>
                      <td className="px-5 py-2.5 text-gray-600">{p.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="settings" label="Plan & Billing" />
        <div>
          <h1 className="text-lg font-bold text-gray-900">Plan &amp; Billing</h1>
          <p className="text-xs text-gray-500">Your subscription, usage and payments.</p>
        </div>
        {body()}
      </div>

      {draft && data && (() => {
        const price = draft.plan.prices.find((p) => p.currency === currency && p.billing_interval === draft.interval);
        const rate = data.billing.tax_rate ?? 0;
        const taxAmount = price ? Math.round(price.amount * rate) / 100 : 0;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="req-title">
            <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <h2 id="req-title" className="text-base font-bold text-gray-900">Request {draft.plan.name} plan</h2>
                <button type="button" aria-label="Close" onClick={() => setDraft(null)} className="rounded p-1 text-gray-500 hover:bg-gray-100">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-4 px-5 py-4 text-sm">
                <div className="inline-flex rounded-lg bg-gray-100 p-0.5" role="group" aria-label="Billing period">
                  {(["monthly", "yearly"] as BillingInterval[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={draft.interval === value}
                      onClick={() => setDraft({ ...draft, interval: value })}
                      className={`rounded-md px-3 py-1 font-medium capitalize ${draft.interval === value ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                {price ? (
                  <dl className="grid grid-cols-2 gap-y-1.5 rounded-lg bg-gray-50 p-3">
                    <dt className="text-gray-500">Plan price</dt>
                    <dd className="text-right">{formatMoney(price.amount, price.currency)}</dd>
                    <dt className="text-gray-500">{data.billing.tax_label ?? "Tax"} {rate}%</dt>
                    <dd className="text-right">{formatMoney(taxAmount, price.currency)}</dd>
                    <dt className="border-t border-gray-200 pt-1.5 font-semibold text-gray-900">Total per {draft.interval === "yearly" ? "year" : "month"}</dt>
                    <dd className="border-t border-gray-200 pt-1.5 text-right font-semibold text-gray-900">
                      {formatMoney(price.amount + taxAmount, price.currency)}
                    </dd>
                  </dl>
                ) : (
                  <p className="rounded-lg bg-amber-50 p-3 text-amber-800">No {draft.interval} price for this plan. Try the other period.</p>
                )}
                <div>
                  <label htmlFor="req-note" className="text-xs font-semibold uppercase text-gray-500">Note (optional)</label>
                  <textarea
                    id="req-note"
                    rows={3}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Preferred payment method, best time to call, extra users needed..."
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#0146AD] focus:outline-none focus:ring-1 focus:ring-[#0146AD]"
                  />
                </div>
                <p className="text-xs text-gray-500">
                  {data.contact?.name ?? "Your account manager"} gets your request and contacts you to complete the payment.
                  Nothing is charged now.
                </p>
                {pending && pending.plan_id !== draft.plan.id && (
                  <p className="text-xs text-amber-700">This replaces your pending request for {pending.plan_name}.</p>
                )}
                {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700" role="alert">{formError}</p>}
              </div>
              <div className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">
                <button type="button" onClick={() => setDraft(null)} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || !price}
                  onClick={sendRequest}
                  className="rounded-lg bg-[#0146AD] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {busy ? "Sending..." : "Send request"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </Layout>
  );
}
