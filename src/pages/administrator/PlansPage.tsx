import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import PlanOffersSection from "../../components/subscription/PlanOffersSection";
import TaxRatesSection from "../../components/subscription/TaxRatesSection";
import {
  apiErrorMessage,
  createPlan,
  createPlanOffer,
  formatDate,
  formatMoney,
  getAllPlans,
  removePlanOffer,
  updatePlan,
  updatePlanOffer,
  type BillingInterval,
  type OfferDiscountType,
  type OfferEligibility,
  type Plan,
  type PlanOffer,
  type PlanOfferInput,
  type PlanPrice,
} from "../../services/subscriptionService";

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#0146AD] focus:outline-none disabled:bg-gray-100";
const labelClass = "mb-1 block text-xs font-semibold text-gray-600";

type PriceRow = {
  currency: string;
  monthly: string;
  yearly: string;
  monthlyOffer?: number | null;
  yearlyOffer?: number | null;
};

type OfferFormState = {
  enabled: boolean;
  existingId: number | null;
  name: string;
  badge_text: string;
  billing_interval: string;
  currency: string;
  discount_type: OfferDiscountType;
  discount_value: string;
  eligibility: OfferEligibility;
  duration_mode: "days" | "dates";
  duration_days: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
};

type FormState = {
  code: string;
  name: string;
  description: string;
  max_users: string;
  max_branches: string;
  max_warehouses: string;
  sort_order: string;
  is_active: boolean;
  prices: PriceRow[];
  offer: OfferFormState;
};

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function emptyOfferForm(enabled = false): OfferFormState {
  const now = new Date();
  now.setSeconds(0, 0);
  const end = new Date(now.getTime() + 14 * 86400_000);
  return {
    enabled,
    existingId: null,
    name: "",
    badge_text: "",
    billing_interval: "",
    currency: "",
    discount_type: "percentage",
    discount_value: "",
    eligibility: "all",
    duration_mode: "days",
    duration_days: "14",
    starts_at: toLocalInput(now.toISOString()),
    ends_at: toLocalInput(end.toISOString()),
    is_active: true,
  };
}

function offerToForm(offer?: PlanOffer | null, forceEnable = false): OfferFormState {
  if (!offer) return emptyOfferForm(forceEnable);
  const diffDays = Math.max(
    1,
    Math.round((new Date(offer.ends_at).getTime() - new Date(offer.starts_at).getTime()) / 86400_000),
  );
  return {
    enabled: true,
    existingId: offer.id,
    name: offer.name,
    badge_text: offer.badge_text ?? "",
    billing_interval: offer.billing_interval ?? "",
    currency: offer.currency ?? "",
    discount_type: offer.discount_type,
    discount_value: String(offer.discount_value),
    eligibility: offer.eligibility,
    duration_mode: "dates",
    duration_days: String(diffDays),
    starts_at: toLocalInput(offer.starts_at),
    ends_at: toLocalInput(offer.ends_at),
    is_active: offer.is_active,
  };
}

const EMPTY_FORM: FormState = {
  code: "",
  name: "",
  description: "",
  max_users: "1",
  max_branches: "1",
  max_warehouses: "",
  sort_order: "0",
  is_active: true,
  prices: [
    { currency: "INR", monthly: "", yearly: "" },
    { currency: "AED", monthly: "", yearly: "" },
    { currency: "SAR", monthly: "", yearly: "" },
  ],
  offer: emptyOfferForm(false),
};

function toForm(plan: Plan, forceOfferOpen = false): FormState {
  const byCurrency = new Map<string, PriceRow>();
  for (const price of plan.prices) {
    const row = byCurrency.get(price.currency) ?? { currency: price.currency, monthly: "", yearly: "" };
    row[price.billing_interval] = String(price.amount);
    if (price.billing_interval === "monthly") row.monthlyOffer = price.offer_amount ?? null;
    if (price.billing_interval === "yearly") row.yearlyOffer = price.offer_amount ?? null;
    byCurrency.set(price.currency, row);
  }
  const existingOffer = plan.plan_offers?.[0] ?? null;
  return {
    code: plan.code,
    name: plan.name,
    description: plan.description ?? "",
    max_users: String(plan.max_users),
    max_branches: String(plan.max_branches),
    max_warehouses: plan.max_warehouses === null ? "" : String(plan.max_warehouses),
    sort_order: String(plan.sort_order),
    is_active: plan.is_active,
    prices: Array.from(byCurrency.values()),
    offer: offerToForm(existingOffer, forceOfferOpen),
  };
}

