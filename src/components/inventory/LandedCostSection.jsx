// UOM v3 S11: same-bill landed cost charges on a Purchase (Spec v3 D7, open point O-R6).
// Rules (all enforced again by the server, which is authoritative):
// - only charges on the SAME supplier bill (no separate transporter bills), net of tax;
// - only before posting: a posted purchase shows its charges read-only;
// - hidden entirely unless the LANDED_COST feature is effective (release switch + tenant switch).
// The preview is an estimate from the lines on screen; the saved allocation is recomputed by the server
// from the purchase's own net-of-tax line values.
import { useEffect, useMemo, useState } from "react";
import { getInventoryFeatures, previewLandedCost } from "../../services/inventory/uomV3Service";
import { apiErrorMessage } from "../../utils/apiError";
import { currencyDecimals } from "../../utils/money";

const CHARGE_TYPES = [["FREIGHT", "Freight"], ["LOADING", "Loading / unloading"], ["OTHER", "Other same-bill charge"]];
const BASES = [["QUANTITY", "By quantity"], ["VALUE", "By value"]];
const emptyCharge = () => ({ charge_type: "FREIGHT", basis: "QUANTITY", amount: "", description: "" });

export function landedChargesTotal(charges) {
  return (charges || []).reduce((sum, c) => sum + (Number(c.amount) > 0 ? Number(c.amount) : 0), 0);
}

export function chargeErrors(charges) {
  return (charges || []).map((c) => (!(Number(c.amount) > 0) ? "Enter an amount greater than zero" : null));
}

// Estimated net-of-tax line value and base quantity for the preview only.
export function previewLines(items, taxMode) {
  return (items || []).filter((i) => i.product_id).map((i) => {
    const qty = Number(i.qty) || 0;
    const gross = qty * (Number(i.rate) || 0) * (1 - (Number(i.discount_pct) || 0) / 100);
    const net = taxMode === "inclusive" ? gross / (1 + (Number(i.tax_pct) || 0) / 100) : gross;
    const factor = i.purchase_unit_id ? Number(i.package_content_qty || i.conversion_factor || 0) : 1;
    return {
      product_id: Number(i.product_id), qty: String(qty),
      ...(factor > 0 ? { base_qty: String(qty * factor) } : {}),
      net_acquisition_cost: net.toFixed(4),
      _name: i.product_name,
    };
  });
}

