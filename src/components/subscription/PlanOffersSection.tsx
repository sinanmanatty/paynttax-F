import { useEffect, useMemo, useState } from "react";
import RightDrawer from "../common/RightDrawer";
import {
  apiErrorMessage,
  createPlanOffer,
  formatDate,
  formatMoney,
  getAllPlanOffers,
  updatePlanOffer,
  type BillingInterval,
  type OfferDiscountType,
  type OfferEligibility,
  type OfferStatus,
  type Plan,
  type PlanOffer,
  type PlanOfferInput,
} from "../../services/subscriptionService";

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#0146AD] focus:outline-none disabled:bg-gray-100";
const labelClass = "mb-1 block text-xs font-semibold text-gray-600";

const STATUS_BADGE: Record<OfferStatus, string> = {
  active: "border-green-200 bg-green-100 text-green-700",
  scheduled: "border-blue-200 bg-blue-100 text-blue-700",
  expired: "border-gray-200 bg-gray-100 text-gray-600",
  paused: "border-amber-200 bg-amber-100 text-amber-800",
};

type FormState = {
  name: string;
  badge_text: string;
  plan_id: string;
  billing_interval: string;
  currency: string;
  discount_type: OfferDiscountType;
  discount_value: string;
  eligibility: OfferEligibility;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
};

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultWindow(): { starts_at: string; ends_at: string } {
  const now = new Date();
  now.setSeconds(0, 0);
  const end = new Date(now.getTime() + 30 * 86400_000);
  return { starts_at: toLocalInput(now.toISOString()), ends_at: toLocalInput(end.toISOString()) };
}

function emptyForm(): FormState {
  const win = defaultWindow();
  return {
    name: "",
    badge_text: "",
    plan_id: "",
    billing_interval: "",
    currency: "",
    discount_type: "percentage",
    discount_value: "",
    eligibility: "all",
    starts_at: win.starts_at,
    ends_at: win.ends_at,
    is_active: true,
  };
}

function toForm(offer: PlanOffer): FormState {
  return {
    name: offer.name,
    badge_text: offer.badge_text ?? "",
    plan_id: offer.plan_id ? String(offer.plan_id) : "",
    billing_interval: offer.billing_interval ?? "",
    currency: offer.currency ?? "",
    discount_type: offer.discount_type,
    discount_value: String(offer.discount_value),
    eligibility: offer.eligibility,
    starts_at: toLocalInput(offer.starts_at),
    ends_at: toLocalInput(offer.ends_at),
    is_active: offer.is_active,
  };
}

