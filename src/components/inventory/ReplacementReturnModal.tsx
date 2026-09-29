import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { getStockLocations } from "../../services/creations/stockLocationService";
import {
  getInventoryUnit,
  receiveInventoryUnitReplacementReturn,
  type InventoryUnitDetail,
  type InventoryUnitServiceCase,
} from "../../services/inventory/inventoryUnitService";
import Select from "../common/Select";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Props = {
  open: boolean;
  serviceCase: InventoryUnitServiceCase;
  onClose: () => void;
  onCreated: () => void;
};

type Location = { id: number; name: string };
const date = (value?: string | null) => value ? value.slice(0, 10) : "—";
const identifier = (unit?: { imei1?: string | null; serial_number?: string | null; imei2?: string | null; id: number } | null) =>
  unit ? unit.imei1 || unit.serial_number || unit.imei2 || `Unit #${unit.id}` : "—";

export default function ReplacementReturnModal({ open, serviceCase, onClose, onCreated }: Props) {
  const [originalUnit, setOriginalUnit] = useState<InventoryUnitDetail | null>(null);
  const [replacementUnit, setReplacementUnit] = useState<InventoryUnitDetail | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [locationId, setLocationId] = useState("");
  const [reason, setReason] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !serviceCase.replacement_unit_id) return;
    setKey(crypto.randomUUID());
    setError("");
    Promise.all([
      getInventoryUnit(serviceCase.inventory_unit_id),
      getInventoryUnit(serviceCase.replacement_unit_id),
      getStockLocations(),
    ]).then(([originalResponse, replacementResponse, locationResponse]) => {
      setOriginalUnit(originalResponse.data?.data || null);
      setReplacementUnit(replacementResponse.data?.data || null);
      const rows = locationResponse.data?.data || [];
      setLocations(rows);
      const currentLocation = replacementResponse.data?.data?.location?.id;
      if (currentLocation) setLocationId(String(currentLocation));
    }).catch((requestError) => {
      setError(requestError?.response?.data?.detail || "Unable to load replacement return details");
    });
  }, [open, serviceCase.inventory_unit_id, serviceCase.replacement_unit_id]);

  if (!open) return null;

  const submit = async () => {
    if (!locationId || !reason.trim()) {
      setError("Received location and reason are required");
      return;
    }
    setBusy(true); setError("");
    try {
      await receiveInventoryUnitReplacementReturn(serviceCase.id, {
        received_location_id: Number(locationId),
        reason: reason.trim(),
        idempotency_key: key,
      });
      onCreated();
      onClose();
    } catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || "Unable to receive replacement return");
    } finally { setBusy(false); }
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <header className="flex items-center justify-between bg-[#0146AD] px-5 py-4 text-white">
          <div><h2 className="font-semibold">Receive Replacement Return</h2><p className="text-xs text-white/75">Non-financial custody return</p></div>
          <button type="button" disabled={busy} onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="space-y-4 p-5 text-sm">
          {error && <div className="rounded bg-red-50 px-3 py-2 text-red-700">{error}</div>}
          <section className="grid grid-cols-2 gap-3 rounded border p-4">
            <div><b>Original unit</b><p>{identifier({ ...serviceCase, id: serviceCase.inventory_unit_id })}</p></div>
            <div><b>Replacement unit</b><p>{identifier(serviceCase.replacement_unit)}</p></div>
            <div><b>Customer</b><p>{originalUnit?.sale?.customer_name || "—"}</p></div>
            <div><b>Original invoice</b><p>{originalUnit?.sale?.invoice_no || "—"}</p></div>
            <div><b>Replacement date</b><p>{date(serviceCase.replacement_completed_at)}</p></div>
            <div><b>Remaining warranty</b><p>{date(serviceCase.replacement_warranty_start)} – {date(serviceCase.replacement_warranty_end)}</p></div>
            <div><b>Current status</b><p>{replacementUnit?.status || serviceCase.replacement_unit?.status || "—"}</p></div>
          </section>
          <label className="block"><span className="font-medium">Received location</span><Select value={locationId} onChange={(event) => setLocationId(event.target.value)} className="mt-1 w-full rounded border p-2"><option value="">Select location</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</Select></label>
          <label className="block"><span className="font-medium">Return reason</span><textarea value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-24 w-full rounded border p-2" /></label>
          <div className="rounded border border-amber-300 bg-amber-50 p-3 text-amber-900"><b>No refund or accounting effect.</b> Original unit remains REPLACED.</div>
          <button type="button" disabled={busy || !key} onClick={submit} className="rounded bg-[#0146AD] px-4 py-2 text-white disabled:opacity-50">{busy ? "Receiving..." : "Confirm Receipt"}</button>
        </div>
      </div>
    </div>
  );
}
