import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";

import {
  getInventoryUnits,
  getInventoryUnitReplacementLineage,
  type InventoryUnitDetail,
  type InventoryUnitReplacementLineage,
} from "../../services/inventory/inventoryUnitService";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Props = {
  open: boolean;
  original: InventoryUnitDetail;
  busy: boolean;
  submissionError?: string;
  onClose: () => void;
  onConfirm: (unit: InventoryUnitDetail, reason: string) => void;
};

const identifier = (unit: InventoryUnitDetail) =>
  unit.imei1 || unit.serial_number || unit.imei2 || `Unit #${unit.id}`;
const date = (value?: string | null) => value ? value.slice(0, 10) : "—";
const hasReplacementLineage = (unit: InventoryUnitDetail) => Boolean(
  unit.replacement?.service_case_id || unit.replacement_origin?.service_case_id,
);

type LineageResult = {
  unitId: number;
  data: InventoryUnitReplacementLineage | null;
};

export default function SelectReplacementInventoryUnitModal({
  open, original, busy, submissionError, onClose, onConfirm,
}: Props) {
  const [units, setUnits] = useState<InventoryUnitDetail[]>([]);
  const [selected, setSelected] = useState<InventoryUnitDetail | null>(null);
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [originalLineage, setOriginalLineage] = useState<LineageResult | null>(null);
  const [selectedLineage, setSelectedLineage] = useState<LineageResult | null>(null);

  useEffect(() => {
    if (!open) return;
    getInventoryUnits({ product_id: original.product.id, status: "available", has_location: true })
      .then((response) => setUnits((response.data?.data || []).filter(
        (unit: InventoryUnitDetail) => unit.id !== original.id && Boolean(unit.location?.id),
      )))
      .catch((requestError) => setError(requestError?.response?.data?.detail || "Unable to load replacement units"))
      .finally(() => setLoading(false));
    getInventoryUnitReplacementLineage(original.id)
      .then((response) => setOriginalLineage({ unitId: original.id, data: response.data?.data ?? null }))
      .catch(() => setOriginalLineage({ unitId: original.id, data: null }));
  }, [open, original.id, original.product.id]);

  const selectUnit = (unit: InventoryUnitDetail) => {
    setSelected(unit);
    setConfirmed(false);
    if (!hasReplacementLineage(unit)) {
      setSelectedLineage({ unitId: unit.id, data: null });
      return;
    }
    getInventoryUnitReplacementLineage(unit.id)
      .then((response) => setSelectedLineage({ unitId: unit.id, data: response.data?.data ?? null }))
      .catch(() => setSelectedLineage({ unitId: unit.id, data: null }));
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return units;
    return units.filter((unit) => [unit.imei1, unit.imei2, unit.serial_number, unit.product.name]
      .some((value) => value?.toLowerCase().includes(needle)));
  }, [query, units]);

  if (!open) return null;

  const originalCustomerWarranty = originalLineage?.unitId === original.id
    ? originalLineage.data?.effective_warranty
    : null;
  const selectedCustomerWarranty = selected && hasReplacementLineage(selected) && selectedLineage?.unitId === selected.id
    ? selectedLineage.data?.effective_warranty
    : null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <header className="sticky top-0 z-10 flex items-center justify-between bg-[#0146AD] px-5 py-4 text-white">
          <div><h2 className="font-semibold">Issue Free Warranty Replacement</h2><p className="text-xs text-white/75">Same product only</p></div>
          <button type="button" disabled={busy} onClick={onClose} aria-label="Close replacement picker"><X size={18} /></button>
        </header>
        <div className="space-y-4 p-5 text-sm">
          {(submissionError || error) && <p className="rounded bg-red-50 px-3 py-2 text-red-700">{submissionError || error}</p>}
          <label className="flex items-center gap-2 rounded border px-3 py-2"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search IMEI or serial" className="w-full outline-none" /></label>
          {loading ? <p>Loading available units...</p> : (
            <div className="max-h-64 overflow-y-auto rounded border">
              {filtered.map((unit) => (
                <button key={unit.id} type="button" onClick={() => selectUnit(unit)} className={`grid w-full grid-cols-2 gap-2 border-b p-3 text-left sm:grid-cols-4 ${selected?.id === unit.id ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                  <span><b>{identifier(unit)}</b><small className="block">{unit.product.name}</small></span>
                  <span>{[unit.product.brand, unit.product.model].filter(Boolean).join(" / ") || "—"}</span>
                  <span>{unit.location?.name || "No location"}</span>
                  <span><small className="block text-slate-500">Purchase/Supplier Warranty</small>{date(unit.warranty_start)} – {date(unit.warranty_end)}</span>
                </button>
              ))}
              {!filtered.length && <p className="p-4 text-slate-500">No compatible available units.</p>}
            </div>
          )}
          {selected && (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                <section className="rounded border border-amber-300 bg-amber-50 p-4"><b>Original Device</b><p>{original.product.name}</p><p>{identifier(original)}</p><p>Status: {original.status}</p><p>Customer Warranty: {originalCustomerWarranty ? `${date(originalCustomerWarranty.warranty_start)} – ${date(originalCustomerWarranty.warranty_end)}` : "Unavailable"}</p><p>Purchase/Supplier Warranty: {date(original.warranty_start)} – {date(original.warranty_end)}</p></section>
                <section className="rounded border border-blue-300 bg-blue-50 p-4"><b>Replacement Device</b><p>{selected.product.name}</p><p>{identifier(selected)}</p><p>Location: {selected.location?.name || "—"}</p>{hasReplacementLineage(selected) && <p>Customer Warranty: {selectedCustomerWarranty ? `${date(selectedCustomerWarranty.warranty_start)} – ${date(selectedCustomerWarranty.warranty_end)}` : "Unavailable"}</p>}<p>Purchase/Supplier Warranty: {date(selected.warranty_start)} – {date(selected.warranty_end)}</p></section>
              </div>
              <label className="block"><span className="font-medium">Replacement reason</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-20 w-full rounded border p-2" /></label>
              <label className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-3"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span><b>Free Warranty Replacement.</b> This action cannot be reversed in Phase 3E.4.</span></label>
              <button type="button" disabled={busy || !confirmed || !reason.trim()} onClick={() => onConfirm(selected, reason.trim())} className="rounded bg-[#0146AD] px-4 py-2 text-white disabled:opacity-50">{busy ? "Issuing..." : "Confirm Replacement"}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
