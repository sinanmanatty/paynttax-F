import { useCallback, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import {
  getInventoryUnitServiceHistory,
  getInventoryUnitReplacementLineage,
  openInventoryUnitServiceCase,
  replaceInventoryUnit,
  restockInventoryUnit,
  updateInventoryUnitServiceCase,
  type InventoryUnitDetail,
  type InventoryUnitServiceCase,
  type InventoryUnitReplacementLineage,
  type ServiceCaseStatus,
  type ServiceResolution,
  type WarrantyDecision,
} from "../../services/inventory/inventoryUnitService";
import SelectReplacementInventoryUnitModal from "./SelectReplacementInventoryUnitModal";
import ReplacementReturnPanel from "./ReplacementReturnPanel";
import ReplacementLineageTimeline from "./ReplacementLineageTimeline";
import PostReplacementDispositionPanel from "./PostReplacementDispositionPanel";
import { readWithRetry } from "../../utils/readRetry";
import Select from "../common/Select";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Props = {
  unit: InventoryUnitDetail;
  onClose: () => void;
  /** The shop repairs sold units (company switch). */
  repairJobs?: boolean;
  /** The unit went back into stock: the caller reloads it. */
  onRestocked?: () => void;
};

const date = (value?: string | null) => value ? value.slice(0, 10) : "—";
const label = (value?: string | null) => value ? value.replaceAll("_", " ") : "—";

const nextStatuses: Record<ServiceCaseStatus, ServiceCaseStatus[]> = {
  OPEN: ["IN_INSPECTION"],
  IN_INSPECTION: ["APPROVED", "REJECTED"],
  APPROVED: ["RESOLVED"],
  REJECTED: ["RESOLVED"],
  RESOLVED: [],
};

export default function InventoryUnitServiceCaseDrawer({ unit, onClose, repairJobs = false, onRestocked }: Props) {
  const [history, setHistory] = useState<InventoryUnitServiceCase[]>([]);
  const [lineage, setLineage] = useState<InventoryUnitReplacementLineage | null>(null);
  const [issue, setIssue] = useState("");
  const [notes, setNotes] = useState("");
  const [decision, setDecision] = useState<WarrantyDecision | "">("");
  const [resolution, setResolution] = useState<ServiceResolution | "">("");
  const [status, setStatus] = useState<ServiceCaseStatus | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [replacementOpen, setReplacementOpen] = useState(false);
  const [replacementKey, setReplacementKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmRestock, setConfirmRestock] = useState(false);
  // The case rows carry the unit's current status; the `unit` prop can be older than the last action here.
  const ownCase = [...history].reverse().find((entry) => entry.inventory_unit_id === unit.id);
  const unitStatus = (ownCase?.unit_status || unit.status).toLowerCase();
  const soldUnit = unitStatus === "sold";
  const held = unitStatus === "warranty" || unitStatus === "damaged";
  const canOpenServiceCase = held || (soldUnit && repairJobs);
  const hasReplacementHistory = Boolean(
    unit.replacement?.service_case_id || unit.replacement_origin?.service_case_id,
  );
  const customerWarranty = lineage?.effective_warranty ?? (hasReplacementHistory ? null : {
    warranty_start: unit.warranty_start,
    warranty_end: unit.warranty_end,
    under_warranty: unit.under_warranty,
    eligibility_reason: unit.eligibility_reason,
  });
  const statusLabel = label(unitStatus).toUpperCase();
  const sellabilityNote = soldUnit || unitStatus === "available" ? "" : " · Not Sellable";

  const activeCase = useMemo(
    () => [...history].reverse().find((entry) => entry.status !== "RESOLVED") || null,
    [history],
  );

  const load = useCallback(() => {
    setError("");
    setLoading(true);
    return readWithRetry(() => Promise.all([
      getInventoryUnitServiceHistory(unit.id),
      getInventoryUnitReplacementLineage(unit.id),
    ]))
      .then(([historyResponse, lineageResponse]) => {
        setHistory(historyResponse.data?.data || []);
        setLineage(lineageResponse.data?.data || null);
      })
      .catch((requestError) => setError(requestError?.response?.data?.detail || "Unable to load service history"))
      .finally(() => setLoading(false));
  }, [unit.id]);

  // A repair job on the customer's own unit can be closed from any step. A unit that was returned in the
  // middle of a job can only have the job closed.
  const statusChoices: ServiceCaseStatus[] = !activeCase ? []
    : unitStatus === "warranty" ? nextStatuses[activeCase.status]
    : soldUnit ? [...nextStatuses[activeCase.status].filter((entry) => entry !== "RESOLVED"), "RESOLVED"]
    : ["RESOLVED"];
  const canRestock = held && !activeCase && !hasReplacementHistory && !loading;

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    setNotes(activeCase?.inspection_notes || "");
    setDecision(activeCase?.warranty_decision || "");
    setResolution(activeCase?.resolution || "");
    setStatus("");
  }, [activeCase]);

  const submitOpen = async () => {
    if (!issue.trim()) { setError("Issue is required"); return; }
    setBusy(true); setError("");
    try { await openInventoryUnitServiceCase(unit.id, issue.trim()); setIssue(""); await load(); }
    catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || "Unable to open service case");
    } finally { setBusy(false); }
  };

  const submitRestock = async () => {
    setBusy(true); setError("");
    try {
      await restockInventoryUnit(unit.id);
      setConfirmRestock(false);
      onRestocked?.();
    } catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || "Unable to move the unit to stock");
    } finally { setBusy(false); }
  };

  const submitUpdate = async (nextStatus: ServiceCaseStatus | "" = status) => {
    if (!activeCase) return;
    if (nextStatus === "RESOLVED" && !resolution) { setError("Resolution is required"); return; }
    setBusy(true); setError("");
    try {
      await updateInventoryUnitServiceCase(activeCase.id, {
        ...(nextStatus ? { status: nextStatus } : {}),
        inspection_notes: notes || null,
        ...(decision ? { warranty_decision: decision } : {}),
        ...(resolution ? { resolution } : {}),
      });
      await load();
    } catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || "Unable to update service case");
    } finally { setBusy(false); }
  };

  const openReplacement = () => {
    setError("");
    setReplacementKey(crypto.randomUUID());
    setReplacementOpen(true);
  };

  const submitReplacement = async (replacement: InventoryUnitDetail, replacementReason: string) => {
    if (!activeCase) return;
    setBusy(true); setError("");
    try {
      await replaceInventoryUnit(activeCase.id, {
        replacement_unit_id: replacement.id,
        replacement_reason: replacementReason,
        warranty_policy: "REMAINING_ORIGINAL",
        idempotency_key: replacementKey,
      });
      setReplacementOpen(false);
      await load();
    } catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || "Unable to issue replacement");
    } finally { setBusy(false); }
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[60] flex justify-end bg-black/30" role="dialog" aria-modal="true">
      <div className="h-full w-full max-w-2xl overflow-y-auto bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#0146AD] px-5 py-4 text-white">
          <div><h2 className="font-semibold">{hasReplacementHistory ? "Service / Replacement History" : soldUnit ? "Repair Job" : "Warranty / Service Case"}</h2><p className="text-xs text-white/75">{statusLabel}{sellabilityNote}</p></div>
          <button type="button" onClick={onClose} aria-label="Close service case"><X size={18} /></button>
        </div>
        <div className="space-y-5 p-5 text-sm">
          {loading && <p className="text-slate-500">Loading service history...</p>}
          {error && <div className="flex items-center justify-between gap-3 rounded bg-red-50 px-3 py-2 text-red-700"><span>{error}</span><button type="button" onClick={() => void load()} className="font-medium underline">Retry</button></div>}
          <section className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-4">
            <div><b>Product</b><p>{unit.product.name}</p></div>
            <div><b>Brand / Model</b><p>{[unit.product.brand, unit.product.model].filter(Boolean).join(" / ") || "—"}</p></div>
            <div><b>IMEI1</b><p>{unit.imei1 || "—"}</p></div><div><b>IMEI2</b><p>{unit.imei2 || "—"}</p></div>
            <div><b>Serial</b><p>{unit.serial_number || "—"}</p></div><div><b>Unit Status</b><p className="font-semibold text-amber-700">{statusLabel}{sellabilityNote}</p></div>
            <div><b>Customer Warranty</b><p>{customerWarranty ? `${date(customerWarranty.warranty_start)} – ${date(customerWarranty.warranty_end)}` : "Unavailable"}</p></div>
            <div><b>Eligibility</b><p>{customerWarranty ? (customerWarranty.under_warranty ? "Under Warranty" : label(customerWarranty.eligibility_reason)) : "Unavailable"}</p></div>
          </section>

          <ReplacementLineageTimeline lineage={lineage} />

          {(unit.replacement?.service_case_id || unit.post_replacement_disposition) && (
            <PostReplacementDispositionPanel unitId={unit.id} />
          )}

          {!activeCase && canOpenServiceCase && (
            <section className="space-y-2 rounded-lg border border-slate-200 p-4">
              <h3 className="font-semibold">{soldUnit ? "Receive for Repair" : "Open Service Case"}</h3>
              {soldUnit && <p className="text-xs text-slate-500">The unit stays the customer's. No sales return, no stock or accounts entry.</p>}
              <textarea value={issue} onChange={(event) => setIssue(event.target.value)} placeholder="Issue" className="min-h-24 w-full rounded border border-slate-300 p-3" />
              <button type="button" disabled={busy} onClick={submitOpen} className="rounded bg-[#0146AD] px-4 py-2 text-white disabled:opacity-50">Open Case</button>
            </section>
          )}

          {activeCase && (
            <section className="space-y-3 rounded-lg border border-slate-200 p-4">
              <div><b>Case #{activeCase.id}</b><p className="text-slate-500">Opened {date(activeCase.opened_at)} · {label(activeCase.status)}</p></div>
              <div><b>Issue</b><p>{activeCase.issue}</p></div>
              <label className="block"><span className="font-medium">Inspection Notes</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 min-h-24 w-full rounded border border-slate-300 p-3" /></label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label><span className="font-medium">Warranty Decision</span><Select value={decision} onChange={(event) => setDecision(event.target.value as WarrantyDecision | "")} className="mt-1 w-full rounded border p-2"><option value="">Not decided</option><option value="UNDER_WARRANTY">Under Warranty</option><option value="OUT_OF_WARRANTY">Out of Warranty</option></Select></label>
                <label><span className="font-medium">Next Status</span><Select value={status} onChange={(event) => setStatus(event.target.value as ServiceCaseStatus | "")} className="mt-1 w-full rounded border p-2"><option value="">Keep {label(activeCase.status)}</option>{statusChoices.map((entry) => <option key={entry} value={entry}>{label(entry)}</option>)}</Select></label>
                <label><span className="font-medium">Resolution</span><Select value={resolution} onChange={(event) => setResolution(event.target.value as ServiceResolution | "")} className="mt-1 w-full rounded border p-2"><option value="">Not set</option>{["REPAIRED", "NO_REPAIR", "WARRANTY_REJECTED", "OTHER"].map((entry) => <option key={entry} value={entry}>{label(entry)}</option>)}</Select></label>
              </div>
              <button type="button" disabled={busy} onClick={() => void submitUpdate()} className="rounded bg-[#0146AD] px-4 py-2 text-white disabled:opacity-50">Save</button>
              {soldUnit && (
                <button type="button" disabled={busy} onClick={() => void submitUpdate("RESOLVED")} className="ml-2 rounded bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">Give Back to Customer</button>
              )}
              {activeCase.status === "APPROVED" && !activeCase.replacement_unit_id && lineage?.replacement_eligible && (
                <button type="button" disabled={busy} onClick={openReplacement} className="ml-2 rounded bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">Issue Replacement</button>
              )}
            </section>
          )}

          {canRestock && (
            <section className="space-y-2 rounded-lg border border-slate-200 p-4">
              <h3 className="font-semibold">Move to Stock</h3>
              <p className="text-xs text-slate-500">For a repaired or good unit: it can be sold again, or sent to the supplier with a Purchase Return.</p>
              {confirmRestock ? (
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={submitRestock} className="rounded bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">Yes, move to stock</button>
                  <button type="button" disabled={busy} onClick={() => setConfirmRestock(false)} className="rounded border border-slate-300 px-4 py-2">Cancel</button>
                </div>
              ) : (
                <button type="button" disabled={busy} onClick={() => setConfirmRestock(true)} className="rounded border border-emerald-700 px-4 py-2 font-medium text-emerald-700 disabled:opacity-50">Move to Stock</button>
              )}
            </section>
          )}

          <section><h3 className="mb-2 font-semibold">Service History</h3>{history.length === 0 ? <p className="text-slate-500">No service history.</p> : <div className="space-y-2">{history.map((entry) => <article key={entry.id} className="rounded-lg border border-slate-200 p-3"><div className="flex justify-between"><b>Case #{entry.id}</b><span>{label(entry.status)}</span></div><p className="text-xs text-slate-500">Opened {date(entry.opened_at)}{entry.resolved_at ? ` · Resolved ${date(entry.resolved_at)}` : ""}</p><p className="mt-1">{entry.issue}</p><p className="text-xs">Warranty: {label(entry.warranty_decision)} · Resolution: {label(entry.resolution)}</p>{entry.inspection_notes && <p className="mt-1 text-xs text-slate-600">Inspection: {entry.inspection_notes}</p>}{entry.replacement_unit && <div className="mt-2 rounded bg-emerald-50 p-2 text-xs"><b>Replacement:</b> {entry.replacement_unit.imei1 || entry.replacement_unit.serial_number || `Unit #${entry.replacement_unit.id}`} · {date(entry.replacement_completed_at)}<br />Reason: {entry.replacement_reason || "—"}<br />Customer warranty: {date(entry.replacement_warranty_start)} – {date(entry.replacement_warranty_end)}<ReplacementReturnPanel serviceCase={entry} onChanged={load} /></div>}</article>)}</div>}</section>
        </div>
      </div>
      {replacementOpen && activeCase && <SelectReplacementInventoryUnitModal open={replacementOpen} original={unit} busy={busy} submissionError={error} onClose={() => setReplacementOpen(false)} onConfirm={submitReplacement} />}
    </div>
  );
}
