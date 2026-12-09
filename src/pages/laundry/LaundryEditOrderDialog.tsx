// Change an order after intake: due date, note, and each piece's colour, brand and condition.
// Items are changed in LaundryEditItemsDialog, only while the order has no money on it.
import { useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { btnPrimary, btnSecondary } from "./LaundryCommon";
import { CONDITION_PLACES, CONDITION_TYPES, narrow } from "./laundryFormat";

type Row = { colour: string; brand: string; type: string; location: string };

const rowOf = (piece: LaundryAny): Row => ({
  colour: piece.colour || "", brand: piece.brand || "",
  type: piece.conditions?.[0]?.type || "", location: piece.conditions?.[0]?.location || "",
});

export default function LaundryEditOrderDialog({ order, onDone, onClose }: {
  order: LaundryAny; onDone: () => void; onClose: () => void;
}) {
  const pieces: LaundryAny[] = (order.pieces || []).filter((p: LaundryAny) => p.status !== "CANCELLED" && p.status !== "DELIVERED");
  const startDue = String(order.promised_at_local || "").slice(0, 16);
  const [due, setDue] = useState(startDue);
  const [notes, setNotes] = useState(String(order.notes || ""));
  const [rows, setRows] = useState<Record<number, Row>>(() => Object.fromEntries(pieces.map((p) => [p.id, rowOf(p)])));
  const [busy, setBusy] = useState(false);
  const set = (id: number, patch: Partial<Row>) => setRows((all) => ({ ...all, [id]: { ...all[id], ...patch } }));

  // Only what was changed is sent, so untouched pieces keep every condition noted at intake.
  const changes = () => {
    const body: LaundryAny = {};
    if (due && due !== startDue) body.promised_at = due;
    if (notes !== String(order.notes || "")) body.notes = notes.trim();
    const edited = pieces.flatMap((p) => {
      const before = rowOf(p);
      const now = rows[p.id];
      const item: LaundryAny = {};
      if (now.colour !== before.colour) item.colour = now.colour.trim();
      if (now.brand !== before.brand) item.brand = now.brand.trim();
      if (now.type !== before.type || now.location !== before.location) {
        const rest = (p.conditions || []).slice(1);
        item.conditions = now.type ? [{ type: now.type, location: now.location || undefined }, ...rest] : rest;
      }
      return Object.keys(item).length ? [{ id: p.id, ...item }] : [];
    });
    if (edited.length) body.pieces = edited;
    return body;
  };
  const dirty = Object.keys(changes()).length > 0;

  const save = async () => {
    setBusy(true);
    try {
      await laundryApi.patchOrder(order.id, { ...changes(), version: order.version });
      toast.success("Order updated");
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not update the order."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-3" role="dialog" aria-label="Edit order">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-4 shadow-xl">
        <div className="mb-3 flex items-start justify-between">
          <div className="text-base font-bold text-[#102c57]">Edit order · {order.token_display ? `Token ${order.token_display}` : order.order_no}</div>
          <button type="button" aria-label="Close" className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="space-y-3 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="edit-due">Due date and time</label>
            <input id="edit-due" type="datetime-local" className={`${inputCls} h-10`} value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="edit-notes">Note</label>
            <input id="edit-notes" className={`${inputCls} h-10`} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {pieces.length ? (
            <div>
              <div className="mb-1 text-xs font-medium text-slate-600">Pieces still in the shop</div>
              <div className="max-h-72 space-y-2 overflow-y-auto rounded border border-slate-200 p-2">
                {pieces.map((p) => {
                  const row = rows[p.id];
                  const name = p.garment_label || `Piece ${p.piece_seq}`;
                  return (
                    <div key={p.id} className="border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                      <div className="mb-1 text-xs font-semibold text-[#102c57]">#{String(p.piece_seq).padStart(2, "0")} {name}</div>
                      <div className="flex flex-wrap items-center gap-1 text-xs">
                        <input className={`${narrow(inputCls)} h-8 w-24`} placeholder="Colour" aria-label={`Colour ${p.piece_seq}`} maxLength={30}
                          value={row.colour} onChange={(e) => set(p.id, { colour: e.target.value })} />
                        <input className={`${narrow(inputCls)} h-8 w-24`} placeholder="Brand" aria-label={`Brand ${p.piece_seq}`} maxLength={40}
                          value={row.brand} onChange={(e) => set(p.id, { brand: e.target.value })} />
                        <Select className={`${narrow(selectCls)} h-8 w-32`} aria-label={`Condition ${p.piece_seq}`} value={row.type}
                          onChange={(e) => set(p.id, { type: e.target.value, location: e.target.value ? row.location : "" })}>
                          <option value="">No issue</option>
                          {CONDITION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                        </Select>
                        {row.type ? (
                          <Select className={`${narrow(selectCls)} h-8 w-24`} aria-label={`Location ${p.piece_seq}`} value={row.location}
                            onChange={(e) => set(p.id, { location: e.target.value })}>
                            {CONDITION_PLACES.map((l) => <option key={l} value={l}>{l || "where?"}</option>)}
                          </Select>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
          <p className="text-xs text-slate-500">{order.items_locked ? `Items cannot be changed: ${order.items_locked}` : "Use Change items to add or remove clothes."}</p>
          <div className="flex gap-2">
            <button type="button" className={`${btnSecondary} flex-1`} disabled={busy} onClick={onClose}>Close</button>
            <button type="button" className={`${btnPrimary} flex-1`} disabled={busy || !dirty} onClick={() => void save()}>{busy ? "Saving…" : "Save changes"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
