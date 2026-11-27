import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import RightDrawer from "../../components/common/RightDrawer";
import PlanOffersSection from "../../components/subscription/PlanOffersSection";
import TaxRatesSection from "../../components/subscription/TaxRatesSection";
import {
  apiErrorMessage,
  createPlan,
  formatMoney,
  getAllPlans,
  updatePlan,
  type BillingInterval,
  type Plan,
  type PlanPrice,
} from "../../services/subscriptionService";

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#0146AD] focus:outline-none disabled:bg-gray-100";
const labelClass = "mb-1 block text-xs font-semibold text-gray-600";

type PriceRow = { currency: string; monthly: string; yearly: string };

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
};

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
};

function toForm(plan: Plan): FormState {
  const byCurrency = new Map<string, PriceRow>();
  for (const price of plan.prices) {
    const row = byCurrency.get(price.currency) ?? { currency: price.currency, monthly: "", yearly: "" };
    row[price.billing_interval] = String(price.amount);
    byCurrency.set(price.currency, row);
  }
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

/** Administrator: plan catalogue (names, limits, prices per currency). */
export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState<Plan | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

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
    setForm(EMPTY_FORM);
    setFormError("");
    setOpen(true);
  };

  const openEdit = (plan: Plan) => {
    setEditing(plan);
    setForm(toForm(plan));
    setFormError("");
    setOpen(true);
  };

  const setPrice = (index: number, key: keyof PriceRow, value: string) =>
    setForm((f) => ({ ...f, prices: f.prices.map((row, i) => (i === index ? { ...row, [key]: value } : row)) }));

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
      if (editing) await updatePlan(editing.id, body);
      else await createPlan({ ...body, code: form.code });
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
            {plans.map((plan) => (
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
                        <td>{row.monthly ? formatMoney(Number(row.monthly), row.currency) : "-"}</td>
                        <td>{row.yearly ? formatMoney(Number(row.yearly), row.currency) : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-auto flex justify-end">
                  <button
                    type="button"
                    className="text-sm font-semibold text-[#0146AD] hover:underline"
                    onClick={() => openEdit(plan)}
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
            {plans.length === 0 && !loadError && <p className="text-sm text-gray-500">No plans yet.</p>}
          </div>

          <PlanOffersSection plans={plans} />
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
