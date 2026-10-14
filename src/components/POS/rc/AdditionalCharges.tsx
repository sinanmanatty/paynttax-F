import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import {
  addPosCharge,
  getPosOrder,
  listPosChargeTypes,
  updatePosCharge,
  voidPosCharge,
  type PosChargeType,
  type PosOrder,
  type PosOrderMode,
} from "../../../services/billing/posOrderService";

// POS-CHARGES-01 -- Additional Charges (payment summary section).
//
// Rendered ONLY when the tenant's charges_v2_enabled flag is on. Charges are
// never cart rows and never added automatically: the cashier picks them
// (quick suggestions for the current order mode, or "+ Add Charge"). Every
// row is a server record on the active POS order; amounts shown are the
// server's strings. Charges may be added while the order is still being
// prepared: the first add creates a DRAFT order (ensureOrder) that the first
// KOT round later opens; clearing the screen discards the draft. Tax on charges and the final payable are NOT computed
// here -- that is settlement work (Batch B), so no combined total is shown.
type Props = {
  order: PosOrder | null;
  orderMode: PosOrderMode;
  canManage: boolean;
  onChange: (order: PosOrder) => void;
  // Creates (or returns) the draft order on first use.
  ensureOrder: () => Promise<PosOrder | null>;
};

type ApiError = { response?: { status?: number; data?: { detail?: unknown } } };

const errorStatus = (e: unknown) => (e as ApiError)?.response?.status;

const errorText = (e: unknown, fallback: string) => {
  const d = (e as ApiError)?.response?.data?.detail;
  if (typeof d === "string") return d;
  const msg = (d as { message?: unknown } | undefined)?.message;
  return typeof msg === "string" ? msg : fallback;
};

const taxText = (t?: PosChargeType) => {
  if (!t) return "";
  if (t.tax_exempt) return t.tax_label ?? "Exempt (configured)";
  if (!t.tax_label) return "Tax not configured";
  return `${t.tax_label}${t.tax_rate != null ? ` · ${t.tax_rate}%` : ""}${
    t.tax_inclusive == null ? "" : t.tax_inclusive ? " incl." : " excl."
  }`;
};

