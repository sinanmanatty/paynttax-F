// Laundry Offers: create, edit, switch on/off and archive offers, with how often each was used.
// An order keeps the offer and discount it was billed with; editing an offer never changes history.
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, LaundryShell, btnDanger, btnPrimary, btnSecondary, tdCls, thCls } from "./LaundryCommon";
import { ActiveField, Choice, EditButton, Field, FormSection, MasterDrawer } from "./LaundryMasterUi";
import { money } from "./laundryFormat";
import { useCanEditMasters } from "./useCanEditMasters";

import Select from "../../components/common/Select";
function Chip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-medium ${on ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-[#0146AD]"}`}>
      {label}
    </button>
  );
}

const TYPES: [string, string][] = [
  ["percentage", "Percentage discount"], ["fixed", "Fixed amount discount"], ["service", "Service discount"],
  ["first_order", "First order discount"], ["coupon", "Coupon code"], ["min_order", "Minimum order discount"],
  ["festival", "Festival / date offer"],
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
// Local calendar date. toISOString() is UTC, which in India is still yesterday until 05:30.
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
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
  const isAdmin = useCanEditMasters();
  // Staff make and change offers of their own branch only.
  const ownBranch = isAdmin ? null : branches.find((b) => b.own) ?? null;
  const canCreate = isAdmin || ownBranch !== null;
  const branchNames = (ids: number[]) => (ids.length ? ids.map((id) => branches.find((b) => b.id === id)?.name ?? "Branch").join(", ") : "All branches");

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
    <LaundryShell tabs="laundryMasters" title="Offers" subtitle={`Discounts staff can apply on new orders. Orders keep the discount they were given.${ownBranch ? ` You can make and change offers for ${ownBranch.name} only.` : ""}`}
      actions={<>
        <label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived</label>
        {canCreate ? <button type="button" className={btnPrimary} onClick={() => setDraft({ ...blank(), branch_ids: ownBranch ? [ownBranch.id] : [] })}><Plus size={15} aria-hidden="true" />Create Offer</button> : null}
      </>}>
      <MasterDrawer wide open={!!draft} title={draft?.id ? "Edit Offer" : "Create Offer"} onClose={() => setDraft(null)}
        onSubmit={() => void save()} saving={busy} submitLabel={draft?.id ? "Save" : "Create"}
        disabled={!draft || draft.name.trim().length < 2 || !(Number(draft.discount_value) > 0)}>
        {draft ? (
          <>
            <FormSection title="Offer">
              <Field label="Offer name" required htmlFor="offer-name">
                <input id="offer-name" className={inputCls} maxLength={80} value={draft.name} placeholder="e.g. Diwali 10% off"
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Offer type">
                  <Select className={selectCls} aria-label="Offer type" value={draft.offer_type} onChange={(e) => setDraft({ ...draft, offer_type: e.target.value })}>
                    {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    {/* Express was removed: an old express offer still shows its saved type. */}
                    {draft.offer_type === "express" ? <option value="express">Express promotion (no longer used)</option> : null}
                  </Select>
                </Field>
                <Field label="Customers">
                  <Select className={selectCls} aria-label="Customers" value={draft.offer_type === "first_order" ? "new" : draft.customer_scope}
                    disabled={draft.offer_type === "first_order"} onChange={(e) => setDraft({ ...draft, customer_scope: e.target.value })}>
                    <option value="all">All customers</option><option value="new">New customers (first order)</option><option value="existing">Returning customers</option>
                  </Select>
                </Field>
              </div>
              <Field label="Description" htmlFor="offer-description" help="For staff; not printed.">
                <input id="offer-description" className={inputCls} maxLength={300} value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </Field>
            </FormSection>
            <FormSection title="Discount">
              {!fixedKind ? (
                <Choice label="Discount as" value={draft.discount_kind} onChange={(v) => setDraft({ ...draft, discount_kind: v })} options={[
                  { value: "percent", label: "Percentage (%)", help: "Share of the order" },
                  { value: "fixed", label: "Fixed amount", help: "Same amount off" },
                ]} />
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={`Discount ${(fixedKind ? draft.offer_type === "percentage" : draft.discount_kind === "percent") ? "(%)" : "amount"}`} required htmlFor="offer-value">
                  <input id="offer-value" className={`${inputCls} text-right`} inputMode="decimal" value={draft.discount_value}
                    onChange={(e) => setDraft({ ...draft, discount_value: e.target.value.replace(/[^0-9.]/g, "") })} />
                </Field>
                <Field label="Maximum discount" htmlFor="offer-max" help="Empty = no limit.">
                  <input id="offer-max" className={`${inputCls} text-right`} inputMode="decimal" placeholder="No limit" value={draft.max_discount}
                    onChange={(e) => setDraft({ ...draft, max_discount: e.target.value.replace(/[^0-9.]/g, "") })} />
                </Field>
                <Field label="Minimum order amount" htmlFor="offer-min" help="Empty = any order.">
                  <input id="offer-min" className={`${inputCls} text-right`} inputMode="decimal" value={draft.min_order_amount}
                    onChange={(e) => setDraft({ ...draft, min_order_amount: e.target.value.replace(/[^0-9.]/g, "") })} />
                </Field>
                <Field label="Coupon code" required={draft.offer_type === "coupon"} htmlFor="offer-code" help="Staff type it on New Order.">
                  <input id="offer-code" className={`${inputCls} font-mono uppercase`} maxLength={30} value={draft.coupon_code}
                    onChange={(e) => setDraft({ ...draft, coupon_code: e.target.value.toUpperCase().replace(/\s/g, "") })} />
                </Field>
              </div>
            </FormSection>
            <FormSection title="Valid">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Start date" htmlFor="offer-start">
                  <input id="offer-start" type="date" className={inputCls} value={draft.start_date} onChange={(e) => setDraft({ ...draft, start_date: e.target.value })} />
                </Field>
                <Field label="Expiry date" htmlFor="offer-end" help="Empty = no end.">
                  <input id="offer-end" type="date" className={inputCls} value={draft.end_date} onChange={(e) => setDraft({ ...draft, end_date: e.target.value })} />
                </Field>
              </div>
              <ActiveField checked={draft.is_active} onChange={(on) => setDraft({ ...draft, is_active: on })}
                help="Inactive offers are not offered on New Order." />
            </FormSection>
            <FormSection title="Applies to">
              <Field label={`Services${draft.offer_type === "service" ? " (choose at least one)" : ""}`} help="None chosen = all services.">
                <div className="flex flex-wrap gap-1.5">{services.map((s) => (
                  <Chip key={s.id} on={draft.service_ids.includes(s.id)} label={s.name}
                    onClick={() => setDraft({ ...draft, service_ids: toggle(draft.service_ids, s.id) })} />))}</div>
              </Field>
              {ownBranch ? (
                <Field label="Branches"><p className="text-sm text-slate-700">{ownBranch.name} only (your branch).</p></Field>
              ) : branches.length > 1 ? (
                <Field label="Branches" help="None chosen = all branches.">
                  <div className="flex flex-wrap gap-1.5">{branches.map((b) => (
                    <Chip key={b.id} on={draft.branch_ids.includes(b.id)} label={b.name}
                      onClick={() => setDraft({ ...draft, branch_ids: toggle(draft.branch_ids, b.id) })} />))}</div>
                </Field>
              ) : null}
            </FormSection>
          </>
        ) : null}
      </MasterDrawer>

      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[900px]">
            <thead><tr>{["Offer", "Type", "Discount", "Min order", "Valid", "Status", "Used", "Discount given", "Sales", ""].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td className={tdCls}><div className="font-semibold">{o.name}</div>{o.coupon_code ? <div className="font-mono text-[11px]">{o.coupon_code}</div> : null}{branches.length > 1 ? <div className="text-[11px] text-slate-500">{branchNames(o.branch_ids || [])}</div> : null}</td>
                  <td className={tdCls}>{o.type_label}</td>
                  <td className={tdCls}>{o.discount_kind === "percent" ? `${o.discount_value}%` : money(o.discount_value)}{o.max_discount ? <div className="text-[11px] text-slate-500">max {money(o.max_discount)}</div> : null}</td>
                  <td className={tdCls}>{o.min_order_amount ? money(o.min_order_amount) : "-"}</td>
                  <td className={tdCls}>{o.start_date} → {o.end_date || "no end"}</td>
                  <td className={tdCls}><span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[o.status] ?? ""}`}>{o.status}</span></td>
                  <td className={`${tdCls} text-right`}>{o.times_used}</td>
                  <td className={`${tdCls} text-right`}>{money(o.total_discount)}</td>
                  <td className={`${tdCls} text-right`}>{money(o.sales)}</td>
                  <td className={tdCls}>
                    {o.is_archived || !(isAdmin || o.editable) ? null : (
                      <div className="flex items-center justify-end gap-1">
                        <EditButton label={`Edit ${o.name}`} onClick={() => edit(o)} allowed />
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
