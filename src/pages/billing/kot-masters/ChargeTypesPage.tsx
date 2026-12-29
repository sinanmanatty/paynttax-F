import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import { useAuthStore } from "../../../store/authStore";
import {
  createPosChargeType,
  listPosChargeTypes,
  updatePosChargeType,
  type ChargeBasis,
  type ChargeTreatment,
  type PosChargeType,
  type PosOrderMode,
} from "../../../services/billing/posOrderService";
import { getAllBranches } from "../../../services/creations/branchService";
import { getAllTaxes } from "../../../services/creations/taxService";
import { searchLedgers } from "../../../services/creations/ledgerService";
import { getResponseList } from "../../../utils/apiResponse";
import { formatMoney } from "../../../utils/currency";
import { BASIS_TEXT, rateText } from "../orderCharges";
import ChargesActivation from "./ChargesActivation";
import {
  buildChargeTypePayload,
  emptyChargeTypeForm,
  formFromChargeType,
  validateChargeTypeForm,
  withTreatment,
  type ChargeTypeForm,
  type TaxChoice,
} from "./chargeTypeForm";

type TaxOption = { id: number; label: string };
type LedgerOption = { id: number; label: string };
type BranchOption = { id: number; name: string };

const MODES: { value: PosOrderMode; label: string }[] = [
  { value: "dine_in", label: "Dine In" },
  { value: "takeaway", label: "Takeaway" },
  { value: "delivery", label: "Delivery" },
  { value: "online", label: "Online" },
];

const TREATMENTS: { value: ChargeTreatment; label: string; hint: string; noLedger: string }[] = [
  {
    value: "income",
    label: "Ours. We keep it (income)",
    hint: "Packaging, delivery, service charge. Counted as income.",
    noLedger: 'No ledger fits yet. In Ledger Master, create one under Indirect Income, for example "Packaging Income", then come back here.',
  },
  {
    value: "liability",
    label: "Someone else's. We pay it on (liability)",
    hint: "Municipality or tourism fee. Owed until you pay it, never counted as sales.",
    noLedger: 'No ledger fits yet. In Ledger Master, create one under Current Liabilities, for example "Municipality Fee Payable", then come back here.',
  },
];

const amountText = (ct: PosChargeType) =>
  ct.calculation === "percent" ? `${rateText(ct.percent)} ${BASIS_TEXT[ct.basis]}` : formatMoney(Number(ct.default_amount));

const ordersText = (ct: PosChargeType) => {
  if (ct.auto_apply_modes.length === 0) return "-";
  const modes = MODES.filter((m) => ct.auto_apply_modes.includes(m.value)).map((m) => m.label).join(", ");
  if (!ct.auto_apply) return `Suggested on ${modes}`;
  return `By itself on ${modes}${ct.branch_ids.length ? ` (${ct.branch_ids.length} ${ct.branch_ids.length === 1 ? "branch" : "branches"})` : ""}`;
};

const rows = (res: any): any[] => {
  const d = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(d) ? d : [];
};

const errText = (e: any, fallback: string) => {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (typeof d?.message === "string") return d.message;
  return fallback;
};

