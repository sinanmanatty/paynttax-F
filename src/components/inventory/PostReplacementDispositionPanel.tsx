import { useCallback, useEffect, useRef, useState } from "react";
import {
  getPostReplacementDispositions,
  startPostReplacementDisposition,
  transitionPostReplacementDisposition,
  type PostReplacementDispositionView,
} from "../../services/inventory/inventoryUnitService";
import { readWithRetry } from "../../utils/readRetry";

type Props = { unitId: number };

const labels: Record<string, string> = {
  SEND_FOR_REPAIR: "Send for Repair",
  START_REFURBISHMENT: "Start Refurbishment",
  START_INSPECTION: "Start Inspection / QC",
  SUPPLIER_WARRANTY_RETURN: "Supplier Warranty Return",
  MARK_DAMAGED: "Mark Damaged",
  SCRAP: "Mark Scrap",
  MARK_REPAIRED: "Mark Repaired",
  READY_FOR_QC: "Ready for QC",
  QC_PASSED: "QC Passed / Release to Stock",
  QC_FAILED: "QC Failed",
  SUPPLIER_REPAIRED: "Supplier Repaired / Send to QC",
  SUPPLIER_REPLACED: "Supplier Replaced Unit",
  SUPPLIER_CREDITED: "Supplier Issued Credit",
  SUPPLIER_REJECTED_RETURNED: "Supplier Rejected / Unit Returned",
};

const value = (input?: string | number | null) => input === null || input === undefined || input === ""
  ? "—"
  : String(input).replaceAll("_", " ");
const date = (input?: string | null) => input ? input.slice(0, 10) : "—";

export default function PostReplacementDispositionPanel({ unitId }: Props) {
  const [view, setView] = useState<PostReplacementDispositionView | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const keys = useRef(new Map<string, string>());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await readWithRetry(() => getPostReplacementDispositions(unitId));
      setView(response.data?.data ?? null);
      setError("");
    } finally {
      setLoading(false);
    }
  }, [unitId]);

  useEffect(() => {
    setError("");
    void load().catch((requestError) => {
      setError(requestError?.response?.data?.detail || "Unable to load disposition history");
    });
  }, [load]);

  const submit = async (action: string) => {
    if (["SCRAP", "MARK_DAMAGED", "SUPPLIER_REPLACED", "SUPPLIER_CREDITED"].includes(action)) {
      if (!window.confirm(`${labels[action] || action}? This lifecycle decision is recorded permanently.`)) return;
    }
    const keyName = `${view?.current?.id || unitId}:${action}`;
    let key = keys.current.get(keyName);
    if (!key) {
      key = crypto.randomUUID();
      keys.current.set(keyName, key);
    }
    setBusy(action);
    setError("");
    try {
      const payload = { action, notes: notes.trim() || null, idempotency_key: key };
      if (view?.current && view.current.state !== "COMPLETED") {
        await transitionPostReplacementDisposition(view.current.id, payload);
      } else {
        await startPostReplacementDisposition(unitId, payload);
      }
      keys.current.delete(keyName);
      setNotes("");
      await load();
    } catch (requestError: unknown) {
      const responseError = requestError as { response?: { data?: { detail?: string } } };
      setError(responseError.response?.data?.detail || "Unable to record disposition action");
    } finally {
      setBusy("");
    }
  };

  const current = view?.current;
  const replacement = current?.replacement ?? view?.replacement;
  const originalInvoice = current?.original_invoice ?? view?.original_invoice;
  const location = current?.location ?? view?.location;
  const actions = view?.allowed_actions || [];

  return (
    <section className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-4">
      <div>
        <h3 className="font-semibold text-indigo-950">Post-Replacement Disposition</h3>
        <p className="text-xs text-indigo-700">Physical-device recovery. Original replacement and invoice history stay unchanged.</p>
      </div>
      {error && <div className="flex items-center justify-between gap-3 rounded bg-red-50 px-3 py-2 text-xs text-red-700"><span>{error}</span><button type="button" onClick={() => void load().catch((requestError) => setError(requestError?.response?.data?.detail || "Unable to load disposition history"))} className="font-medium underline">Retry</button></div>}
      {loading && !view && <p className="text-slate-500">Loading disposition...</p>}
      {view && (
        <>
          <div className="grid grid-cols-2 gap-3 rounded border border-indigo-100 bg-white p-3 text-xs sm:grid-cols-3">
            <div><b>Current Status</b><p>{value(view.unit_status)}</p></div>
            <div><b>Custody</b><p>{value(view.custody)}</p></div>
            <div><b>Sellability</b><p className={view.sellable ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>{view.sellable ? "SELLABLE" : "NOT SELLABLE"}</p></div>
            <div><b>Replacement Case</b><p>{view.replacement_case_id ? `#${view.replacement_case_id}` : "—"}</p></div>
            <div><b>Disposition</b><p>{value(current?.disposition_type)}</p></div>
            <div><b>Inspection / QC</b><p>{value(current?.state)}</p></div>
            <div><b>Supplier Outcome</b><p>{value(current?.supplier_outcome)}</p></div>
            <div><b>Classification</b><p>{value(current?.resale_classification)}</p></div>
            <div><b>Final Resale Eligibility</b><p>{current?.resale_eligible ? "ELIGIBLE" : "NOT ELIGIBLE"}</p></div>
            <div><b>Original Customer</b><p>{value(originalInvoice?.customer_name)}</p></div>
            <div><b>Original Invoice</b><p>{value(originalInvoice?.invoice_no)}</p></div>
            <div><b>Replacement Date</b><p>{date(replacement?.replacement_date)}</p></div>
            <div><b>Warranty</b><p>{replacement ? `${date(replacement.warranty_start)} – ${date(replacement.warranty_end)}` : "—"}</p></div>
            <div><b>Location</b><p>{value(location?.name)}</p></div>
            <div><b>Completed</b><p>{date(current?.completed_at)}</p></div>
          </div>

          {actions.length > 0 && (
            <div className="space-y-2 rounded border border-indigo-100 bg-white p-3">
              <label className="block text-xs font-medium">Disposition / inspection notes
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 min-h-16 w-full rounded border border-slate-300 p-2" />
              </label>
              <div className="flex flex-wrap gap-2">
                {actions.map((action) => (
                  <button key={action} type="button" disabled={Boolean(busy)} onClick={() => void submit(action)} className="rounded bg-indigo-700 px-3 py-2 text-xs font-medium text-white disabled:opacity-50">
                    {busy === action ? "Saving..." : labels[action] || value(action)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {view.history.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase text-slate-600">Disposition history</h4>
              {view.history.map((entry) => (
                <article key={entry.id} className="rounded border border-slate-200 bg-white p-3 text-xs">
                  <div className="flex justify-between gap-3"><b>{value(entry.disposition_type)}</b><span>{value(entry.state)}</span></div>
                  <p className="text-slate-500">Started {date(entry.started_at)}{entry.completed_at ? ` · Completed ${date(entry.completed_at)}` : ""}</p>
                  {entry.actions.map((action) => <p key={action.id} className="mt-1"><b>{labels[action.action_type] || value(action.action_type)}:</b> {action.notes || `${value(action.previous_unit_status)} to ${value(action.new_unit_status)}`}</p>)}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
