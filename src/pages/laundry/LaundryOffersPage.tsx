// Laundry Offers: create, edit, switch on/off and archive offers, with how often each was used.
// An order keeps the offer and discount it was billed with; editing an offer never changes history.
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, LaundryShell, btnDanger, btnPrimary, btnSecondary, cardCls, tdCls, thCls } from "./LaundryCommon";
import { money } from "./laundryFormat";

import Select from "../../components/common/Select";
const TYPES: [string, string][] = [
  ["percentage", "Percentage discount"], ["fixed", "Fixed amount discount"], ["service", "Service discount"],
  ["first_order", "First order discount"], ["coupon", "Coupon code"], ["min_order", "Minimum order discount"],
  ["express", "Express promotion"], ["festival", "Festival / date offer"],
];
const STATUS_TONE: Record<string, string> = {
  ACTIVE: "bg-green-50 text-green-700 border-green-200", UPCOMING: "bg-blue-50 text-blue-700 border-blue-200",
  EXPIRED: "bg-slate-100 text-slate-600 border-slate-200", INACTIVE: "bg-amber-50 text-amber-700 border-amber-200",
  ARCHIVED: "bg-slate-100 text-slate-500 border-slate-200",
};

type Draft = {
  id?: number; name: string; description: string; offer_type: string; discount_kind: string; discount_value: string;
  max_discount: string; min_order_amount: string; service_ids: number[]; branch_ids: number[]; customer_scope: string;
  coupon_code: string; start_date: string; end_date: string; is_active: boolean;
};
const today = () => new Date().toISOString().slice(0, 10);
const blank = (): Draft => ({
  name: "", description: "", offer_type: "percentage", discount_kind: "percent", discount_value: "", max_discount: "",
  min_order_amount: "", service_ids: [], branch_ids: [], customer_scope: "all", coupon_code: "", start_date: today(),
  end_date: "", is_active: true,
});

