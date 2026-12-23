import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import { useAuthStore } from "../../../store/authStore";
import {
  createPosChargeType,
  listPosChargeTypes,
  updatePosChargeType,
  type PosChargeType,
  type PosOrderMode,
} from "../../../services/billing/posOrderService";
import { getAllTaxes } from "../../../services/creations/taxService";
import { getAllLedgers } from "../../../services/creations/ledgerService";
import ChargesActivation from "./ChargesActivation";
import {
  buildChargeTypePayload,
  emptyChargeTypeForm,
  formFromChargeType,
  validateChargeTypeForm,
  type ChargeTypeForm,
  type TaxChoice,
} from "./chargeTypeForm";

type TaxOption = { id: number; label: string };
type LedgerOption = { id: number; label: string };

const MODES: { value: PosOrderMode; label: string }[] = [
  { value: "dine_in", label: "Dine In" },
  { value: "takeaway", label: "Takeaway" },
  { value: "delivery", label: "Delivery" },
  { value: "online", label: "Online" },
];

const INCOME_GROUPS = new Set(["SALE ACCOUNT", "INDIRECT INCOME", "DIRECT INCOME"]);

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
  const [ledgers, setLedgers] = useState<LedgerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<ChargeTypeForm>(emptyChargeTypeForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, tx, lg] = await Promise.all([listPosChargeTypes(), getAllTaxes({ status: "Active" }), getAllLedgers()]);
      setTypes(t ?? []);
      setTaxes(
        rows(tx)
          .filter((x) => x?.id != null)
          .map((x) => ({
            id: Number(x.id),
            label: `${x.tax_name ?? x.name ?? `Tax ${x.id}`}${x.sales_rate != null ? ` · ${x.sales_rate}%` : ""}`,
          })),
      );
      setLedgers(
        rows(lg)
          // Backend only accepts tenant-owned income ledgers; shared system ledgers (admin_id null: SALE,
          // SERVICE REVENUE, ...) are rejected with 422, so they are not offered.
          .filter((x) => x?.admin_id != null && INCOME_GROUPS.has(String(x?.account_group ?? "").trim().toUpperCase()))
          .map((x) => ({ id: Number(x.id), label: String(x.ledger_name ?? `Ledger ${x.id}`) })),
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

  const ledgerName = (id: number | null) =>
    id == null ? "Not set" : (ledgers.find((l) => l.id === id)?.label ?? `Ledger ${id}`);

  const taxLabel = (ct: PosChargeType) =>
    ct.tax_exempt ? "Exempt" : ct.tax_label ? `${ct.tax_label}${ct.tax_rate != null ? ` · ${ct.tax_rate}%` : ""}` : "Not set";

  return (
    <Layout>
      <div className="p-4" data-testid="charge-types-page">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Charge Types</h1>
            <p className="text-xs text-gray-500">
              Packaging, delivery and other bill charges. Tax and income ledger are set per charge. Order modes are
              suggestions only; staff still add the charge at the till.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={openNew}
              className="rounded-md bg-[#0146AD] px-3 py-1.5 text-sm font-semibold text-white"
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
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-gray-500">
              <tr>
                <th className="py-2">Code</th>
                <th>Name</th>
                <th>Kind</th>
                <th>Amount</th>
                <th>Tax</th>
                <th>Income ledger</th>
                <th>Suggested on</th>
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
                  <td>{ct.default_amount}</td>
                  <td>{taxLabel(ct)}</td>
                  <td>{ledgerName(ct.revenue_ledger_id)}</td>
                  <td>{(ct.suggest_modes ?? []).join(", ") || "-"}</td>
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
                  <td colSpan={9} className="py-4 text-center text-gray-500">
                    No charge types yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {editingId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-label="Charge type" onClick={(e) => e.target === e.currentTarget && setEditingId(null)}>
            <div className="w-full max-w-md rounded-lg bg-white p-4 shadow-xl">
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
                <label className="block">
                  Default amount
                  <input
                    className="mt-1 w-full rounded border px-2 py-1"
                    aria-label="Default amount"
                    inputMode="decimal"
                    value={form.default_amount}
                    onChange={(e) => setForm({ ...form, default_amount: e.target.value })}
                  />
                </label>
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
                </label>
                <label className="block">
                  Income ledger
                  <select
                    className="mt-1 w-full rounded border px-2 py-1"
                    aria-label="Income ledger"
                    value={form.revenue_ledger_id}
                    onChange={(e) => setForm({ ...form, revenue_ledger_id: e.target.value })}
                  >
                    <option value="">{ledgers.length ? "Select ledger" : "No income ledger yet"}</option>
                    {ledgers.map((l) => (
                      <option key={l.id} value={String(l.id)}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                  {ledgers.length === 0 && (
                    <span className="mt-1 block text-xs text-amber-700">
                      Create an income ledger (for example "Packaging Income") in Ledger Master first.
                    </span>
                  )}
                </label>
                <fieldset>
                  <legend>Suggested on modes</legend>
                  <div className="mt-1 flex flex-wrap gap-3">
                    {MODES.map((m) => (
                      <label key={m.value} className="flex items-center gap-1">
                        <input type="checkbox" checked={form.modes.includes(m.value)} onChange={() => toggleMode(m.value)} />
                        {m.label}
                      </label>
                    ))}
                  </div>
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
