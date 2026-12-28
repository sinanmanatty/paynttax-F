import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowRight, X } from "lucide-react";

import TableGridPicker, { kotsForTable, type TableGridRow } from "../TableGridPicker";
import { kotOpenAmount } from "../../../utils/kotOpenAmount";
import {
  buildTransferPlan,
  describeTransferError,
  transferTableKots,
  type TransferErrorInfo,
  type TransferKot,
  type TransferResult,
} from "../../../services/billing/tableTransferService";
import { currencySign, formatMoney } from "../../../utils/currency";
import { currencyDecimals } from "../../../utils/money";

type Props = {
  open: boolean;
  tables: TableGridRow[];
  // The server's active-KOT rows (GET /kot?include_active=true). Plan ids are
  // derived from these -- never from cart / local order state.
  activeKots: TransferKot[];
  onClose: () => void;
  // Called after the backend confirmed the move (refresh KOTs / state here).
  onTransferred: (result: TransferResult) => void | Promise<void>;
  // Called after a conflict so the parent reloads authoritative state.
  onRefresh: () => void | Promise<void>;
};

// Whole units for the card; three-decimal currencies keep their fils (3.750 is not "4").
const money = (n: number) => `${currencySign()}${currencyDecimals() === 3 ? formatMoney(Number(n || 0)) : Number(n || 0).toFixed(0)}`;