export default function AdditionalCharges({ order, orderMode, canManage, onChange, ensureOrder }: Props) {
  const [types, setTypes] = useState<PosChargeType[]>([]);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [typeId, setTypeId] = useState<number | "">("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [editAmount, setEditAmount] = useState("");

  useEffect(() => {
    listPosChargeTypes()
      .then(setTypes)
      .catch(() => setTypes([]));
  }, []);

  const typeById = useMemo(() => new Map(types.map((t) => [t.id, t])), [types]);
  const active = (order?.charges ?? []).filter((c) => c.status === "active");
  const editable = canManage && (!order || order.status === "draft" || order.status === "open");
  // Server suggestions once the order exists; before that, the same rule
  // applied to the configured types (display only -- adding is server-side).
  const suggestions = order
    ? order.suggested_charges
    : types
        .filter(
          (t) =>
            t.is_active &&
            t.configured &&
            t.kind !== "other" &&
            (t.suggest_modes ?? []).includes(orderMode) &&
            Number(t.default_amount) > 0,
        )
        .map((t) => ({ charge_type_id: t.id, code: t.code, name: t.name, kind: t.kind, amount: t.default_amount }));

  // Packaging/Delivery once per order; "Other" may repeat (each with its own
  // description). Only fully configured types can be chosen.
  const choosable = types.filter(
    (t) => t.is_active && t.configured && (t.kind === "other" || !active.some((c) => c.charge_type_id === t.id)),
  );
  const selected = typeId === "" ? undefined : typeById.get(typeId);
  const needsDescription = selected?.kind === "other";

  const run = async (fn: (o: PosOrder) => Promise<PosOrder>, done?: () => void) => {
    setBusy(true);
    let target: PosOrder | null = order;
    try {
      target = target ?? (await ensureOrder());
      if (!target) return;
      onChange(await fn(target));
      done?.();
    } catch (e: unknown) {
      if (errorStatus(e) === 409 && target) {
        toast.error(errorText(e, "Order changed elsewhere — reloaded"));
        try {
          onChange(await getPosOrder(target.id));
        } catch {
          /* keep current view */
        }
      } else {
        toast.error(errorText(e, "Charge update failed"));
      }
    } finally {
      setBusy(false);
    }
  };

  const resetForm = () => {
    setAdding(false);
    setTypeId("");
    setDescription("");
    setAmount("");
  };

  const submitAdd = () => {
    if (!selected) return toast.error("Choose a charge type");
    if (needsDescription && !description.trim()) return toast.error("Description is required for Other charges");
    if (!(Number(amount) > 0)) return toast.error("Enter an amount greater than 0");
    run((o) => addPosCharge(o.id, selected.id, o.version, amount.trim(), description.trim() || undefined), resetForm);
  };

  return (
    <div className="border-t border-slate-200 px-3 py-2 text-sm" data-testid="additional-charges">
      <div className="mb-1 flex items-center justify-between">
        <span className="font-semibold text-slate-700">
          Additional Charges
          {order?.status === "draft" && (
            <span className="ml-1 text-[10px] font-normal text-slate-400">(draft — not sent to kitchen)</span>
          )}
        </span>
        {editable && !adding && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setAdding(true)}
            className="rounded border border-blue-600 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
          >
            + Add Charge
          </button>
        )}
      </div>

      {/* Quick suggestions for the current order mode -- never billed until clicked. */}
      {editable && suggestions.length > 0 && (
        <div className="mb-1 flex flex-wrap gap-1">
          {suggestions.map((sgt) => (
            <button
              key={sgt.charge_type_id}
              type="button"
              disabled={busy}
              onClick={() => run((o) => addPosCharge(o.id, sgt.charge_type_id, o.version))}
              className="rounded-full border border-dashed border-slate-400 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-50"
              title="Suggested for this order type -- click to add"
            >
              + {sgt.name} {sgt.amount}
            </button>
          ))}
        </div>
      )}

      {active.length === 0 && <div className="text-xs text-slate-400">No charges added</div>}
      {active.map((c) => (
        <div key={c.id} className="flex items-center justify-between gap-2 py-0.5">
          <span className="min-w-0">
            <span className="block truncate">
              {c.name}
              {c.description ? ` — ${c.description}` : ""}
            </span>
            <span className="block text-[11px] text-slate-400">{taxText(typeById.get(c.charge_type_id))}</span>
          </span>
          {editId === c.id ? (
            <span className="flex items-center gap-1">
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-20 rounded border px-1 py-0.5 text-right"
                aria-label="Charge amount"
              />
              <button
                type="button"
                disabled={busy || !(Number(editAmount) > 0)}
                className="text-xs font-semibold text-blue-700"
                onClick={() =>
                  run((o) => updatePosCharge(o.id, c.id, editAmount.trim(), o.version), () => setEditId(null))
                }
              >
                Save
              </button>
              <button type="button" className="text-xs text-slate-500" onClick={() => setEditId(null)}>
                Cancel
              </button>
            </span>
          ) : (
            <span className="flex shrink-0 items-center gap-2">
              <span className="tabular-nums">{c.amount}</span>
              {editable && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    className="text-xs text-blue-600"
                    onClick={() => {
                      setEditId(c.id);
                      setEditAmount(c.amount);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="text-xs text-red-600"
                    onClick={() => run((o) => voidPosCharge(o.id, c.id, o.version, "removed at POS"))}
                  >
                    Remove
                  </button>
                </>
              )}
            </span>
          )}
        </div>
      ))}

      {editable && adding && (
        <div className="mt-1 space-y-1 rounded border border-slate-200 bg-slate-50 p-2">
          <label className="block text-xs text-slate-600">
            Charge Type
            <select
              className="mt-0.5 w-full rounded border px-1 py-0.5"
              value={typeId}
              onChange={(e) => {
                const id = e.target.value === "" ? "" : Number(e.target.value);
                setTypeId(id);
                const t = id === "" ? undefined : typeById.get(id);
                setAmount(t && Number(t.default_amount) > 0 ? t.default_amount : "");
              }}
            >
              <option value="">Select…</option>
              {choosable.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-slate-600">
            Description{needsDescription ? " (required)" : " (optional)"}
            <input
              type="text"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-0.5 w-full rounded border px-1 py-0.5"
            />
          </label>
          <label className="block text-xs text-slate-600">
            Amount
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-0.5 w-full rounded border px-1 py-0.5 text-right"
            />
          </label>
          <div className="text-xs text-slate-600">
            Tax: <span className="text-slate-800">{selected ? taxText(selected) : "—"}</span>
            <span className="block text-[11px] text-slate-400">From the charge type's configuration; not editable here.</span>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="text-xs text-slate-600" onClick={resetForm}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || !selected}
              onClick={submitAdd}
              className="rounded bg-blue-600 px-3 py-0.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
      )}

      <div className="mt-1 flex justify-between font-medium">
        <span>Charges (before tax)</span>
        <span className="tabular-nums">{order?.charges_total ?? "0.00"}</span>
      </div>
      {active.length > 0 && !order?.settlement_available && (
        <div className="mt-0.5 text-[11px] text-amber-700">
          Tax on charges and the final payable are calculated at settlement. Settling orders with additional charges
          isn't available yet.
        </div>
      )}
    </div>
  );
}