/** Administrator: scheduled promotional offers for sellable subscription plans. */
export default function PlanOffersSection({ plans, onChanged }: { plans: Plan[]; onChanged?: () => void }) {
  const [offers, setOffers] = useState<PlanOffer[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PlanOffer | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const sellablePlans = useMemo(() => plans.filter((p) => p.is_sellable), [plans]);

  const load = () =>
    getAllPlanOffers()
      .then((rows) => {
        setOffers(rows);
        setError("");
      })
      .catch((err) => setError(apiErrorMessage(err, "Could not load plan offers.")));

  // Reload with the page's plans: offers can also be changed from a plan card.
  useEffect(() => {
    load();
  }, [plans]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError("");
    setOpen(true);
  };

  const openEdit = (offer: PlanOffer) => {
    setEditing(offer);
    setForm(toForm(offer));
    setFormError("");
    setOpen(true);
  };

  const handleToggleActive = async (offer: PlanOffer) => {
    setSaving(true);
    setError("");
    try {
      await updatePlanOffer(offer.id, { is_active: !offer.is_active });
      await load();
      onChanged?.();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not update the offer."));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (saving) return;
    const name = form.name.trim();
    if (!name) {
      setFormError("Offer name is required.");
      return;
    }
    const discountValue = Number(form.discount_value);
    if (!(discountValue > 0)) {
      setFormError("Discount value must be greater than zero.");
      return;
    }
    if (form.discount_type === "percentage" && discountValue >= 100) {
      setFormError("Percentage discount must be less than 100%.");
      return;
    }
    const currency = form.currency.trim().toUpperCase();
    if (currency && !/^[A-Z]{3}$/.test(currency)) {
      setFormError("Currency must be a 3-letter ISO code, e.g. INR, or blank for all currencies.");
      return;
    }
    if (form.discount_type === "flat" && !currency) {
      setFormError("Currency is required for flat-amount offers.");
      return;
    }
    const startDate = new Date(form.starts_at);
    const endDate = new Date(form.ends_at);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      setFormError("Offer end date/time must be after start date/time.");
      return;
    }

    const payload: PlanOfferInput = {
      name,
      badge_text: form.badge_text.trim() || null,
      plan_id: form.plan_id ? Number(form.plan_id) : null,
      billing_interval: (form.billing_interval as BillingInterval) || null,
      currency: currency || null,
      discount_type: form.discount_type,
      discount_value: discountValue,
      eligibility: form.eligibility,
      starts_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      is_active: form.is_active,
    };

    setSaving(true);
    setFormError("");
    try {
      if (editing) await updatePlanOffer(editing.id, payload);
      else await createPlanOffer(payload);
      setOpen(false);
      await load();
      onChanged?.();
    } catch (err) {
      setFormError(apiErrorMessage(err, "Could not save the offer."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="border-t border-gray-200 px-4 py-4 text-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-gray-800">Plan offers</h2>
          <p className="text-xs text-gray-500">
            Scheduled discounts apply automatically to matching plans and revert when the end date passes.
            When multiple offers match, the lowest price wins (offers do not stack).
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          onClick={openCreate}
        >
          New offer
        </button>
      </div>

      {error && <p className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}

      {offers.length === 0 ? (
        <p className="text-xs text-gray-500">No plan offers created yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Offer</th>
                <th className="px-3 py-2 font-semibold">Scope</th>
                <th className="px-3 py-2 font-semibold">Discount</th>
                <th className="px-3 py-2 font-semibold">Eligibility</th>
                <th className="px-3 py-2 font-semibold">Schedule</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {offers.map((offer) => (
                <tr key={offer.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-gray-800">{offer.name}</p>
                    {offer.badge_text && (
                      <span className="mt-0.5 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#0146AD]">
                        {offer.badge_text}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-gray-700">
                    <div>{offer.plan_name ?? "All plans"}</div>
                    <div className="text-[11px] text-gray-500">
                      {offer.billing_interval ? `${offer.billing_interval} only` : "Monthly & yearly"}
                      {" · "}
                      {offer.currency ?? "All currencies"}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-gray-800">
                    {offer.discount_type === "percentage"
                      ? `${offer.discount_value}% off`
                      : `${formatMoney(offer.discount_value, offer.currency ?? "")} off`}
                  </td>
                  <td className="px-3 py-2.5 text-gray-700">
                    {offer.eligibility === "first_purchase" ? "First purchase only" : "All purchases"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-gray-600">
                    {formatDate(offer.starts_at)} – {formatDate(offer.ends_at)}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[offer.status]}`}
                    >
                      {offer.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right space-x-3">
                    <button
                      type="button"
                      disabled={saving}
                      className="font-semibold text-gray-600 hover:underline disabled:opacity-40"
                      onClick={() => handleToggleActive(offer)}
                    >
                      {offer.is_active ? "Pause" : "Resume"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      className="font-semibold text-[#0146AD] hover:underline disabled:opacity-40"
                      onClick={() => openEdit(offer)}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RightDrawer
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={editing ? `Edit ${editing.name}` : "New plan offer"}
        submitLabel={saving ? "SAVING..." : editing ? "UPDATE" : "CREATE"}
        submitDisabled={saving}
        onSubmit={handleSubmit}
      >
        <div className="flex flex-col gap-3 text-sm">
          {formError && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</p>}
          <div>
            <label className={labelClass} htmlFor="offer-name">Offer name</label>
            <input
              id="offer-name"
              className={inputClass}
              value={form.name}
              maxLength={100}
              disabled={saving}
              placeholder="e.g. Launch Discount"
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="offer-badge">Badge label (optional)</label>
            <input
              id="offer-badge"
              className={inputClass}
              value={form.badge_text}
              maxLength={40}
              disabled={saving}
              placeholder="e.g. 20% OFF"
              onChange={(e) => setForm({ ...form, badge_text: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="offer-plan">Plan</label>
              <select
                id="offer-plan"
                className={inputClass}
                value={form.plan_id}
                disabled={saving}
                onChange={(e) => setForm({ ...form, plan_id: e.target.value })}
              >
                <option value="">All sellable plans</option>
                {sellablePlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="offer-interval">Billing cycle</label>
              <select
                id="offer-interval"
                className={inputClass}
                value={form.billing_interval}
                disabled={saving}
                onChange={(e) => setForm({ ...form, billing_interval: e.target.value })}
              >
                <option value="">Monthly &amp; yearly</option>
                <option value="monthly">Monthly only</option>
                <option value="yearly">Yearly only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass} htmlFor="offer-type">Discount type</label>
              <select
                id="offer-type"
                className={inputClass}
                value={form.discount_type}
                disabled={saving}
                onChange={(e) => setForm({ ...form, discount_type: e.target.value as OfferDiscountType })}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat amount</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="offer-value">
                {form.discount_type === "percentage" ? "Percent (%)" : "Amount"}
              </label>
              <input
                id="offer-value"
                type="number"
                min="0.01"
                step="0.01"
                className={inputClass}
                value={form.discount_value}
                disabled={saving}
                onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="offer-currency">
                Currency {form.discount_type === "flat" ? "*" : "(opt.)"}
              </label>
              <input
                id="offer-currency"
                list="offer-currency-list"
                maxLength={3}
                className={inputClass}
                value={form.currency}
                disabled={saving}
                placeholder={form.discount_type === "flat" ? "e.g. INR" : "All"}
                onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
              />
              <datalist id="offer-currency-list">
                <option value="INR" />
                <option value="AED" />
                <option value="SAR" />
              </datalist>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="offer-eligibility">Eligibility</label>
            <select
              id="offer-eligibility"
              className={inputClass}
              value={form.eligibility}
              disabled={saving}
              onChange={(e) => setForm({ ...form, eligibility: e.target.value as OfferEligibility })}
            >
              <option value="all">All purchases (new &amp; renewals)</option>
              <option value="first_purchase">First purchase only (trial / new conversion)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="offer-start">Starts at</label>
              <input
                id="offer-start"
                type="datetime-local"
                className={inputClass}
                value={form.starts_at}
                disabled={saving}
                onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="offer-end">Ends at</label>
              <input
                id="offer-end"
                type="datetime-local"
                className={inputClass}
                value={form.ends_at}
                disabled={saving}
                onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.is_active}
              disabled={saving}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Active (applies automatically while within schedule)
          </label>
        </div>
      </RightDrawer>
    </section>
  );
}