// Opened from the POS (TopNav) and from the waiter's phone, only when the BACKEND capability
// probe says the feature is on and this login may move tables. Step 1: pick an
// occupied source table. Step 2: pick an empty table (transfer) or occupied
// table (merge) of the same branch.
// Step 3: confirmation dialog -> one atomic POST. On a conflict it refreshes
// and asks the user to review again; it never resubmits on its own.
export default function TableTransferModal({ open, tables, activeKots, onClose, onTransferred, onRefresh }: Props) {
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [destId, setDestId] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<TransferErrorInfo | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const inFlight = useRef(false); // synchronous double-click guard (state lags a tick)

  useEffect(() => {
    if (!open) return;
    setSourceId(null);
    setDestId(null);
    setConfirming(false);
    setSubmitting(false);
    setError(null);
    setHint(null);
    inFlight.current = false;
  }, [open]);

  const source = tables.find((t) => t.id === sourceId) ?? null;
  const dest = tables.find((t) => t.id === destId) ?? null;
  const plan = useMemo(() => (sourceId == null ? null : buildTransferPlan(activeKots, sourceId)), [activeKots, sourceId]);

  const occupiedTables = useMemo(
    () => tables.filter((t) => kotsForTable(activeKots as never, t.id).length > 0),
    [tables, activeKots],
  );

  // Same tenant is implied by the API; same BRANCH is enforced by the server
  // and mirrored here so the cashier is never offered a table that will be
  // refused. An unassigned (legacy) source has no valid destination.
  const destinationOptions = useMemo(() => {
    if (!source || source.branch_id == null) return [];
    return tables.filter((t) => t.id !== source.id && t.branch_id === source.branch_id);
  }, [tables, source]);

  // A refresh can empty the source table (someone else billed/moved it).
  useEffect(() => {
    if (sourceId != null && plan && plan.kots.length === 0) {
      setSourceId(null);
      setDestId(null);
      setConfirming(false);
    }
  }, [plan, sourceId]);

  const handlePickSource = (t: TableGridRow) => {
    setError(null);
    setHint(null);
    if (kotsForTable(activeKots as never, t.id).length === 0) {
      setHint(`${t.name} has no active orders to transfer.`);
      return;
    }
    setSourceId(t.id);
    setDestId(null);
  };

  const destKots = useMemo(
    () => (destId == null ? [] : kotsForTable(activeKots as never, destId)),
    [activeKots, destId],
  );
  const isMerge = destKots.length > 0;

  const handlePickDest = (t: TableGridRow) => {
    setError(null);
    const targetKots = kotsForTable(activeKots as never, t.id);
    if (targetKots.some((k: any) => k.billing_state === "partially_billed")) {
      setHint(`${t.name} has partially billed KOTs and cannot be merged.`);
      return;
    }
    setHint(
      targetKots.length > 0
        ? `${t.name} is occupied (${targetKots.length} KOT${targetKots.length === 1 ? "" : "s"}) — confirming will merge both tables.`
        : null,
    );
    setDestId(t.id);
  };

  const submit = useCallback(async () => {
    if (inFlight.current || !plan || !source || !dest) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const result = await transferTableKots({
        source_table_id: source.id,
        destination_table_id: dest.id,
        expected_kot_ids: plan.kotIds,
        expected_order_ids: plan.orderIds,
        merge: isMerge,
      });
      const verb = result.merged || isMerge ? "Merged" : "Moved";
      const prep = result.merged || isMerge ? "into" : "to";
      toast.success(`${verb} ${result.kot_ids.length} KOT${result.kot_ids.length === 1 ? "" : "s"} from ${source.name} ${prep} ${dest.name}`);
      await onTransferred(result);
      onClose();
    } catch (err) {
      const info = describeTransferError(err);
      setError(info);
      setConfirming(false);
      if (info.refresh) {
        setDestId(null);
        try {
          await onRefresh();
        } catch {
          /* the parent already tolerates a failed refresh */
        }
      }
      toast.error(info.message);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }, [plan, source, dest, isMerge, onTransferred, onRefresh, onClose]);

  if (!open) return null;
  const count = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;
  // Tickets from before order-level charges belong to no order.
  const contents = plan && [count(plan.kots.length, "KOT round"), ...(plan.orderIds.length ? [count(plan.orderIds.length, "order")] : [])].join(" · ");

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F1F3F6]" role="dialog" aria-label="Transfer Table">
      <div className="flex items-center justify-between bg-[#0D47A1] px-3 py-3 text-white shadow sm:px-6">
        <span className="text-lg font-bold">Transfer Table</span>
        <button type="button" onClick={onClose} aria-label="Close" className="text-white/80 hover:text-white">
          <X size={22} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pt-4 sm:px-6 sm:pt-6">
        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error.message}
          </div>
        )}
        {hint && !error && (
          <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
            {hint}
          </div>
        )}

        {!source && (
          <>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">1. Pick the table to move</h2>
            {occupiedTables.length === 0 ? (
              <div className="p-10 text-center text-slate-400">No tables with active orders.</div>
            ) : (
              <TableGridPicker
                tables={occupiedTables}
                activeKots={activeKots as never}
                onSelectTable={handlePickSource}
                columnsClassName="grid-cols-2 pb-6 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8"
              />
            )}
          </>
        )}

        {source && plan && (
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-[360px_1fr]">
            <div className="rounded-lg border border-[#E0E0E0] bg-white p-4 lg:self-start">
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Moving from</h2>
                <button
                  type="button"
                  onClick={() => { setSourceId(null); setDestId(null); setHint(null); setError(null); }}
                  className="text-xs font-semibold text-[#1565C0] hover:underline"
                >
                  Change
                </button>
              </div>
              <div className="mb-3 text-2xl font-extrabold text-slate-900">{source.name}</div>
              <div className="text-xs font-semibold text-slate-500">{contents}</div>
              {/* A phone goes straight on to the tables. */}
              <ul className="mt-2 hidden space-y-2 sm:block" aria-label="KOT rounds to transfer">
                {plan.kots.map((k) => (
                  <li key={k.id} className="rounded-md border border-slate-200 px-3 py-2 text-sm">
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{k.kot_no || `KOT #${k.id}`}</span>
                      <span>{money(kotOpenAmount(k))}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {(k.items?.length ?? 0)} item{(k.items?.length ?? 0) === 1 ? "" : "s"}
                      {k.pos_order_id ? ` · Order #${k.pos_order_id}` : ""}
                    </div>
                  </li>
                ))}
              </ul>
              {plan.blockers.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs font-medium text-amber-800" aria-label="Transfer blockers">
                  {plan.blockers.map((b) => <li key={b}>{b}</li>)}
                </ul>
              )}
            </div>

            <div>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">2. Pick a destination table (empty = transfer, occupied = merge)</h2>
              {source.branch_id == null ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm font-medium text-amber-800">
                  {source.name} is not assigned to a branch yet, so it cannot be transferred. Ask an administrator to assign it in Table Master.
                </div>
              ) : destinationOptions.length === 0 ? (
                <div className="p-10 text-center text-slate-400">No other tables in this branch.</div>
              ) : (
                <TableGridPicker
                  tables={destinationOptions}
                  activeKots={activeKots as never}
                  selectedTableId={destId}
                  onSelectTable={handlePickDest}
                  columnsClassName="grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
                />
              )}
              {/* In reach however many tables there are. */}
              <div className="sticky bottom-0 -mx-3 mt-3 flex justify-end bg-[#F1F3F6] p-3">
                <button
                  type="button"
                  disabled={!dest || plan.blockers.length > 0 || plan.kots.length === 0}
                  onClick={() => setConfirming(true)}
                  className="h-11 rounded-md bg-[#1565C0] px-6 text-sm font-bold text-white transition hover:bg-[#0d4e9e] disabled:cursor-not-allowed disabled:bg-slate-300 max-sm:grow"
                >
                  {isMerge ? "Review merge" : "Review transfer"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {confirming && source && dest && plan && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-label="Confirm transfer">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-bold text-slate-900">
              {isMerge ? "Confirm table merge" : "Confirm table transfer"}
            </h3>
            <div className="mb-4 flex items-center justify-center gap-3 text-xl font-extrabold text-slate-900">
              <span>{source.name}</span>
              <ArrowRight size={20} className="text-slate-400" />
              <span>{dest.name}</span>
            </div>
            <p className="mb-1 text-center text-sm font-semibold text-slate-600">
              {contents}
              {isMerge ? ` + ${destKots.length} existing on ${dest.name}` : ""}
            </p>
            <p className="mb-5 text-center text-xs text-slate-500">
              {isMerge
                ? `All KOTs from ${source.name} will merge into ${dest.name} for one combined bill. Kitchen tickets are not re-sent.`
                : "Items, prices, charges and kitchen tickets stay exactly as they are - only the table changes."}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirming(false)}
                className="h-11 flex-1 rounded-md border border-slate-300 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={submit}
                className="h-11 flex-1 rounded-md bg-emerald-600 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {submitting ? (isMerge ? "Merging…" : "Transferring…") : (isMerge ? "Confirm merge" : "Confirm transfer")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