export default function LaundryOffersPage() {
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [services, setServices] = useState<LaundryAny[]>([]);
  const [branches, setBranches] = useState<LaundryAny[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    laundryApi.offers(showArchived).then((d: LaundryAny) => setRows(d || []))
      .catch((error) => toast.error(apiErrorMessage(error, "Could not load offers.")));
  }, [showArchived]);
  useEffect(load, [load]);
  useEffect(() => {
    laundryApi.services().then((d: LaundryAny) => setServices((d || []).filter((s: LaundryAny) => s.is_active))).catch(() => setServices([]));
    laundryApi.branches().then((d: LaundryAny) => setBranches(d || [])).catch(() => setBranches([]));
  }, []);

  const edit = (o: LaundryAny) => setDraft({
    id: o.id, name: o.name, description: o.description || "", offer_type: o.offer_type, discount_kind: o.discount_kind,
    discount_value: String(o.discount_value), max_discount: o.max_discount != null ? String(o.max_discount) : "",
    min_order_amount: o.min_order_amount ? String(o.min_order_amount) : "", service_ids: o.service_ids || [],
    branch_ids: o.branch_ids || [], customer_scope: o.customer_scope, coupon_code: o.coupon_code || "",
    start_date: o.start_date || today(), end_date: o.end_date || "", is_active: o.is_active,
  });

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const kind = draft.offer_type === "percentage" ? "percent" : draft.offer_type === "fixed" ? "fixed" : draft.discount_kind;
      await laundryApi.saveOffer({
        name: draft.name, description: draft.description || null, offer_type: draft.offer_type, discount_kind: kind,
        discount_value: Number(draft.discount_value) || 0, max_discount: draft.max_discount ? Number(draft.max_discount) : null,
        min_order_amount: Number(draft.min_order_amount) || 0, service_ids: draft.service_ids, branch_ids: draft.branch_ids,
        customer_scope: draft.customer_scope, coupon_code: draft.coupon_code || null, start_date: draft.start_date,
        end_date: draft.end_date || null, is_active: draft.is_active,
      }, draft.id);
      toast.success("Offer saved");
      setDraft(null);
      load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the offer."));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const fixedKind = draft?.offer_type === "percentage" || draft?.offer_type === "fixed";

  return (
    <LaundryShell tabs="laundryMasters" title="Offers" subtitle="Discounts staff can apply on new orders. Orders keep the discount they were given."
      actions={<>
        <label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived</label>
        <button type="button" className={btnPrimary} onClick={() => setDraft(blank())}>Create offer</button>
      </>}>
      {draft ? (
        <div className={`${cardCls} mb-3`}>
          <h2 className="mb-2 text-sm font-semibold text-[#102c57]">{draft.id ? "Edit offer" : "New offer"}</h2>
          <div className="grid gap-2 md:grid-cols-4">
            <div className="md:col-span-2"><label className="mb-1 block text-xs text-slate-600">Offer name *</label>
              <input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Offer type</label>
              <Select className={selectCls} value={draft.offer_type} onChange={(e) => setDraft({ ...draft, offer_type: e.target.value })}>
                {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select></div>
            {!fixedKind ? (
              <div><label className="mb-1 block text-xs text-slate-600">Discount as</label>
                <Select className={selectCls} value={draft.discount_kind} onChange={(e) => setDraft({ ...draft, discount_kind: e.target.value })}>
                  <option value="percent">Percentage (%)</option><option value="fixed">Fixed amount</option>
                </Select></div>
            ) : null}
            <div><label className="mb-1 block text-xs text-slate-600">Discount value *</label>
              <input className={inputCls} inputMode="decimal" value={draft.discount_value} onChange={(e) => setDraft({ ...draft, discount_value: e.target.value })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Maximum discount</label>
              <input className={inputCls} inputMode="decimal" placeholder="No limit" value={draft.max_discount} onChange={(e) => setDraft({ ...draft, max_discount: e.target.value })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Minimum order amount</label>
              <input className={inputCls} inputMode="decimal" value={draft.min_order_amount} onChange={(e) => setDraft({ ...draft, min_order_amount: e.target.value })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Coupon code{draft.offer_type === "coupon" ? " *" : ""}</label>
              <input className={inputCls} value={draft.coupon_code} onChange={(e) => setDraft({ ...draft, coupon_code: e.target.value.toUpperCase() })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Start date</label>
              <input type="date" className={inputCls} value={draft.start_date} onChange={(e) => setDraft({ ...draft, start_date: e.target.value })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Expiry date</label>
              <input type="date" className={inputCls} value={draft.end_date} onChange={(e) => setDraft({ ...draft, end_date: e.target.value })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Customers</label>
              <Select className={selectCls} value={draft.offer_type === "first_order" ? "new" : draft.customer_scope} disabled={draft.offer_type === "first_order"}
                onChange={(e) => setDraft({ ...draft, customer_scope: e.target.value })}>
                <option value="all">All customers</option><option value="new">New customers (first order)</option><option value="existing">Returning customers</option>
              </Select></div>
            <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} /> Active</label></div>
            <div className="md:col-span-4"><label className="mb-1 block text-xs text-slate-600">Description</label>
              <input className={inputCls} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></div>
            <div className="md:col-span-2">
              <div className="mb-1 text-xs text-slate-600">Applies to services {draft.offer_type === "service" ? "*" : "(none ticked = all services)"}</div>
              <div className="flex flex-wrap gap-2">{services.map((s) => (
                <label key={s.id} className="flex items-center gap-1 text-xs"><input type="checkbox" checked={draft.service_ids.includes(s.id)}
                  onChange={() => setDraft({ ...draft, service_ids: toggle(draft.service_ids, s.id) })} /> {s.name}</label>))}</div>
            </div>
            <div className="md:col-span-2">
              <div className="mb-1 text-xs text-slate-600">Branches (none ticked = all branches)</div>
              <div className="flex flex-wrap gap-2">{branches.map((b) => (
                <label key={b.id} className="flex items-center gap-1 text-xs"><input type="checkbox" checked={draft.branch_ids.includes(b.id)}
                  onChange={() => setDraft({ ...draft, branch_ids: toggle(draft.branch_ids, b.id) })} /> {b.name}</label>))}</div>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" className={btnPrimary} disabled={busy || draft.name.trim().length < 2 || !(Number(draft.discount_value) > 0)} onClick={() => void save()}>Save offer</button>
            <button type="button" className={btnSecondary} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      ) : null}

      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[900px]">
            <thead><tr>{["Offer", "Type", "Discount", "Min order", "Valid", "Status", "Used", "Discount given", "Sales", ""].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td className={tdCls}><div className="font-semibold">{o.name}</div>{o.coupon_code ? <div className="font-mono text-[11px]">{o.coupon_code}</div> : null}</td>
                  <td className={tdCls}>{o.type_label}</td>
                  <td className={tdCls}>{o.discount_kind === "percent" ? `${o.discount_value}%` : money(o.discount_value)}{o.max_discount ? <div className="text-[11px] text-slate-500">max {money(o.max_discount)}</div> : null}</td>
                  <td className={tdCls}>{o.min_order_amount ? money(o.min_order_amount) : "-"}</td>
                  <td className={tdCls}>{o.start_date} → {o.end_date || "no end"}</td>
                  <td className={tdCls}><span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[o.status] ?? ""}`}>{o.status}</span></td>
                  <td className={`${tdCls} text-right`}>{o.times_used}</td>
                  <td className={`${tdCls} text-right`}>{money(o.total_discount)}</td>
                  <td className={`${tdCls} text-right`}>{money(o.sales)}</td>
                  <td className={tdCls}>
                    {o.is_archived ? null : (
                      <div className="flex gap-1">
                        <button type="button" className={btnSecondary} onClick={() => edit(o)}>Edit</button>
                        <button type="button" className={btnSecondary} onClick={() => laundryApi.offerStatus(o.id, !o.is_active).then(load)
                          .catch((error) => toast.error(apiErrorMessage(error, "Failed.")))}>{o.is_active ? "Deactivate" : "Activate"}</button>
                        <button type="button" className={btnDanger} onClick={() => window.confirm(o.times_used ? `Archive ${o.name}? It stays in the history of its orders.` : `Delete ${o.name}?`)
                          && laundryApi.removeOffer(o.id).then((r: LaundryAny) => { toast.success(r?.message || "Done"); load(); })
                            .catch((error) => toast.error(apiErrorMessage(error, "Failed.")))}>{o.times_used ? "Archive" : "Delete"}</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>No offers yet. Create one to give discounts on new orders.</Empty>}
    </LaundryShell>
  );
}