function toPrices(rows: PriceRow[], required = true): PlanPrice[] | string {
  const prices: PlanPrice[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const currency = row.currency.trim().toUpperCase();
    if (!currency && !row.monthly && !row.yearly) continue;
    if (!/^[A-Z]{3}$/.test(currency)) return "Each currency must be a 3-letter code, e.g. INR.";
    if (seen.has(currency)) return `${currency} is listed twice.`;
    seen.add(currency);
    for (const interval of ["monthly", "yearly"] as BillingInterval[]) {
      const value = row[interval].trim();
      if (!value) continue;
      const amount = Number(value);
      if (!(amount > 0)) return `${currency} ${interval} price must be greater than zero.`;
      prices.push({ currency, billing_interval: interval, amount });
    }
  }
  if (prices.length === 0 && required) return "Add at least one price.";
  return prices;
}

function buildOfferPayload(offer: OfferFormState, planId?: number): Omit<PlanOfferInput, "plan_id"> & { plan_id?: number } | string {
  const name = offer.name.trim();
  if (!name) return "Offer name is required.";
  const discountValue = Number(offer.discount_value);
  if (!(discountValue > 0)) return "Offer discount value must be greater than zero.";
  if (offer.discount_type === "percentage" && discountValue >= 100) {
    return "Percentage discount must be less than 100%.";
  }
  const currency = offer.currency.trim().toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) {
    return "Offer currency must be a 3-letter ISO code, or blank for all currencies.";
  }
  if (offer.discount_type === "flat" && !currency) {
    return "Currency is required for flat-amount offers.";
  }

  const base: Omit<PlanOfferInput, "plan_id"> & { plan_id?: number } = {
    name,
    badge_text: offer.badge_text.trim() || null,
    plan_id: planId,
    billing_interval: (offer.billing_interval as BillingInterval) || null,
    currency: currency || null,
    discount_type: offer.discount_type,
    discount_value: discountValue,
    eligibility: offer.eligibility,
    is_active: offer.is_active,
  };

  if (offer.duration_mode === "days") {
    const days = Math.floor(Number(offer.duration_days));
    if (!(days >= 1 && days <= 3650)) return "Offer duration must be between 1 and 3650 days.";
    return { ...base, duration_days: days, starts_at: null, ends_at: null };
  }

  const start = new Date(offer.starts_at);
  const end = new Date(offer.ends_at);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return "Offer end date/time must be after start date/time.";
  }
  return { ...base, duration_days: null, starts_at: start.toISOString(), ends_at: end.toISOString() };
}

