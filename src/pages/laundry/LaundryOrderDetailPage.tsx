// Laundry order detail: pieces, mark ready / undo, handover (partial delivery) with
// payment through the existing Receipt, payment collection, cancellation, reprint
// and the ready message (spec v5 sections 9.7, 10, 11.8, 12).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Copy, Printer } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import {
  isPrintablePayment, longDate, printLaundryReceipt, printLaundryTags, printOrderReceipt, printPaymentReceipt, printTokenSlip, type PrintChannel,
} from "../../utils/laundryPrint";
import { LaundryShell, StatusBadge, btnDanger, btnPrimary, btnSecondary, cardCls, tdCls, thCls } from "./LaundryCommon";
import { money, shortDateTime, narrow, paymentLabel, printsTokens, slipWord } from "./laundryFormat";
import { printOrderInvoice } from "./LaundryBillingPage";
import { STAGE_LABEL } from "./LaundryDeliveryPage";

const ORDER_TYPE_LABEL: Record<string, string> = {
  walk_in: "Walk-in", pickup: "Customer pickup", delivery: "Home delivery", pickup_delivery: "Pickup & delivery",
};

export default function LaundryOrderDetailPage() {
  const { id } = useParams();
  const orderId = Number(id);
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const permissions = useAuthStore((s) => s.permissions);
  const can = (p: string) => hasPermission(permissions, p);
  const [order, setOrder] = useState<LaundryAny>(null);
  const [loadError, setLoadError] = useState("");
  const [boot, setBoot] = useState<LaundryAny>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState({ method: "CASH", amount: 0, bankId: null as number | null });
  const [collectedBy, setCollectedBy] = useState<"customer" | "other">("customer");
  const [collectorName, setCollectorName] = useState("");
  const [verification, setVerification] = useState("token");
  const [overrideReason, setOverrideReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [handoverKey, setHandoverKey] = useState(newRequestKey("ho"));
  const [dueEdit, setDueEdit] = useState("");
  // Piece notes after confirmation (spec section 8.4 PATCH: colour, brand, conditions; never lines or prices).
  const [pieceEdit, setPieceEdit] = useState<{ id: number; colour: string; type: string; location: string } | null>(null);
  const [notesEdit, setNotesEdit] = useState<string | null>(null);
  // Receipt id of the payment taken on this screen (first print of it is not a reprint).
  const [lastReceiptId, setLastReceiptId] = useState<number | null>(null);

  const load = useCallback(() => {
    laundryApi.order(orderId)
      .then((data: LaundryAny) => {
        setOrder(data);
        setSelected(new Set((data.pieces || []).filter((p: LaundryAny) => p.status === "READY").map((p: LaundryAny) => p.id)));
        setPay((current) => ({ ...current, amount: Number(data.invoice?.balance || 0) }));
      })
      // Another branch's or another tenant's order answers "not found" (branch isolation): show it on the page.
      .catch((error) => setLoadError(apiErrorMessage(error, "Order not found.")));
  }, [orderId]);

  useEffect(load, [load]);
  useEffect(() => {
    laundryApi.bootstrap().then(setBoot).catch(() => setBoot(null));
  }, []);

  const run = async (action: () => Promise<LaundryAny>, success: string) => {
    setBusy(true);
    try {
      const result = await action();
      toast.success(success);
      if (result?.order) setOrder(result.order);
      load();
      return result;
    } catch (error) {
      toast.error(apiErrorMessage(error, "The action failed."));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const reprint = async (kind: "receipt" | "tags", channel: PrintChannel, garmentIds?: number[]) => {
    try {
      const payload = await laundryApi.printPayload(orderId, kind, garmentIds);
      const reprintTag = kind === "tags" && !!garmentIds?.length;
      const ok = kind === "receipt" ? await printLaundryReceipt(payload, channel) : await printLaundryTags(payload, channel, reprintTag);
      await laundryApi.printEvent(orderId, { kind, result: ok ? (channel === "qz" ? "printed" : "browser") : "failed", garment_ids: garmentIds, reprint: true });
      if (!ok) toast.error("Printing failed. Try Browser print.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the print data."));
    }
  };

  // Reprint of the customer token / order slip: reads the saved order, never allocates a token.
  const reprintSlip = async (channel: PrintChannel) => {
    try {
      const payload = await laundryApi.printPayload(orderId, "receipt");
      const ok = await printTokenSlip(payload, channel, true);
      const kind = order?.token_mode === "single" ? "tags" : "slip";
      await laundryApi.printEvent(orderId, { kind, result: ok ? (channel === "qz" ? "printed" : "browser") : "failed", reprint: true });
      if (!ok) toast.error("Printing failed. Try Browser print.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the print data."));
    }
  };

  // Customer order receipt reprint: bill, advance and balance as of now.
  const reprintOrderReceipt = async (channel: PrintChannel) => {
    try {
      const payload = await laundryApi.printPayload(orderId, "receipt");
      const ok = await printOrderReceipt(payload, channel, true);
      await laundryApi.printEvent(orderId, { kind: "slip", result: ok ? (channel === "qz" ? "printed" : "browser") : "failed", reprint: true });
      if (!ok) toast.error("Printing failed. Try Browser print.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the print data."));
    }
  };

  // Receipt of one recorded payment (read only: printing never records a payment).
  const printPayment = async (payment: LaundryAny, channel: PrintChannel, reprint: boolean) => {
    if (!isPrintablePayment(payment)) return;
    try {
      const payload = await laundryApi.printPayload(orderId, "receipt");
      const ok = await printPaymentReceipt(payload, payment, channel, reprint);
      await laundryApi.printEvent(orderId, { kind: "slip", result: ok ? (channel === "qz" ? "printed" : "browser") : "failed", reprint });
      if (!ok) toast.error("Printing failed. Try Browser print.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the print data."));
    }
  };

  const copyReadyMessage = async () => {
    try {
      const msg = await laundryApi.readyMessage(orderId);
      await navigator.clipboard?.writeText(msg.text);
      toast.success("Ready message copied");
      window.open(msg.whatsapp_url, "_blank", "noopener");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not build the message."));
    }
  };

  const readyIds = useMemo(() => (order?.pieces || []).filter((p: LaundryAny) => p.status === "READY").map((p: LaundryAny) => p.id), [order]);
  if (!order) {
    return (
      <LaundryShell title="Order" actions={<button type="button" className={btnSecondary} onClick={() => navigate("/laundry/orders")}>Back</button>}>
        <p className={`text-sm ${loadError ? "text-red-600" : "text-slate-500"}`}>{loadError || "Loading…"}</p>
      </LaundryShell>
    );
  }

  const toggle = (pid: number) => setSelected((s) => {
    const next = new Set(s);
    if (next.has(pid)) next.delete(pid); else next.add(pid);
    return next;
  });
  const chosen = Array.from(selected);
  const chosenReceived = (order.pieces || []).filter((p: LaundryAny) => selected.has(p.id) && p.status === "RECEIVED").map((p: LaundryAny) => p.id);
  const modes = boot?.payment?.modes || [{ code: "CASH", label: "Cash", needs_bank: false }];
  const needsBank = modes.find((m: LaundryAny) => m.code === pay.method)?.needs_bank;
  const open = !order.is_cancelled && order.status !== "DELIVERED";
  const handoverFocus = search.get("tab") === "handover";
  // An order made with no token is verified by receipt QR or mobile.
  const verifyBy = order.token_no == null && verification === "token" ? "receipt_qr" : verification;
  const hasTokenColumn = order.token_mode === "single" || order.token_mode === "category";

  return (
    <LaundryShell
      title={`${order.token_display ? `Token ${order.token_display} · ` : ""}${order.order_no}`}
      subtitle={`${longDate(order.token_date)} · ${order.customer_name} · ${order.customer_mobile}${order.branch_name ? ` · ${order.branch_name}` : ""}`}
      actions={
        <>
          <button type="button" className={btnSecondary} onClick={() => navigate("/laundry/orders")}>Back</button>
          <button type="button" className={btnSecondary} onClick={() => void reprintSlip("browser")}>
            <Printer size={14} /> Bag copy
          </button>
          <button type="button" className={btnSecondary} onClick={() => void reprintOrderReceipt("browser")}><Printer size={14} /> Receipt</button>
          <button type="button" className={btnSecondary} onClick={() => void reprintOrderReceipt("qz")}>Receipt (QZ Tray)</button>
          {order.token_mode === "category" || order.token_mode === "piece" ? (
            <button type="button" className={btnSecondary} onClick={() => void reprint("tags", "browser")}><Printer size={14} /> {slipWord(order)}</button>
          ) : null}
          <button type="button" className={btnSecondary} onClick={() => void reprintSlip("qz")}>Bag copy (QZ Tray)</button>
          {order.token_mode === "category" || order.token_mode === "piece" ? (
            <button type="button" className={btnSecondary} onClick={() => void reprint("tags", "qz")}>QZ {slipWord(order).toLowerCase()}</button>
          ) : null}
          <button type="button" className={btnSecondary} onClick={() => void copyReadyMessage()}><Copy size={14} /> Ready message</button>
          {order.billed ? (
            <>
              <button type="button" className={btnSecondary} onClick={() => void printOrderInvoice(orderId, "browser", true)}><Printer size={14} /> Invoice</button>
              <button type="button" className={btnSecondary} onClick={() => void printOrderInvoice(orderId, "qz", true)}>Invoice (QZ Tray)</button>
            </>
          ) : null}
        </>
      }
    >
      <div className="mb-3 grid gap-3 md:grid-cols-4">
        <div className={cardCls}><div className="text-xs text-slate-500">Status</div><StatusBadge status={order.status} />
          {!order.tags_printed && !order.is_cancelled ? <div className="mt-1 text-[11px] font-semibold text-amber-700">{slipWord(order)} not printed</div> : null}</div>
        <div className={cardCls}><div className="text-xs text-slate-500">Received / Delivery</div>
          <div className="text-sm">{shortDateTime(order.received_at_local)}</div><div className="text-sm font-semibold">{shortDateTime(order.promised_at_local)}</div></div>
        <div className={cardCls}><div className="text-xs text-slate-500">Total · Paid so far</div>
          <div className="text-sm">{money(order.grand_total)} · {money(order.invoice?.paid)}</div>
          <div className="text-xs text-slate-500">Invoice {order.invoice?.invoice_no ?? "-"}</div></div>
        <div className={cardCls}><div className="text-xs text-slate-500">Balance to pay · {paymentLabel(order)}</div><div className="text-lg font-bold text-[#102c57]">{money(order.invoice?.balance)}</div></div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${order.billed ? "border-green-200 bg-green-50 text-green-700" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
          {order.billed ? `Billed ${shortDateTime(order.billed_at)}` : "Not billed"}
        </span>
        {order.billable && can("LAUNDRY_DELIVERY") ? (
          <button type="button" className={btnPrimary} onClick={() => navigate(`/laundry/billing?order=${order.id}`)}>Go to Billing</button>
        ) : null}
        <span className="text-slate-600">{ORDER_TYPE_LABEL[order.order_type] || "Walk-in"}</span>
        {order.delivery_stage ? (
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#102c57]">{STAGE_LABEL[order.delivery_stage] || order.delivery_stage}</span>
        ) : null}
        {order.offer_name ? <span className="text-green-700">Offer: {order.offer_name} (-{money(order.offer_discount)})</span> : null}
      </div>
      {order.order_type && order.order_type !== "walk_in" ? (
        <div className={`${cardCls} mb-3 grid gap-2 text-sm md:grid-cols-2`}>
          {order.pickup?.address ? (
            <div><div className="text-xs font-semibold text-[#102c57]">Pickup</div>
              <div>{order.pickup.address}</div>
              <div className="text-xs text-slate-500">{[order.pickup.date, order.pickup.slot, order.pickup.contact, order.pickup.staff_name, order.pickup.notes].filter(Boolean).join(" · ")}</div></div>
          ) : null}
          {order.delivery?.address ? (
            <div><div className="text-xs font-semibold text-[#102c57]">Delivery</div>
              <div>{order.delivery.address}</div>
              <div className="text-xs text-slate-500">{[order.delivery.date, order.delivery.slot, order.delivery.staff_name, order.delivery.notes].filter(Boolean).join(" · ")}</div></div>
          ) : null}
          <div className="md:col-span-2"><button type="button" className="text-xs font-semibold text-[#0146AD]" onClick={() => navigate("/laundry/delivery")}>Open Pickup & Delivery</button></div>
        </div>
      ) : null}

      <div className="mb-3 overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[720px]">
          <thead><tr>{["", "#", hasTokenColumn ? "Token" : null, "Tag", "Garment", "Notes", "Status", ""].filter((h) => h !== null)
            .map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr></thead>
          <tbody>
            {(order.pieces || []).map((p: LaundryAny) => (
              <tr key={p.id}>
                <td className={tdCls}><input type="checkbox" aria-label={`Select ${p.tag_code}`} checked={selected.has(p.id)}
                  disabled={p.status === "DELIVERED" || p.status === "CANCELLED"} onChange={() => toggle(p.id)} /></td>
                <td className={tdCls}>{String(p.piece_seq).padStart(2, "0")}</td>
                {hasTokenColumn ? <td className={`${tdCls} font-bold text-[#102c57]`}>{p.token ?? "-"}</td> : null}
                <td className={`${tdCls} font-mono`}>{p.tag_code}</td>
                <td className={tdCls}>{p.garment_label}</td>
                <td className={tdCls}>
                  {pieceEdit && pieceEdit.id === p.id ? (
                    <div className="flex flex-wrap items-center gap-1">
                      <input className={`${narrow(inputCls)} h-7 w-20`} placeholder="Colour" value={pieceEdit.colour}
                        onChange={(e) => setPieceEdit((cur) => (cur ? { ...cur, colour: e.target.value } : cur))} />
                      <select className={`${narrow(selectCls)} h-7 w-32`} aria-label="Condition" value={pieceEdit.type}
                        onChange={(e) => setPieceEdit((cur) => (cur ? { ...cur, type: e.target.value } : cur))}>
                        <option value="">No issue</option>
                        {["stain", "tear", "hole", "missing button", "colour fade", "burn", "shrink", "other"].map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <select className={`${narrow(selectCls)} h-7 w-24`} aria-label="Location" value={pieceEdit.location}
                        onChange={(e) => setPieceEdit((cur) => (cur ? { ...cur, location: e.target.value } : cur))}>
                        {["", "collar", "cuff", "front", "back", "sleeve", "pocket", "hem"].map((l) => <option key={l} value={l}>{l || "where?"}</option>)}
                      </select>
                    </div>
                  ) : (
                    <>{[p.colour, ...(p.conditions || []).map((c: LaundryAny) => [c.type, c.location].filter(Boolean).join(" - "))].filter(Boolean).join(", ") || "-"}</>
                  )}
                </td>
                <td className={tdCls}><StatusBadge status={p.status} /></td>
                <td className={tdCls}>
                  {open && (p.status === "RECEIVED" || p.status === "READY") ? (
                    pieceEdit && pieceEdit.id === p.id ? (
                      <div className="flex gap-1">
                        <button type="button" className={btnSecondary} disabled={busy}
                          onClick={() => {
                            const edit = pieceEdit;
                            if (!edit) return;
                            void run(async () => {
                            const updated = await laundryApi.patchOrder(orderId, {
                              version: order.version,
                              pieces: [{ id: p.id, colour: edit.colour || null,
                                conditions: edit.type ? [{ type: edit.type, location: edit.location || undefined }] : [] }],
                            });
                            setPieceEdit(null);
                            return { order: updated };
                            }, "Piece notes saved");
                          }}>Save</button>
                        <button type="button" className={btnSecondary} onClick={() => setPieceEdit(null)}>Cancel</button>
                      </div>
                    ) : (
                      <button type="button" className="text-xs font-semibold text-[#0146AD]"
                        onClick={() => setPieceEdit({ id: p.id, colour: p.colour ?? "", type: p.conditions?.[0]?.type ?? "", location: p.conditions?.[0]?.location ?? "" })}>
                        Edit notes
                      </button>
                    )
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {can("LAUNDRY_PROCESS") ? (
            <>
              <button type="button" className={btnSecondary} disabled={busy} onClick={() => void run(() => laundryApi.ready(orderId, "all", order.version), "All pieces ready")}>Mark all ready</button>
              <button type="button" className={btnSecondary} disabled={busy || !chosenReceived.length}
                onClick={() => void run(() => laundryApi.ready(orderId, chosenReceived, order.version), "Selected pieces ready")}>Mark selected ready</button>
              <button type="button" className={btnSecondary} disabled={busy || !chosen.length}
                onClick={() => {
                  const reason = window.prompt("Reason for moving the selected ready pieces back?") || "";
                  if (reason.trim().length >= 3) void run(() => laundryApi.unready(orderId, chosen, reason, order.version), "Moved back");
                }}>Undo ready</button>
            </>
          ) : null}
          {printsTokens(order) ? (
            <button type="button" className={btnSecondary} disabled={!chosen.length} onClick={() => void reprint("tags", "browser", chosen)}>
              Reprint {slipWord(order).toLowerCase()} for selected
            </button>
          ) : null}
        </div>
      ) : null}

      {open && can("LAUNDRY_DELIVERY") ? (
        <div className={`${cardCls} mb-3 ${handoverFocus ? "ring-2 ring-[#0146AD]/30" : ""}`}>
          <h2 className="mb-2 text-sm font-semibold text-[#102c57]">Hand over ({chosen.length} of {order.pieces_total - order.pieces_delivered} remaining, {readyIds.length} ready)</h2>
          {!order.billed && boot?.settings?.billing_before_handover !== false ? (
            <p className="mb-2 rounded-md bg-amber-50 p-2 text-xs font-semibold text-amber-800">
              Bill this order first{order.billable ? " on the Billing page" : " (when every piece is ready)"}. Handing over without billing needs an override reason.
            </p>
          ) : null}
          <div className="grid gap-2 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-slate-600">Collect now</label>
              <input className={inputCls} inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: Number(e.target.value) || 0 })} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">Mode</label>
              <select className={selectCls} value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value, bankId: null })}>
                {modes.map((m: LaundryAny) => <option key={m.code} value={m.code}>{m.label}</option>)}
              </select>
            </div>
            {needsBank ? (
              <div>
                <label className="mb-1 block text-xs text-slate-600">Bank</label>
                <select className={selectCls} value={pay.bankId ?? ""} onChange={(e) => setPay({ ...pay, bankId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Choose bank</option>
                  {(boot?.payment?.banks || []).map((b: LaundryAny) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            ) : null}
            <div>
              <label className="mb-1 block text-xs text-slate-600">Verified by</label>
              <select className={selectCls} value={verifyBy} onChange={(e) => setVerification(e.target.value)}>
                {order.token_no != null ? <option value="token">Token</option> : null}
                <option value="receipt_qr">Receipt QR</option><option value="mobile">Mobile</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">Collected by</label>
              <select className={selectCls} value={collectedBy} onChange={(e) => setCollectedBy(e.target.value as "customer" | "other")}>
                <option value="customer">Customer</option><option value="other">Someone else</option>
              </select>
            </div>
            {collectedBy === "other" ? (
              <div><label className="mb-1 block text-xs text-slate-600">Name *</label>
                <input className={inputCls} value={collectorName} onChange={(e) => setCollectorName(e.target.value)} /></div>
            ) : null}
            {can("LAUNDRY_OVERRIDE") ? (
              <div className="md:col-span-2"><label className="mb-1 block text-xs text-slate-600">Override reason (balance due or pieces not ready)</label>
                <input className={inputCls} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} /></div>
            ) : null}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={busy || !chosen.length || (needsBank && pay.amount > 0 && !pay.bankId)}
              onClick={async () => {
                const result = await run(() => laundryApi.handover(orderId, {
                  idempotency_key: handoverKey, garment_ids: chosen, version: order.version,
                  payment: pay.amount > 0 ? { method: pay.method, amount: pay.amount, bank_id: pay.bankId } : null,
                  collected_by: collectedBy, collected_by_name: collectorName || null, verification: verifyBy,
                  override: overrideReason.trim().length >= 3, override_reason: overrideReason || null,
                }), "Handed over");
                setHandoverKey(newRequestKey("ho"));
                if (result) setOverrideReason("");
              }}>HAND OVER {chosen.length} PIECES</button>
            {can("RECEIPT") ? (
              <button type="button" className={btnSecondary} disabled={busy || pay.amount <= 0 || (needsBank && !pay.bankId)}
                onClick={async () => {
                  const result = await run(() => laundryApi.payment(orderId, {
                    method: pay.method, amount: pay.amount, bank_id: pay.bankId, idempotency_key: newRequestKey("pay"),
                  }), "Payment saved. Print its receipt from Payments.");
                  if (result?.recorded_receipt_id) setLastReceiptId(result.recorded_receipt_id);
                }}>Take payment only</button>
            ) : null}
          </div>
        </div>
      ) : null}

      {open ? (
        <div className={`${cardCls} mb-3 flex flex-wrap items-end gap-2`}>
          <div>
            <label className="mb-1 block text-xs text-slate-600">Change due date</label>
            <input type="datetime-local" className={inputCls} value={dueEdit} onChange={(e) => setDueEdit(e.target.value)} />
          </div>
          <div className="min-w-[220px] flex-1">
            <label className="mb-1 block text-xs text-slate-600">Order notes</label>
            <input className={inputCls} value={notesEdit ?? order.notes ?? ""} onChange={(e) => setNotesEdit(e.target.value)} />
          </div>
          <button type="button" className={btnSecondary} disabled={busy || (!dueEdit && notesEdit === null)}
            onClick={() => void run(async () => {
              const updated = await laundryApi.patchOrder(orderId, {
                ...(dueEdit ? { promised_at: dueEdit } : {}), ...(notesEdit !== null ? { notes: notesEdit } : {}), version: order.version,
              });
              setDueEdit("");
              setNotesEdit(null);
              return { order: updated };
            }, "Order updated")}>Save changes</button>
        </div>
      ) : null}

      {!order.is_cancelled && order.pieces_delivered === 0 && can("LAUNDRY_CANCEL") ? (
        <div className={`${cardCls} mb-3 flex flex-wrap items-end gap-2`}>
          <div className="min-w-[260px] flex-1">
            <label className="mb-1 block text-xs text-slate-600">Cancel order: reason (payments are reversed through the existing receipt and invoice cancellation)</label>
            <input className={inputCls} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          </div>
          <button type="button" className={btnDanger} disabled={busy || cancelReason.trim().length < 3}
            onClick={() => window.confirm(`Cancel ${order.order_no}?`) &&
              void run(() => laundryApi.cancel(orderId, cancelReason, newRequestKey("cx")), "Order cancelled")}>Cancel order</button>
        </div>
      ) : null}

      <div className={`${cardCls} mb-3`}>
        <h3 className="mb-1 text-sm font-semibold text-[#102c57]">
          Payments <span className="font-normal text-slate-500">· {paymentLabel(order)}</span>
        </h3>
        {(order.payments || []).length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr>{["Date", "Receipt", "Method", "Amount", "Paid after", "Balance after", ""].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {(order.payments || []).map((p: LaundryAny) => (
                  <tr key={`${p.ref_type}-${p.ref_id}`} className={lastReceiptId === p.ref_id && p.ref_type === "receipt" ? "bg-green-50" : ""}>
                    <td className={tdCls}>{shortDateTime(p.at_local)}</td>
                    <td className={tdCls}>{p.receipt_no || (p.kind === "advance" ? "Advance at order" : `#${p.ref_id}`)}</td>
                    <td className={tdCls}>{p.method}</td>
                    <td className={`${tdCls} text-right`}>{money(p.amount)}</td>
                    <td className={`${tdCls} text-right`}>{money(p.paid_after)}</td>
                    <td className={`${tdCls} text-right`}>{money(p.balance_after)}</td>
                    <td className={`${tdCls} text-right`}>
                      {p.cancelled ? <span className="text-xs font-semibold text-red-600">Cancelled</span> : (
                        <span className="flex justify-end gap-1">
                          <button type="button" className={`${btnSecondary} h-7`} onClick={() => void printPayment(p, "browser", lastReceiptId !== p.ref_id)}>
                            <Printer size={12} /> Receipt
                          </button>
                          <button type="button" className={`${btnSecondary} h-7`} onClick={() => void printPayment(p, "qz", lastReceiptId !== p.ref_id)}>QZ</button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-slate-500">No payment yet.</p>}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className={cardCls}>
          <h3 className="mb-1 text-sm font-semibold text-[#102c57]">Lines</h3>
          {(order.lines || []).map((l: LaundryAny) => (
            <div key={l.id} className="flex justify-between text-sm"><span>{l.description} × {Number(l.qty)}</span><span>{money(l.amount)}</span></div>
          ))}
          {(order.addons || []).map((a: LaundryAny) => (
            <div key={a.id} className="flex justify-between text-sm"><span>+ {a.name} × {Number(a.qty)}</span><span>{money(a.amount)}</span></div>
          ))}
          {order.cancel_reason ? <p className="mt-2 text-xs text-red-600">Cancelled: {order.cancel_reason}</p> : null}
        </div>
        <div className={cardCls}>
          <h3 className="mb-1 text-sm font-semibold text-[#102c57]">History</h3>
          <div className="max-h-64 overflow-y-auto text-xs">
            {(order.events || []).map((e: LaundryAny, i: number) => (
              <div key={i} className="border-b border-slate-100 py-1">{shortDateTime(e.at)} · {e.event}{e.to_status ? ` → ${e.to_status}` : ""} · {e.username || ""} {e.note ? `· ${e.note}` : ""}</div>
            ))}
          </div>
        </div>
      </div>
    </LaundryShell>
  );
}