export default function LandedCostSection({ charges, onChange, getItems, taxMode = "exclusive", locked = false,
  onAvailabilityChange, hidden = false, compact = false }) {
  const [feature, setFeature] = useState({ loading: true, effective: false, blocker: null });
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getInventoryFeatures()
      .then((res) => {
        const row = (res.data?.data || []).find((f) => f.feature === "LANDED_COST");
        if (!alive) return;
        const effective = Boolean(row?.effective);
        setFeature({ loading: false, effective, blocker: row?.blocker || null });
        onAvailabilityChange?.(effective);
      })
      .catch(() => {
        if (!alive) return;
        setFeature({ loading: false, effective: false, blocker: null });
        onAvailabilityChange?.(false);
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A preview belongs to the charges it was made from: a reset or another document brings new ones.
  useEffect(() => { setPreview(null); setError(""); }, [charges]);

  const errors = useMemo(() => chargeErrors(charges), [charges]);
  const total = landedChargesTotal(charges);
  const hasCharges = (charges || []).length > 0;

  if (feature.loading) return null;
  // Feature off: nothing to add. A saved draft that already carries charges still shows them, read-only,
  // because the server will refuse to save them until the feature is enabled.
  if (!feature.effective && !hasCharges) return null;
  // The page keeps this mounted (it reports availability) but shows the editor only once the user opens it from the
  // totals row, or when the purchase already carries charges.
  if (hidden && !hasCharges) return null;
  const readOnly = locked || !feature.effective;

  const update = (index, patch) => {
    setPreview(null);
    onChange(charges.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };
  const remove = (index) => { setPreview(null); onChange(charges.filter((_, i) => i !== index)); };
  const add = () => { setPreview(null); onChange([...(charges || []), emptyCharge()]); };

  const runPreview = async () => {
    setError("");
    if (errors.some(Boolean)) { setError("Fix the highlighted charges first"); return; }
    const lines = previewLines(getItems ? getItems() : [], taxMode);
    if (!lines.length) { setError("Add at least one item before previewing"); return; }
    setPreviewing(true);
    try {
      const res = await previewLandedCost({
        lines: lines.map(({ _name, ...line }) => line),
        charges: charges.map((c) => ({ charge_type: c.charge_type, basis: c.basis, amount: String(c.amount),
                                       description: c.description || null })),
      });
      const data = res.data?.data;
      setPreview({ ...data, names: lines.map((l) => l._name), before: lines.map((l) => l.net_acquisition_cost) });
    } catch (err) {
      setError(apiErrorMessage(err, "Could not preview the allocation"));
    } finally {
      setPreviewing(false);
    }
  };

  const field = "h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm disabled:bg-gray-100";
  return (
    <section className={compact ? "border-b border-gray-200 bg-white px-3 py-2"
      : "rounded-xl border border-gray-200 bg-white p-3"} aria-label="Landed cost">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={compact ? "sr-only" : undefined}>
          <h3 className="text-sm font-semibold text-gray-800">Landed cost (same supplier bill)</h3>
          <p className="text-xs text-gray-500">
            Freight or loading charged on this bill, net of tax. Separate transporter bills are not supported.
          </p>
        </div>
        {!readOnly && (
          <button type="button" onClick={add}
            className="h-8 rounded-lg border border-blue-600 px-3 text-sm text-blue-700 hover:bg-blue-50">
            Add charge
          </button>
        )}
      </div>
      {locked && hasCharges && (
        <p className="mt-2 rounded bg-gray-50 px-2 py-1 text-xs text-gray-600">Posted purchase: charges cannot be edited.</p>
      )}
      {!feature.effective && hasCharges && (
        <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
          Landed cost is switched off{feature.blocker ? ` (${feature.blocker})` : ""}. Saving will be refused while
          these charges remain.
        </p>
      )}
      {!hasCharges && <p className="mt-2 text-xs text-gray-500">No landed cost charges on this purchase.</p>}
      {hasCharges && (
        <div className="mt-2 space-y-2">
          {charges.map((c, index) => (
            <div key={index} className={compact ? "grid grid-cols-2 gap-2" : "grid grid-cols-1 gap-2 sm:grid-cols-12"}>
              <label className={compact ? "text-xs text-gray-600" : "text-xs text-gray-600 sm:col-span-3"}>Charge type
                <select className={field} value={c.charge_type} disabled={readOnly}
                  onChange={(e) => update(index, { charge_type: e.target.value })}>
                  {CHARGE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className={compact ? "text-xs text-gray-600" : "text-xs text-gray-600 sm:col-span-2"}>Allocate
                <select className={field} value={c.basis} disabled={readOnly}
                  onChange={(e) => update(index, { basis: e.target.value })}>
                  {BASES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className={compact ? "text-xs text-gray-600" : "text-xs text-gray-600 sm:col-span-2"}>Amount (net of tax)
                <input className={field} inputMode="decimal" value={c.amount} disabled={readOnly}
                  aria-invalid={Boolean(errors[index]) || undefined}
                  onChange={(e) => update(index, { amount: e.target.value })} />
                {errors[index] && !readOnly && <span className="text-[11px] text-red-600">{errors[index]}</span>}
              </label>
              <label className={compact ? "text-xs text-gray-600" : "text-xs text-gray-600 sm:col-span-4"}>Description
                <input className={field} value={c.description || ""} disabled={readOnly}
                  onChange={(e) => update(index, { description: e.target.value })} />
              </label>
              {!readOnly && (
                <button type="button" onClick={() => remove(index)} aria-label={`Remove charge ${index + 1}`}
                  className={`h-9 self-end rounded-lg text-sm text-red-600 hover:bg-red-50 ${compact ? "col-span-2" : "sm:col-span-1"}`}>Remove</button>
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2">
            <p className="text-sm text-gray-700">Total charges: <strong>{total.toFixed(currencyDecimals())}</strong></p>
            {feature.effective && (
              <button type="button" onClick={runPreview} disabled={previewing}
                className="h-8 rounded-lg bg-blue-600 px-3 text-sm text-white hover:bg-blue-700 disabled:opacity-60">
                {previewing ? "Previewing…" : "Preview allocation"}
              </button>
            )}
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
      {preview && (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-gray-500">
              <th className="py-1">Item</th><th className="py-1 text-right">Net value (est.)</th>
              <th className="py-1 text-right">Allocated</th><th className="py-1 text-right">Acquisition cost</th>
            </tr></thead>
            <tbody>
              {preview.lines.map((line) => (
                <tr key={line.index} className="border-t border-gray-100">
                  <td className="py-1">{preview.names[line.index]}</td>
                  <td className="py-1 text-right">{Number(preview.before[line.index]).toFixed(currencyDecimals())}</td>
                  <td className="py-1 text-right">{Number(line.allocated_landed_cost).toFixed(4)}</td>
                  <td className="py-1 text-right">{Number(line.net_acquisition_cost).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] text-gray-500">
            Allocated total {Number(preview.total_charges).toFixed(4)}. Estimate only: the server recalculates on
            save from the purchase's net-of-tax values (header discount included). Non-inventory lines get no share.
          </p>
        </div>
      )}
    </section>
  );
}