/** Administrator: plan catalogue (names, limits, prices, and per-plan offers). */
export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState<Plan | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // The offer waiting for "Remove offer" to be confirmed (and its plan's name).
  const [offerToRemove, setOfferToRemove] = useState<{ offer: PlanOffer; planName: string } | null>(null);

  const load = () =>
    getAllPlans()
      .then((rows) => {
        setPlans(rows);
        setLoadError("");
      })
      .catch((err) => setLoadError(apiErrorMessage(err, "Could not load plans.")));

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, offer: emptyOfferForm(false) });
    setFormError("");
    setOpen(true);
  };

  const openEdit = (plan: Plan, forceOfferOpen = false) => {
    setEditing(plan);
    setForm(toForm(plan, forceOfferOpen));
    setFormError("");
    setOpen(true);
  };

  // Runs only after the confirmation popup's "Yes".
  const handleCardRemoveOffer = async () => {
    if (!offerToRemove || saving) return;
    setSaving(true);
    setLoadError("");
    try {
      await removePlanOffer(offerToRemove.offer.id);
      setOfferToRemove(null);
      await load();
    } catch (err) {
      setOfferToRemove(null);
      setLoadError(apiErrorMessage(err, "Could not remove the offer."));
    } finally {
      setSaving(false);
    }
  };

  const setPrice = (index: number, key: keyof PriceRow, value: string) =>
    setForm((f) => ({ ...f, prices: f.prices.map((row, i) => (i === index ? { ...row, [key]: value } : row)) }));

  const setOffer = (patch: Partial<OfferFormState>) =>
    setForm((f) => ({ ...f, offer: { ...f.offer, ...patch } }));

  const handleSubmit = async () => {
    if (saving) return;
    // The hidden trial plan is never paid for, so it has no prices.
    const prices = toPrices(form.prices, editing?.is_sellable !== false);
    if (typeof prices === "string") {
      setFormError(prices);
      return;
    }
    const maxUsers = Number(form.max_users);
    const maxBranches = Number(form.max_branches);
    const maxWarehouses = form.max_warehouses.trim() === "" ? null : Number(form.max_warehouses);
    if (maxWarehouses !== null && !(maxWarehouses >= 1)) {
      setFormError("Warehouses must be at least 1, or blank for unlimited.");
      return;
    }
    if (!form.name.trim() || !(maxUsers >= 1) || !(maxBranches >= 1)) {
      setFormError("Name is required; users and branches must be at least 1.");
      return;
    }
    if (!editing && !/^[a-z0-9_-]{2,32}$/.test(form.code)) {
      setFormError("Code: 2-32 lowercase letters, digits, - or _.");
      return;
    }

    const canOffer = editing?.is_sellable !== false;
    const offerPayload = canOffer && form.offer.enabled ? buildOfferPayload(form.offer, editing?.id) : null;
    if (typeof offerPayload === "string") {
      setFormError(offerPayload);
      return;
    }

    const body = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      max_users: Math.floor(maxUsers),
      max_branches: Math.floor(maxBranches),
      max_warehouses: maxWarehouses === null ? null : Math.floor(maxWarehouses),
      is_active: form.is_active,
      sort_order: Math.floor(Number(form.sort_order) || 0),
      prices,
    };
    setSaving(true);
    setFormError("");
    try {
      const savedPlan = editing ? await updatePlan(editing.id, body) : await createPlan({ ...body, code: form.code });
      if (canOffer) {
        if (offerPayload) {
          if (form.offer.existingId) {
            await updatePlanOffer(form.offer.existingId, { ...offerPayload, plan_id: savedPlan.id });
          } else {
            await createPlanOffer({ ...offerPayload, plan_id: savedPlan.id });
          }
        } else if (form.offer.existingId) {
          await removePlanOffer(form.offer.existingId);
        }
      }
      setOpen(false);
      await load();
    } catch (err) {
      setFormError(apiErrorMessage(err, "Could not save the plan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="flex min-h-[calc(100dvh-72px)] flex-col gap-3">
        <Breadcrumb type="A_plan" />
        <MineWhiteBody fillHeight>
          <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-3">
            <div>
              <h1 className="text-base font-semibold text-gray-800">Plans</h1>
              <p className="text-xs text-gray-500">
                Changes apply to a company at its next trial or payment, never to a period already paid.
              </p>
            </div>
            <button
              type="button"
              className="rounded-md bg-[#0146AD] px-4 py-2 text-sm font-semibold text-white"
              onClick={openCreate}
            >
              New plan
            </button>
          </div>

          {loadError && <p className="m-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">{loadError}</p>}

          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => {
              const currentOffer = plan.plan_offers?.[0] ?? null;
              return (
                <div key={plan.id} className="flex flex-col gap-2 rounded-md border border-gray-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-gray-800">{plan.name}</h2>
                      <p className="text-xs text-gray-500">{plan.code}</p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                        plan.is_active
                          ? "border-green-200 bg-green-100 text-green-700"
                          : "border-gray-200 bg-gray-100 text-gray-600"
                      }`}
                    >
                      {!plan.is_sellable ? "Trial" : plan.is_active ? "Active" : "Hidden"}
                    </span>
                  </div>
                  {plan.description && <p className="text-xs text-gray-600">{plan.description}</p>}
                  <p className="text-sm text-gray-700">
                    {plan.max_users} users · {plan.max_branches} branches ·{" "}
                    {plan.max_warehouses === null ? "unlimited" : plan.max_warehouses} warehouses
                  </p>
                  {!plan.is_sellable && (
                    <p className="text-xs text-blue-700">Used for every new free trial. Not sold or shown on the website.</p>
                  )}
                  <table className="text-xs">
                    <thead>
                      <tr className="text-left text-gray-500">
                        <th className="font-medium">Currency</th>
                        <th className="font-medium">Monthly</th>
                        <th className="font-medium">Yearly</th>
                      </tr>
                    </thead>
                    <tbody>
                      {toForm(plan).prices.map((row) => (
                        <tr key={row.currency}>
                          <td>{row.currency}</td>
                          <td>
                            {row.monthlyOffer ? (
                              <span>
                                <span className="font-semibold text-emerald-700">
                                  {formatMoney(row.monthlyOffer, row.currency)}
                                </span>{" "}
                                <span className="text-gray-400 line-through">
                                  {formatMoney(Number(row.monthly), row.currency)}
                                </span>
                              </span>
                            ) : row.monthly ? (
                              formatMoney(Number(row.monthly), row.currency)
                            ) : (
                              "-"
                            )}
                          </td>
                          <td>
                            {row.yearlyOffer ? (
                              <span>
                                <span className="font-semibold text-emerald-700">
                                  {formatMoney(row.yearlyOffer, row.currency)}
                                </span>{" "}
                                <span className="text-gray-400 line-through">
                                  {formatMoney(Number(row.yearly), row.currency)}
                                </span>
                              </span>
                            ) : row.yearly ? (
                              formatMoney(Number(row.yearly), row.currency)
                            ) : (
                              "-"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {currentOffer && (
                    <div className="mt-1 flex items-start justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-emerald-900">
                          {currentOffer.name}
                          {currentOffer.badge_text ? ` (${currentOffer.badge_text})` : ""}
                        </p>
                        <p className="text-[11px] text-emerald-800">
                          {currentOffer.discount_type === "percentage"
                            ? `${currentOffer.discount_value}% off`
                            : `${formatMoney(currentOffer.discount_value, currentOffer.currency ?? "")} off`}
                          {currentOffer.billing_interval ? ` · ${currentOffer.billing_interval}` : ""}
                          {currentOffer.eligibility === "first_purchase" ? " · 1st purchase" : ""}
                          {` · ends ${formatDate(currentOffer.ends_at)}`}
                          {currentOffer.status !== "active" ? ` (${currentOffer.status})` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        className="shrink-0 font-semibold text-red-600 hover:underline disabled:opacity-40"
                        onClick={() => setOfferToRemove({ offer: currentOffer, planName: plan.name })}
                      >
                        Remove offer
                      </button>
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-end gap-3 pt-1">
                    {plan.is_sellable && !currentOffer && (
                      <button
                        type="button"
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                        onClick={() => openEdit(plan, true)}
                      >
                        + Add offer
                      </button>
                    )}
                    <button
                      type="button"
                      className="text-sm font-semibold text-[#0146AD] hover:underline"
                      onClick={() => openEdit(plan)}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              );
            })}
            {plans.length === 0 && !loadError && <p className="text-sm text-gray-500">No plans yet.</p>}
          </div>

          <PlanOffersSection plans={plans} onChanged={load} />

          <DeleteConfirmPopup
            open={offerToRemove !== null}
            title="Remove offer"
            message={
              offerToRemove
                ? `Remove the offer "${offerToRemove.offer.name}" from ${offerToRemove.planName}? ` +
                  "New purchases stop getting it. An offer already used by a payment is ended and kept for history instead of deleted."
                : ""
            }
            confirmLoading={saving}
            onClose={() => !saving && setOfferToRemove(null)}
            onConfirm={handleCardRemoveOffer}
          />
          <TaxRatesSection />
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={editing ? `Edit ${editing.name}` : "New plan"}
        submitLabel={saving ? "SAVING..." : editing ? "UPDATE" : "CREATE"}
        submitDisabled={saving}
        onSubmit={handleSubmit}
      >
        <div className="flex flex-col gap-3 text-sm">
          {formError && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</p>}
          <div>
            <label className={labelClass} htmlFor="plan-code">Code</label>
            <input
              id="plan-code"
              className={inputClass}
              value={form.code}
              disabled={!!editing || saving}
              placeholder="e.g. starter"
              onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="plan-name">Name</label>
            <input
              id="plan-name"
              className={inputClass}
              value={form.name}
              disabled={saving}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="plan-description">Description</label>
            <input
              id="plan-description"
              className={inputClass}
              value={form.description}
              maxLength={300}
              disabled={saving}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className={labelClass} htmlFor="plan-users">Users</label>
              <input id="plan-users" type="number" min={1} className={inputClass} value={form.max_users}
                disabled={saving} onChange={(e) => setForm({ ...form, max_users: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="plan-branches">Branches</label>
              <input id="plan-branches" type="number" min={1} className={inputClass} value={form.max_branches}
                disabled={saving} onChange={(e) => setForm({ ...form, max_branches: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="plan-warehouses">Warehouses</label>
              <input id="plan-warehouses" type="number" min={1} className={inputClass} value={form.max_warehouses}
                placeholder="Unlimited" disabled={saving}
                onChange={(e) => setForm({ ...form, max_warehouses: e.target.value })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="plan-order">Order</label>
              <input id="plan-order" type="number" className={inputClass} value={form.sort_order}
                disabled={saving} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.is_active}
              disabled={saving}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Active (can be assigned to companies)
          </label>

          <div>
            <p className={labelClass}>Prices (leave blank to not offer that option)</p>
            <div className="grid grid-cols-[80px_1fr_1fr_auto] items-center gap-2">
              <span className="text-xs text-gray-500">Currency</span>
              <span className="text-xs text-gray-500">Monthly</span>
              <span className="text-xs text-gray-500">Yearly</span>
              <span />
              {form.prices.map((row, index) => (
                <PriceInputs
                  key={index}
                  row={row}
                  disabled={saving}
                  onChange={(key, value) => setPrice(index, key, value)}
                  onRemove={() => setForm((f) => ({ ...f, prices: f.prices.filter((_, i) => i !== index) }))}
                />
              ))}
            </div>
            <button
              type="button"
              className="mt-2 text-xs font-semibold text-[#0146AD] hover:underline"
              disabled={saving}
              onClick={() => setForm((f) => ({ ...f, prices: [...f.prices, { currency: "", monthly: "", yearly: "" }] }))}
            >
              + Add currency
            </button>
          </div>

          {editing?.is_sellable !== false && (
            <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50/70 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                  <input
                    type="checkbox"
                    checked={form.offer.enabled}
                    disabled={saving}
                    onChange={(e) => setOffer({ enabled: e.target.checked })}
                  />
                  Promotional offer on this plan
                </label>
                {form.offer.existingId && form.offer.enabled && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setOffer({ enabled: false })}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Remove offer
                  </button>
                )}
              </div>

              {form.offer.enabled && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelClass} htmlFor="plan-offer-name">Offer name</label>
                      <input
                        id="plan-offer-name"
                        className={inputClass}
                        value={form.offer.name}
                        maxLength={100}
                        disabled={saving}
                        placeholder="e.g. Launch Offer"
                        onChange={(e) => setOffer({ name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="plan-offer-badge">Badge (optional)</label>
                      <input
                        id="plan-offer-badge"
                        className={inputClass}
                        value={form.offer.badge_text}
                        maxLength={40}
                        disabled={saving}
                        placeholder="e.g. 20% OFF"
                        onChange={(e) => setOffer({ badge_text: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className={labelClass} htmlFor="plan-offer-type">Discount type</label>
                      <select
                        id="plan-offer-type"
                        className={inputClass}
                        value={form.offer.discount_type}
                        disabled={saving}
                        onChange={(e) => setOffer({ discount_type: e.target.value as OfferDiscountType })}
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="flat">Flat amount</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="plan-offer-value">
                        {form.offer.discount_type === "percentage" ? "Percent (%)" : "Amount"}
                      </label>
                      <input
                        id="plan-offer-value"
                        type="number"
                        min="0.01"
                        step="0.01"
                        className={inputClass}
                        value={form.offer.discount_value}
                        disabled={saving}
                        onChange={(e) => setOffer({ discount_value: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="plan-offer-currency">
                        Currency {form.offer.discount_type === "flat" ? "*" : "(opt.)"}
                      </label>
                      <input
                        id="plan-offer-currency"
                        list="plan-offer-currencies"
                        maxLength={3}
                        className={inputClass}
                        value={form.offer.currency}
                        disabled={saving}
                        placeholder={form.offer.discount_type === "flat" ? "e.g. INR" : "All"}
                        onChange={(e) => setOffer({ currency: e.target.value.toUpperCase() })}
                      />
                      <datalist id="plan-offer-currencies">
                        <option value="INR" />
                        <option value="AED" />
                        <option value="SAR" />
                      </datalist>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelClass} htmlFor="plan-offer-interval">Billing cycle</label>
                      <select
                        id="plan-offer-interval"
                        className={inputClass}
                        value={form.offer.billing_interval}
                        disabled={saving}
                        onChange={(e) => setOffer({ billing_interval: e.target.value })}
                      >
                        <option value="">Monthly &amp; yearly</option>
                        <option value="monthly">Monthly only</option>
                        <option value="yearly">Yearly only</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="plan-offer-eligibility">Eligibility</label>
                      <select
                        id="plan-offer-eligibility"
                        className={inputClass}
                        value={form.offer.eligibility}
                        disabled={saving}
                        onChange={(e) => setOffer({ eligibility: e.target.value as OfferEligibility })}
                      >
                        <option value="all">All purchases</option>
                        <option value="first_purchase">First purchase only</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-600">Offer duration</span>
                      <div className="inline-flex rounded border border-gray-300 bg-white p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setOffer({ duration_mode: "days" })}
                          className={`rounded px-2 py-0.5 font-semibold ${
                            form.offer.duration_mode === "days" ? "bg-[#0146AD] text-white" : "text-gray-600"
                          }`}
                        >
                          For days
                        </button>
                        <button
                          type="button"
                          onClick={() => setOffer({ duration_mode: "dates" })}
                          className={`rounded px-2 py-0.5 font-semibold ${
                            form.offer.duration_mode === "dates" ? "bg-[#0146AD] text-white" : "text-gray-600"
                          }`}
                        >
                          Custom dates
                        </button>
                      </div>
                    </div>

                    {form.offer.duration_mode === "days" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          id="plan-offer-days"
                          aria-label="Offer days"
                          type="number"
                          min={1}
                          max={3650}
                          className="w-28 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-[#0146AD] focus:outline-none"
                          value={form.offer.duration_days}
                          disabled={saving}
                          onChange={(e) => setOffer({ duration_days: e.target.value })}
                        />
                        <span className="text-xs text-gray-600">days from now</span>
                        <div className="flex gap-1">
                          {[7, 14, 30].map((d) => (
                            <button
                              key={d}
                              type="button"
                              disabled={saving}
                              onClick={() => setOffer({ duration_days: String(d) })}
                              className="rounded border border-gray-300 bg-white px-2 py-1 text-[11px] font-semibold text-gray-700 hover:bg-gray-100"
                            >
                              {d}d
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className={labelClass} htmlFor="plan-offer-start">Starts at</label>
                          <input
                            id="plan-offer-start"
                            type="datetime-local"
                            className={inputClass}
                            value={form.offer.starts_at}
                            disabled={saving}
                            onChange={(e) => setOffer({ starts_at: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className={labelClass} htmlFor="plan-offer-end">Ends at</label>
                          <input
                            id="plan-offer-end"
                            type="datetime-local"
                            className={inputClass}
                            value={form.offer.ends_at}
                            disabled={saving}
                            onChange={(e) => setOffer({ ends_at: e.target.value })}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-gray-700">
                    <input
                      type="checkbox"
                      checked={form.offer.is_active}
                      disabled={saving}
                      onChange={(e) => setOffer({ is_active: e.target.checked })}
                    />
                    Offer active (applies automatically during duration)
                  </label>
                </div>
              )}
            </div>
          )}
        </div>
      </RightDrawer>
    </Layout>
  );
}

function PriceInputs({
  row,
  disabled,
  onChange,
  onRemove,
}: {
  row: PriceRow;
  disabled: boolean;
  onChange: (key: keyof PriceRow, value: string) => void;
  onRemove: () => void;
}) {
  return (
    <>
      <input className={inputClass} value={row.currency} maxLength={3} disabled={disabled}
        aria-label="Currency" onChange={(e) => onChange("currency", e.target.value.toUpperCase())} />
      <input className={inputClass} type="number" min={0} step="0.01" value={row.monthly} disabled={disabled}
        aria-label={`${row.currency} monthly price`} onChange={(e) => onChange("monthly", e.target.value)} />
      <input className={inputClass} type="number" min={0} step="0.01" value={row.yearly} disabled={disabled}
        aria-label={`${row.currency} yearly price`} onChange={(e) => onChange("yearly", e.target.value)} />
      <button type="button" className="text-xs text-red-600 hover:underline" disabled={disabled} onClick={onRemove}>
        Remove
      </button>
    </>
  );
}
