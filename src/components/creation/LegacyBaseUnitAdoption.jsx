import { useState } from "react";
import { adoptBaseUnit, getAdoptionEvidence } from "../../services/inventory/uomV3Service";

// UOM v3 S8: legacy base-unit adoption. Evidence is loaded only on request; the server decides
// (same unit only, no open purchase drafts, Company Admin or UOM_BASE_UNIT_APPROVE) and audits it.
const message = (error) => error?.response?.data?.detail || "Could not complete the adoption";

export default function LegacyBaseUnitAdoption({ product, units, onAdopted }) {
  const [evidence, setEvidence] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const load = async () => {
    setBusy(true); setError("");
    try { setEvidence((await getAdoptionEvidence(product.id)).data?.data || null); }
    catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  };

  const adopt = async () => {
    if (!reason.trim()) { setError("Enter the reason for this adoption"); return; }
    setBusy(true); setError("");
    try {
      await adoptBaseUnit(product.id, evidence.legacy_unit_id, reason.trim());
      setDone(true);
      await onAdopted?.();
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  };

  const unitName = (id) => units.find((unit) => unit.id === id)?.name || (id ?? "-");
  if (done) return <p className="rounded bg-green-50 px-3 py-2 text-sm text-green-800">Base unit adopted.</p>;
  return <div className="space-y-2 rounded-md border border-amber-200 p-3 text-sm">
    {!evidence && <button type="button" disabled={busy} onClick={load}
      className="rounded border border-[#0d254b] px-3 py-1.5 text-[#0d254b] disabled:opacity-50">
      {busy ? "Loading…" : "Review legacy adoption"}</button>}
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-red-700">{error}</p>}
    {evidence && <>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
        <dt>Legacy unit</dt><dd><strong>{unitName(evidence.legacy_unit_id)}</strong></dd>
        <dt>Stock ledger rows</dt><dd>{evidence.stock_ledger_rows} ({evidence.stock_ledger_qty})</dd>
        <dt>Opening stock rows</dt><dd>{evidence.opening_stock_rows} ({evidence.opening_stock_qty})</dd>
        <dt>Average cost</dt><dd>{evidence.moving_average_cost ?? "-"}</dd>
      </dl>
      {evidence.blockers?.length > 0 ? <ul className="list-disc pl-5 text-red-700">
        {evidence.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
        : <>
          <p className="text-slate-600">History stays counted in {unitName(evidence.legacy_unit_id)}; no quantity or cost is converted.</p>
          <label className="block">Reason<input className="w-full rounded-md border border-slate-300 px-3 py-2"
            value={reason} onChange={(event) => setReason(event.target.value)} /></label>
          <button type="button" disabled={busy} onClick={adopt}
            className="rounded bg-[#0d254b] px-4 py-2 text-white disabled:opacity-50">Adopt {unitName(evidence.legacy_unit_id)} as base unit</button>
        </>}
    </>}
  </div>;
}