export default function ChargeTypesPage() {
  const role = useAuthStore((s) => s.role);
  const isAdmin = role === "admin";

  const [types, setTypes] = useState<PosChargeType[]>([]);
  const [taxes, setTaxes] = useState<TaxOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [ledgers, setLedgers] = useState<LedgerOption[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<ChargeTypeForm>(emptyChargeTypeForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, tx] = await Promise.all([listPosChargeTypes(), getAllTaxes({ status: "Active" })]);
      setTypes(t ?? []);
      setTaxes(
        rows(tx)
          .filter((x) => x?.id != null)
          .map((x) => ({
            id: Number(x.id),
            label: `${x.tax_name ?? x.name ?? `Tax ${x.id}`}${x.sales_rate != null ? ` · ${x.sales_rate}%` : ""}`,
          })),
      );
    } catch (e) {
      toast.error(errText(e, "Could not load charge types"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!isAdmin) return;
    getAllBranches()
      .then((res) => setBranches(getResponseList(res).map((b: any) => ({ id: Number(b.id), name: String(b.name) }))))
      .catch(() => setBranches([]));                       // the charge is then for all branches, as the form says
  }, [isAdmin]);

  // The server lists the ledgers that fit the side picked. Read again when the owner comes back from Ledger Master.
  const editing = editingId !== null;
  const treatment = form.treatment;
  useEffect(() => {
    setLedgers(null);
    if (!editing || !treatment) return;
    let alive = true;
    const read = () =>
      searchLedgers("", `charge_${treatment}`)
        .then((res) => alive && setLedgers(rows(res).map((x) => ({ id: Number(x.id), label: String(x.ledger_name) }))))
        .catch((e) => alive && setError(errText(e, "Could not load the ledgers")));
    void read();
    window.addEventListener("focus", read);
    return () => {
      alive = false;
      window.removeEventListener("focus", read);
    };
  }, [editing, treatment]);

  useEffect(() => {
    if (editingId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditingId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editingId]);

  const openNew = () => {
    setForm(emptyChargeTypeForm());
    setError("");
    setEditingId("new");
  };
  const openEdit = (ct: PosChargeType) => {
    setForm(formFromChargeType(ct));
    setError("");
    setEditingId(ct.id);
  };

  const toggleMode = (m: PosOrderMode) =>
    setForm((f) => ({ ...f, modes: f.modes.includes(m) ? f.modes.filter((x) => x !== m) : [...f.modes, m] }));
  const toggleBranch = (id: number) =>
    setForm((f) => ({ ...f, branch_ids: f.branch_ids.includes(id) ? f.branch_ids.filter((x) => x !== id) : [...f.branch_ids, id] }));

  const save = async () => {
    const isNew = editingId === "new";
    const problem = validateChargeTypeForm(form, isNew);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = buildChargeTypePayload(form, isNew);
      if (isNew) await createPosChargeType(payload);
      else await updatePosChargeType(editingId as number, payload);
      toast.success("Charge type saved");
      setEditingId(null);
      await load();
    } catch (e) {
      setError(errText(e, "Could not save charge type"));
    } finally {
      setSaving(false);
    }
  };

  const side = TREATMENTS.find((t) => t.value === treatment);
  const saved = types.find((t) => t.id === editingId);

  const taxLabel = (ct: PosChargeType) =>
    ct.tax_exempt ? "Exempt" : ct.tax_label ? `${ct.tax_label}${ct.tax_rate != null ? ` · ${ct.tax_rate}%` : ""}` : "Not set";

  return (
    <Layout>
      <div className="overflow-x-auto p-4" data-testid="charge-types-page">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Charge Types</h1>
            <p className="text-xs text-gray-500">
              Packaging, delivery, service charge and government fees. Each has its own tax and ledger, and is added by
              staff at the till or by itself. Changes are for new orders: bills and running orders keep what they have.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={openNew}
              className="ml-4 shrink-0 rounded-md bg-[#0146AD] px-3 py-1.5 text-sm font-semibold text-white"
            >
              + Add charge type
            </button>
          )}
        </div>

        {!isAdmin && <p className="mb-2 text-xs text-amber-700">View only. Ask the administrator to change charge types.</p>}

        {isAdmin && !loading && <ChargesActivation types={types} />}

        {loading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : (
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b text-xs uppercase text-gray-500">
              <tr>
                <th className="py-2">Code</th>
                <th>Name</th>
                <th>Kind</th>
                <th>Amount</th>
                <th>Tax</th>
                <th>Booked as</th>
                <th>Ledger</th>
                <th>Added</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {types.map((ct) => (
                <tr key={ct.id} className="border-b">
                  <td className="py-2 font-mono text-xs">{ct.code}</td>
                  <td>{ct.name}</td>
                  <td className="capitalize">{ct.kind}</td>
                  <td>{amountText(ct)}</td>
                  <td>{taxLabel(ct)}</td>
                  <td>{ct.accounting_treatment === "liability" ? "Liability" : "Income"}</td>
                  <td>{ct.ledger_name ?? (ct.revenue_ledger_id == null ? "Not set" : "Set")}</td>
                  <td>{ordersText(ct)}</td>
                  <td>
                    {!ct.is_active ? "Inactive" : ct.configured ? "Ready" : "Incomplete"}
                  </td>
                  <td>
                    {isAdmin && (
                      <button type="button" className="text-xs font-semibold text-[#0146AD]" onClick={() => openEdit(ct)}>
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {types.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-4 text-center text-gray-500">
                    No charge types yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {editingId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-label="Charge type" onClick={(e) => e.target === e.currentTarget && setEditingId(null)}>
            <div className="max-h-[95vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-4 shadow-xl">
              <h2 className="mb-3 text-base font-semibold">{editingId === "new" ? "Add charge type" : "Edit charge type"}</h2>
              <div className="space-y-3 text-sm">
                <label className="block">
                  Code
                  <input
                    className="mt-1 w-full rounded border px-2 py-1"
                    aria-label="Code"
                    value={form.code}
                    disabled={editingId !== "new"}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                  />
                </label>
                <label className="block">
                  Name
                  <input
                    className="mt-1 w-full rounded border px-2 py-1"
                    aria-label="Name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>
                <label className="block">
                  Kind
                  <select
                    className="mt-1 w-full rounded border px-2 py-1"
                    aria-label="Kind"
                    value={form.kind}
                    disabled={editingId !== "new"}
                    onChange={(e) => setForm({ ...form, kind: e.target.value as ChargeTypeForm["kind"] })}
                  >
                    <option value="packaging">Packaging</option>
                    <option value="delivery">Delivery</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <fieldset>
                  <legend>How is it charged?</legend>
                  <div className="mt-1 flex flex-wrap gap-4">
                    {([["fixed", "Fixed amount"], ["percent", "Percentage of the food"]] as const).map(([value, label]) => (
                      <label key={value} className="flex items-center gap-1">
                        <input
                          type="radio"
                          name="calculation"
                          checked={form.calculation === value}
                          onChange={() => setForm({ ...form, calculation: value })}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {form.calculation === "fixed" ? (
                    <label className="mt-2 block">
                      Amount
                      <input
                        className="mt-1 w-full rounded border px-2 py-1"
                        aria-label="Amount"
                        inputMode="decimal"
                        value={form.default_amount}
                        onChange={(e) => setForm({ ...form, default_amount: e.target.value })}
                      />
                    </label>
                  ) : (
                    <>
                      <div className="mt-2 flex gap-2">
                        <label className="block w-28">
                          Percentage
                          <input
                            className="mt-1 w-full rounded border px-2 py-1"
                            aria-label="Percentage"
                            inputMode="decimal"
                            placeholder="10"
                            value={form.percent}
                            onChange={(e) => setForm({ ...form, percent: e.target.value })}
                          />
                        </label>
                        <label className="block flex-1">
                          Counted on
                          <select
                            className="mt-1 w-full rounded border px-2 py-1"
                            aria-label="Counted on"
                            value={form.basis}
                            onChange={(e) => setForm({ ...form, basis: e.target.value as ChargeBasis })}
                          >
                            <option value="after_discount">Food after discount</option>
                            <option value="before_discount">Food before discount</option>
                          </select>
                        </label>
                      </div>
                      <span className="mt-1 block text-xs text-gray-500">
                        Food and drinks without tax. Other charges are never counted in.
                      </span>
                    </>
                  )}
                </fieldset>
                <fieldset>
                  <legend>Whose money is it?</legend>
                  {TREATMENTS.map((t) => (
                    <label key={t.value} className="mt-1 flex items-start gap-2 rounded border px-2 py-1.5">
                      <input
                        type="radio"
                        name="treatment"
                        className="mt-0.5"
                        checked={form.treatment === t.value}
                        onChange={() => {
                          setForm(withTreatment(form, t.value));
                          setError("");
                        }}
                      />
                      <span>
                        {t.label}
                        <span className="block text-xs text-gray-500">{t.hint}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <label className="block">
                  Tax
                  <select
                    className="mt-1 w-full rounded border px-2 py-1"
                    aria-label="Tax"
                    value={form.tax}
                    onChange={(e) => setForm({ ...form, tax: e.target.value as TaxChoice })}
                  >
                    <option value="">Select tax</option>
                    <option value="exempt">Exempt (no tax)</option>
                    {form.tax.startsWith("tax:") && !taxes.some((t) => `tax:${t.id}` === form.tax) && (
                      <option value={form.tax}>Current tax (inactive)</option>
                    )}
                    {taxes.map((t) => (
                      <option key={t.id} value={`tax:${t.id}`}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  {form.treatment === "liability" && (
                    <span className="mt-1 block text-xs text-gray-500">
                      Some of these fees are taxed, others are not. Pick what your tax rules say; nothing is assumed.
                    </span>
                  )}
                </label>
                <label className="block">
                  {side?.value === "liability" ? "Ledger that shows what you owe" : "Income ledger"}
                  <select
                    className="mt-1 w-full rounded border px-2 py-1 disabled:bg-gray-50"
                    aria-label="Ledger"
                    value={form.revenue_ledger_id}
                    disabled={!side}
                    onChange={(e) => setForm({ ...form, revenue_ledger_id: e.target.value })}
                  >
                    <option value="">{!side ? "Choose whose money it is first" : "Select ledger"}</option>
                    {form.revenue_ledger_id && !ledgers?.some((l) => String(l.id) === form.revenue_ledger_id) && (
                      <option value={form.revenue_ledger_id}>
                        {saved?.ledger_name ?? "Current ledger"}
                        {ledgers ? " (inactive or moved)" : ""}
                      </option>
                    )}
                    {(ledgers ?? []).map((l) => (
                      <option key={l.id} value={String(l.id)}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                  {side && ledgers?.length === 0 && (
                    <span className="mt-1 block text-xs text-amber-700">{side.noLedger}</span>
                  )}
                </label>
                <fieldset>
                  <legend>Who adds it?</legend>
                  <div className="mt-1 flex flex-wrap gap-4">
                    {([[false, "Staff, at the till"], [true, "It is added by itself"]] as const).map(([value, label]) => (
                      <label key={label} className="flex items-center gap-1">
                        <input
                          type="radio"
                          name="automatic"
                          checked={form.automatic === value}
                          onChange={() => setForm({ ...form, automatic: value })}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  <div className="mt-2" role="group" aria-label="Orders">
                    {form.automatic ? "On every new order of" : "Suggest it on"}
                    <div className="mt-1 flex flex-wrap gap-3">
                      {MODES.map((m) => (
                        <label key={m.value} className="flex items-center gap-1">
                          <input type="checkbox" checked={form.modes.includes(m.value)} onChange={() => toggleMode(m.value)} />
                          {m.label}
                        </label>
                      ))}
                    </div>
                  </div>
                  {form.automatic && branches.length > 1 && (
                    <div className="mt-2" role="group" aria-label="Branches">
                      In these branches (none ticked: all)
                      <div className="mt-1 flex max-h-28 flex-wrap gap-3 overflow-y-auto">
                        {branches.map((b) => (
                          <label key={b.id} className="flex items-center gap-1">
                            <input type="checkbox" checked={form.branch_ids.includes(b.id)} onChange={() => toggleBranch(b.id)} />
                            {b.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  {form.automatic && (
                    <span className="mt-1 block text-xs text-gray-500">
                      Staff can still take it off an order.
                      {form.kind === "other" && form.treatment === "income"
                        && " Some countries do not allow a service charge on every bill: check your local rules."}
                    </span>
                  )}
                </fieldset>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  Active
                </label>
                {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" className="rounded border px-3 py-1.5 text-sm" onClick={() => setEditingId(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  className="rounded bg-[#0146AD] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                  onClick={save}
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
