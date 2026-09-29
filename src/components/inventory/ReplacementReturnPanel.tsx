import { useCallback, useEffect, useState } from "react";

import {
  cancelInventoryUnitReplacementReturn,
  getInventoryUnitReplacementReturns,
  inspectInventoryUnitReplacementReturn,
  type InventoryUnitReplacementReturn,
  type InventoryUnitServiceCase,
  type ReplacementReturnResolution,
} from "../../services/inventory/inventoryUnitService";
import ReplacementReturnModal from "./ReplacementReturnModal";
import Select from "../common/Select";

type Props = { serviceCase: InventoryUnitServiceCase; onChanged: () => void };
const date = (value?: string | null) => value ? value.slice(0, 10) : "—";

export default function ReplacementReturnPanel({ serviceCase, onChanged }: Props) {
  const [returns, setReturns] = useState<InventoryUnitReplacementReturn[]>([]);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [action, setAction] = useState<"inspect" | "cancel" | null>(null);
  const [resolution, setResolution] = useState<ReplacementReturnResolution>("AVAILABLE");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => getInventoryUnitReplacementReturns(serviceCase.id)
    .then((response) => setReturns(response.data?.data || []))
    .catch((requestError) => setError(requestError?.response?.data?.detail || "Unable to load replacement returns")), [serviceCase.id]);

  useEffect(() => { void load(); }, [load]);
  const pending = returns.find((entry) => entry.status === "PENDING_INSPECTION") || null;
  const active = returns.find((entry) => entry.status !== "CANCELLED") || null;

  const start = (next: "inspect" | "cancel") => {
    setAction(next); setError(""); setKey(crypto.randomUUID()); setNotes(""); setReason("");
  };

  const submitAction = async () => {
    if (!pending || !action) return;
    if (action === "cancel" && !reason.trim()) { setError("Cancellation reason is required"); return; }
    setBusy(true); setError("");
    try {
      if (action === "inspect") {
        await inspectInventoryUnitReplacementReturn(pending.id, {
          resolution, notes: notes.trim() || null, idempotency_key: key,
        });
      } else {
        await cancelInventoryUnitReplacementReturn(pending.id, {
          reason: reason.trim(), idempotency_key: key,
        });
      }
      setAction(null);
      await load();
      onChanged();
    } catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || `Unable to ${action} replacement return`);
    } finally { setBusy(false); }
  };

  return (
    <div className="mt-3 border-t pt-3">
      <div className="flex items-center justify-between"><b>Replacement Return</b>{!active && serviceCase.replacement_unit?.status?.toLowerCase() === "sold" && <button type="button" onClick={() => setReceiveOpen(true)} className="rounded bg-[#0146AD] px-3 py-1 text-xs text-white">Receive Return</button>}</div>
      {error && <p className="mt-2 rounded bg-red-50 p-2 text-xs text-red-700">{error}</p>}
      {returns.length === 0 ? <p className="mt-1 text-xs text-slate-500">No replacement return.</p> : returns.map((entry) => (
        <div key={entry.id} className="mt-2 rounded bg-slate-50 p-2 text-xs">
          <p><b>Return #{entry.id}</b> · {entry.status.replaceAll("_", " ")}</p>
          <p>{entry.reason} · Received {date(entry.received_at)} at {entry.received_location?.name || "—"}</p>
          {entry.resolution && <p>Inspection: {entry.resolution}{entry.inspection_notes ? ` · ${entry.inspection_notes}` : ""}</p>}
          {entry.cancellation_reason && <p>Cancelled: {entry.cancellation_reason}</p>}
          {entry.financial_warning && <p className="mt-1 text-red-700">{entry.financial_warning}</p>}
        </div>
      ))}
      {pending && !action && <div className="mt-2 flex gap-2"><button type="button" onClick={() => start("inspect")} className="rounded bg-emerald-700 px-3 py-1 text-xs text-white">Inspect</button><button type="button" onClick={() => start("cancel")} className="rounded bg-slate-700 px-3 py-1 text-xs text-white">Cancel Return</button></div>}
      {pending && action && <div className="mt-2 space-y-2 rounded border p-3">
        {action === "inspect" ? <><label className="block">Resolution<Select value={resolution} onChange={(event) => setResolution(event.target.value as ReplacementReturnResolution)} className="mt-1 w-full rounded border p-2"><option value="AVAILABLE">Available</option><option value="DAMAGED">Damaged</option><option value="WARRANTY">Warranty</option></Select></label><label className="block">Inspection notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 w-full rounded border p-2" /></label></> : <label className="block">Cancellation reason<textarea value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full rounded border p-2" /></label>}
        <div className="flex gap-2"><button type="button" disabled={busy} onClick={submitAction} className="rounded bg-[#0146AD] px-3 py-1 text-white disabled:opacity-50">{busy ? "Saving..." : "Confirm"}</button><button type="button" disabled={busy} onClick={() => setAction(null)} className="rounded border px-3 py-1">Close</button></div>
      </div>}
      <ReplacementReturnModal open={receiveOpen} serviceCase={serviceCase} onClose={() => setReceiveOpen(false)} onCreated={() => { void load(); onChanged(); }} />
    </div>
  );
}
