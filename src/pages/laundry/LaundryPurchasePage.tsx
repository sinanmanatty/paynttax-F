// Laundry Purchase: supplies bought for the shop (detergent, softener, hangers, covers ...).
// They are business purchases, never customer-sale items. Saving uses the existing Purchase,
// Supplier, Tax Master, stock and supplier Payment modules (backend laundryPurchaseService).
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, newRequestKey, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, LaundryShell, PaymentBadge, btnPrimary, btnSecondary, cardCls, tdCls, thCls } from "./LaundryCommon";
import { money, narrow } from "./laundryFormat";

const KINDS: [string, string][] = [
  ["consumable", "Laundry Consumable"], ["packaging", "Laundry Packaging"], ["accessory", "Laundry Accessory"], ["other", "Other Laundry Supply"],
];
const UNITS = ["Litre", "Kg", "Packet", "Bottle", "Piece", "Box", "Roll", "Can", "Nos"];
const TABS: [string, string][] = [
  ["", "Dashboard"], ["new", "New Purchase"], ["history", "Purchase History"], ["suppliers", "Suppliers"], ["items", "Consumable Items"],
];
const PAY_MODES: [string, string][] = [["CASH", "Cash"], ["BANK", "Bank"], ["UPI", "UPI"], ["CARD", "Card"]];

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className={cardCls}><div className="text-xs text-slate-500">{label}</div><div className="text-lg font-bold text-[#102c57]">{value}</div></div>;
}

function PayFields({ value, onChange, banks }: { value: LaundryAny; onChange: (v: LaundryAny) => void; banks: LaundryAny[] }) {
  return (
    <>
      <div><label className="mb-1 block text-xs text-slate-600">Payment method</label>
        <select className={selectCls} value={value.method} onChange={(e) => onChange({ ...value, method: e.target.value, bankId: null })}>
          {PAY_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></div>
      {value.method !== "CASH" ? (
        <div><label className="mb-1 block text-xs text-slate-600">Bank account</label>
          <select className={selectCls} value={value.bankId ?? ""} onChange={(e) => onChange({ ...value, bankId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Choose bank</option>{banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select></div>
      ) : null}
    </>
  );
}

export default function LaundryPurchasePage() {
  const { tab = "", id } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState<LaundryAny[]>([]);
  const [suppliers, setSuppliers] = useState<LaundryAny[]>([]);
  const [taxes, setTaxes] = useState<LaundryAny[]>([]);
  const [banks, setBanks] = useState<LaundryAny[]>([]);
  const [report, setReport] = useState<LaundryAny>(null);
  const [history, setHistory] = useState<LaundryAny[]>([]);
  const [filters, setFilters] = useState({ supplier_id: "", payment_status: "", from_date: "", to_date: "" });
  const [detail, setDetail] = useState<LaundryAny>(null);
  const [busy, setBusy] = useState(false);
  const active = id ? "view" : tab;

  const loadMasters = useCallback(() => {
    laundryApi.consumables().then((d: LaundryAny) => setItems(d || [])).catch(() => setItems([]));
    laundryApi.suppliers().then((d: LaundryAny) => setSuppliers(d || [])).catch(() => setSuppliers([]));
  }, []);
  useEffect(() => {
    loadMasters();
    laundryApi.bootstrap().then((b: LaundryAny) => setBanks(b?.payment?.banks || [])).catch(() => null);
    laundryApi.purchaseTaxes().then((t: LaundryAny) => setTaxes(t || [])).catch(() => setTaxes([]));
  }, [loadMasters]);
  useEffect(() => {
    if (active === "") laundryApi.purchaseReport({}).then(setReport).catch((e) => toast.error(apiErrorMessage(e, "Could not load.")));
    if (active === "history") {
      laundryApi.purchases(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)))
        .then((d: LaundryAny) => setHistory(d?.items || [])).catch((e) => toast.error(apiErrorMessage(e, "Could not load.")));
    }
    if (active === "view" && id) laundryApi.purchase(Number(id)).then(setDetail).catch((e) => toast.error(apiErrorMessage(e, "Not found.")));
  }, [active, id, filters]);

  // ── New purchase ──
  const blankLine = () => ({ product_id: 0, qty: 1, rate: 0, discount_pct: 0 });
  const [form, setForm] = useState({ supplier_id: "", purchase_date: new Date().toISOString().slice(0, 10), invoice_number: "",
    discount_amount: 0, payment_status: "UNPAID", amount_paid: 0, notes: "", key: newRequestKey("lp") });
  const [pay, setPay] = useState<LaundryAny>({ method: "CASH", bankId: null });
  const [lines, setLines] = useState<LaundryAny[]>([blankLine()]);
  const byProduct = useMemo(() => Object.fromEntries(items.map((i) => [i.product_id, i])), [items]);
  const lineTotal = (l: LaundryAny) => Number(l.qty || 0) * Number(l.rate || 0) * (1 - Number(l.discount_pct || 0) / 100);
  const subTotal = lines.reduce((s, l) => s + lineTotal(l), 0);

  const savePurchase = async () => {
    setBusy(true);
    try {
      const saved = await laundryApi.savePurchase({
        idempotency_key: form.key, supplier_id: form.supplier_id ? Number(form.supplier_id) : null, purchase_date: form.purchase_date,
        invoice_number: form.invoice_number || null, discount_amount: Number(form.discount_amount) || 0,
        items: lines.filter((l) => l.product_id).map((l) => ({ product_id: l.product_id, qty: Number(l.qty), rate: Number(l.rate), discount_pct: Number(l.discount_pct) || 0 })),
        payment_status: form.payment_status, payment_method: pay.method, bank_id: pay.bankId,
        amount_paid: form.payment_status === "PARTIAL" ? Number(form.amount_paid) : null, notes: form.notes || null,
      });
      toast.success(`Purchase ${saved.purchase_no} saved`);
      setLines([blankLine()]);
      setForm({ ...form, invoice_number: "", discount_amount: 0, amount_paid: 0, notes: "", key: newRequestKey("lp") });
      navigate(`/laundry/purchase/view/${saved.id}`);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the purchase."));
    } finally {
      setBusy(false);
    }
  };

  // ── Supplier / item forms ──
  const [supplierForm, setSupplierForm] = useState({ name: "", phone: "", address: "", tax_number: "" });
  const [itemForm, setItemForm] = useState<LaundryAny | null>(null);
  const [payForm, setPayForm] = useState<LaundryAny>({ amount: 0, method: "CASH", bankId: null });

  return (
    <LaundryShell tabs={null} title="Laundry Purchase" subtitle="Supplies bought for the shop. These are business purchases, not items sold to customers.">
      <div className="mb-3 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" className={active === key ? btnPrimary : btnSecondary}
            onClick={() => navigate(key ? `/laundry/purchase/${key}` : "/laundry/purchase")}>{label}</button>
        ))}
      </div>

      {active === "" ? (
        report ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-4">
              <Stat label="Purchases" value={report.totals.purchases} /><Stat label="Total purchased" value={money(report.totals.amount)} />
              <Stat label="Paid" value={money(report.totals.paid)} /><Stat label="Outstanding to suppliers" value={money(report.totals.outstanding)} />
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              <div className={cardCls}><h3 className="mb-1 text-sm font-semibold text-[#102c57]">By supplier</h3>
                {report.suppliers.length ? report.suppliers.map((r: LaundryAny) => <div key={r.supplier} className="flex justify-between text-sm"><span>{r.supplier} ({r.purchases})</span><span>{money(r.amount)}</span></div>) : <p className="text-sm text-slate-500">No purchases.</p>}</div>
              <div className={cardCls}><h3 className="mb-1 text-sm font-semibold text-[#102c57]">By item</h3>
                {report.items.length ? report.items.map((r: LaundryAny) => <div key={r.item} className="flex justify-between text-sm"><span>{r.item} · {r.qty} {r.unit}</span><span>{money(r.amount)}</span></div>) : <p className="text-sm text-slate-500">No purchases.</p>}</div>
              <div className={cardCls}><h3 className="mb-1 text-sm font-semibold text-[#102c57]">Stock (tracked items)</h3>
                {report.stock.length ? report.stock.map((r: LaundryAny) => <div key={r.id} className={`flex justify-between text-sm ${r.low_stock ? "font-semibold text-red-600" : ""}`}><span>{r.name}</span><span>{r.current_stock} {r.unit}{r.low_stock ? " (low)" : ""}</span></div>) : <p className="text-sm text-slate-500">No item tracks stock.</p>}</div>
            </div>
            {report.outstanding.length ? (
              <div className={cardCls}><h3 className="mb-1 text-sm font-semibold text-[#102c57]">Unpaid purchases</h3>
                {report.outstanding.map((p: LaundryAny) => <div key={p.id} className="flex justify-between text-sm"><Link className="text-[#0146AD]" to={`/laundry/purchase/view/${p.id}`}>{p.purchase_no} · {p.supplier_name}</Link><span>{money(p.balance)}</span></div>)}</div>
            ) : null}
          </div>
        ) : <p className="text-sm text-slate-500">Loading…</p>
      ) : null}

      {active === "new" ? (
        <div className={cardCls}>
          {!items.length ? <p className="mb-2 text-sm text-amber-700">Add your supplies first under <Link className="underline" to="/laundry/purchase/items">Consumable Items</Link>.</p> : null}
          <div className="grid gap-2 md:grid-cols-4">
            <div><label className="mb-1 block text-xs text-slate-600">Supplier</label>
              <select className={selectCls} value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
                <option value="">Cash purchase (no supplier)</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select></div>
            <div><label className="mb-1 block text-xs text-slate-600">Purchase date</label>
              <input type="date" className={inputCls} value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Supplier invoice no.</label>
              <input className={inputCls} value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} /></div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead><tr>{["Item", "Qty", "Unit", "Rate", "Disc %", "Amount", ""].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
              <tbody>{lines.map((l, i) => (
                <tr key={i}>
                  <td className={tdCls}><select className={selectCls} value={l.product_id || ""} onChange={(e) => {
                    const pid = Number(e.target.value);
                    setLines(lines.map((x, j) => (j === i ? { ...x, product_id: pid, rate: byProduct[pid]?.purchase_rate ?? x.rate } : x)));
                  }}><option value="">Choose item</option>{items.filter((it) => it.is_active).map((it) => <option key={it.product_id} value={it.product_id}>{it.name}</option>)}</select></td>
                  <td className={tdCls}><input className={`${narrow(inputCls)} w-20`} inputMode="decimal" value={l.qty} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} /></td>
                  <td className={tdCls}>{byProduct[l.product_id]?.unit || "-"}</td>
                  <td className={tdCls}><input className={`${narrow(inputCls)} w-24`} inputMode="decimal" value={l.rate} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, rate: e.target.value } : x)))} /></td>
                  <td className={tdCls}><input className={`${narrow(inputCls)} w-16`} inputMode="decimal" value={l.discount_pct} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, discount_pct: e.target.value } : x)))} /></td>
                  <td className={`${tdCls} text-right`}>{money(lineTotal(l))}</td>
                  <td className={tdCls}>{lines.length > 1 ? <button type="button" className="text-xs text-red-600" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</button> : null}</td>
                </tr>))}</tbody>
            </table>
            <button type="button" className={`${btnSecondary} mt-2`} onClick={() => setLines([...lines, blankLine()])}>Add item</button>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-4">
            <div><label className="mb-1 block text-xs text-slate-600">Bill discount</label>
              <input className={inputCls} inputMode="decimal" value={form.discount_amount} onChange={(e) => setForm({ ...form, discount_amount: Number(e.target.value) || 0 })} /></div>
            <div><label className="mb-1 block text-xs text-slate-600">Payment status</label>
              <select className={selectCls} value={form.payment_status} onChange={(e) => setForm({ ...form, payment_status: e.target.value })}>
                <option value="UNPAID">Unpaid</option><option value="PARTIAL">Partially paid</option><option value="PAID">Paid</option>
              </select></div>
            {form.payment_status !== "UNPAID" ? <PayFields value={pay} onChange={setPay} banks={banks} /> : null}
            {form.payment_status === "PARTIAL" ? (
              <div><label className="mb-1 block text-xs text-slate-600">Amount paid now</label>
                <input className={inputCls} inputMode="decimal" value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: Number(e.target.value) || 0 })} /></div>
            ) : null}
            <div className="md:col-span-4"><label className="mb-1 block text-xs text-slate-600">Notes</label>
              <input className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <p className="mt-2 text-xs text-slate-500">Items total {money(subTotal)} before tax and bill discount. Tax comes from each item's Tax Master setting; the final amount is shown after saving.</p>
          <button type="button" className={`${btnPrimary} mt-2`} disabled={busy || !lines.some((l) => l.product_id && Number(l.qty) > 0)
            || (form.payment_status !== "UNPAID" && pay.method !== "CASH" && !pay.bankId)} onClick={() => void savePurchase()}>Save purchase</button>
        </div>
      ) : null}

      {active === "history" ? (
        <>
          <div className="mb-2 flex flex-wrap gap-2">
            <select className={`${narrow(selectCls)} w-48`} aria-label="Supplier" value={filters.supplier_id} onChange={(e) => setFilters({ ...filters, supplier_id: e.target.value })}>
              <option value="">All suppliers</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select className={`${narrow(selectCls)} w-40`} aria-label="Payment" value={filters.payment_status} onChange={(e) => setFilters({ ...filters, payment_status: e.target.value })}>
              <option value="">All payments</option><option value="UNPAID">Unpaid</option><option value="PARTIAL">Partially paid</option><option value="PAID">Paid</option>
            </select>
            <input type="date" className={`${narrow(inputCls)} w-40`} aria-label="From" value={filters.from_date} onChange={(e) => setFilters({ ...filters, from_date: e.target.value })} />
            <input type="date" className={`${narrow(inputCls)} w-40`} aria-label="To" value={filters.to_date} onChange={(e) => setFilters({ ...filters, to_date: e.target.value })} />
          </div>
          {history.length ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[760px]">
              <thead><tr>{["Purchase", "Date", "Supplier", "Invoice no.", "Total", "Paid", "Balance", "Payment"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
              <tbody>{history.map((p) => (
                <tr key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/laundry/purchase/view/${p.id}`)}>
                  <td className={`${tdCls} font-semibold text-[#0146AD]`}>{p.purchase_no}</td><td className={tdCls}>{(p.purchase_date || "").slice(0, 10)}</td>
                  <td className={tdCls}>{p.supplier_name}</td><td className={tdCls}>{p.invoice_number || "-"}</td>
                  <td className={`${tdCls} text-right`}>{money(p.grand_total)}</td><td className={`${tdCls} text-right`}>{money(p.paid)}</td>
                  <td className={`${tdCls} text-right`}>{money(p.balance)}</td><td className={tdCls}><PaymentBadge status={p.payment_status} /></td>
                </tr>))}</tbody></table></div>
          ) : <Empty>No purchases found.</Empty>}
        </>
      ) : null}

      {active === "view" && detail ? (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-4">
            <Stat label={`${detail.purchase_no} · ${detail.supplier_name}`} value={money(detail.grand_total)} />
            <Stat label="Tax" value={money(detail.tax_amount)} /><Stat label="Paid" value={money(detail.paid)} /><Stat label="Balance" value={money(detail.balance)} />
          </div>
          <div className={cardCls}>
            <div className="mb-1 text-xs text-slate-500">Date {(detail.purchase_date || "").slice(0, 10)} · Supplier invoice {detail.invoice_number || "-"} · <PaymentBadge status={detail.payment_status} /></div>
            {detail.items.map((i: LaundryAny, n: number) => <div key={n} className="flex justify-between text-sm"><span>{i.name} · {i.qty} {i.unit} × {money(i.rate)}{i.tax_pct ? ` · tax ${i.tax_pct}%` : ""}</span><span>{money(i.total)}</span></div>)}
            {detail.notes ? <p className="mt-1 text-xs text-slate-500">{detail.notes}</p> : null}
          </div>
          <div className={cardCls}>
            <h3 className="mb-1 text-sm font-semibold text-[#102c57]">Supplier payments</h3>
            {detail.payments.length ? detail.payments.map((p: LaundryAny) => <div key={p.id} className="flex justify-between text-sm"><span>{p.payment_no || `#${p.id}`} · {(p.date || "").slice(0, 10)} · {p.method}{p.cancelled ? " (cancelled)" : ""}</span><span>{money(p.amount)}</span></div>) : <p className="text-sm text-slate-500">No separate payment.</p>}
            {detail.balance > 0 ? (
              <div className="mt-2 grid gap-2 md:grid-cols-4">
                <div><label className="mb-1 block text-xs text-slate-600">Pay now</label>
                  <input className={inputCls} inputMode="decimal" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) || 0 })} /></div>
                <PayFields value={payForm} onChange={(v) => setPayForm({ ...payForm, ...v })} banks={banks} />
                <div className="flex items-end"><button type="button" className={btnPrimary} disabled={busy || payForm.amount <= 0 || payForm.amount > detail.balance || (payForm.method !== "CASH" && !payForm.bankId)}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      setDetail(await laundryApi.payPurchase(detail.id, { idempotency_key: newRequestKey("lpp"), method: payForm.method, amount: payForm.amount, bank_id: payForm.bankId }));
                      toast.success("Payment saved");
                    } catch (error) { toast.error(apiErrorMessage(error, "Payment failed.")); } finally { setBusy(false); }
                  }}>Save payment</button></div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {active === "suppliers" ? (
        <div className="space-y-3">
          <div className={`${cardCls} grid gap-2 md:grid-cols-5`}>
            <input className={inputCls} placeholder="Supplier name *" value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
            <input className={inputCls} placeholder="Phone" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
            <input className={inputCls} placeholder="Address" value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} />
            <input className={inputCls} placeholder="GSTIN / tax no." value={supplierForm.tax_number} onChange={(e) => setSupplierForm({ ...supplierForm, tax_number: e.target.value })} />
            <button type="button" className={btnPrimary} disabled={supplierForm.name.trim().length < 2} onClick={() => laundryApi.saveSupplier(supplierForm)
              .then(() => { toast.success("Supplier saved"); setSupplierForm({ name: "", phone: "", address: "", tax_number: "" }); loadMasters(); })
              .catch((error) => toast.error(apiErrorMessage(error, "Could not save.")))}>Add supplier</button>
          </div>
          {suppliers.length ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[600px]">
              <thead><tr>{["Supplier", "Phone", "Address", "Tax no.", "Outstanding (laundry purchases)"].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
              <tbody>{suppliers.map((s) => <tr key={s.id}><td className={tdCls}>{s.name}</td><td className={tdCls}>{s.phone || "-"}</td><td className={tdCls}>{s.address || "-"}</td>
                <td className={tdCls}>{s.tax_number || "-"}</td><td className={`${tdCls} text-right`}>{money(s.outstanding)}</td></tr>)}</tbody></table></div>
          ) : <Empty>No suppliers yet.</Empty>}
        </div>
      ) : null}

      {active === "items" ? (
        <div className="space-y-3">
          {itemForm ? (
            <div className={`${cardCls} grid gap-2 md:grid-cols-4`}>
              <div className="md:col-span-2"><label className="mb-1 block text-xs text-slate-600">Item name *</label>
                <input className={inputCls} value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} /></div>
              <div><label className="mb-1 block text-xs text-slate-600">Category</label>
                <select className={selectCls} value={itemForm.kind} onChange={(e) => setItemForm({ ...itemForm, kind: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
              <div><label className="mb-1 block text-xs text-slate-600">Unit</label>
                <select className={selectCls} value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</select></div>
              <div><label className="mb-1 block text-xs text-slate-600">Purchase rate</label>
                <input className={inputCls} inputMode="decimal" value={itemForm.purchase_rate} onChange={(e) => setItemForm({ ...itemForm, purchase_rate: e.target.value })} /></div>
              <div><label className="mb-1 block text-xs text-slate-600">Usual supplier</label>
                <select className={selectCls} value={itemForm.supplier_id ?? ""} onChange={(e) => setItemForm({ ...itemForm, supplier_id: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">-</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div><label className="mb-1 block text-xs text-slate-600">Purchase tax</label>
                <select className={selectCls} value={itemForm.tax_id ?? ""} onChange={(e) => setItemForm({ ...itemForm, tax_id: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">No tax</option>{taxes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
              <div className="flex items-end gap-3 text-sm">
                <label className="flex items-center gap-1"><input type="checkbox" checked={!!itemForm.track_stock} onChange={(e) => setItemForm({ ...itemForm, track_stock: e.target.checked })} /> Track stock</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={itemForm.is_active !== false} onChange={(e) => setItemForm({ ...itemForm, is_active: e.target.checked })} /> Active</label>
              </div>
              {itemForm.track_stock ? <div><label className="mb-1 block text-xs text-slate-600">Minimum stock</label>
                <input className={inputCls} inputMode="decimal" value={itemForm.min_stock ?? ""} onChange={(e) => setItemForm({ ...itemForm, min_stock: e.target.value })} /></div> : null}
              <div className="flex items-end gap-2 md:col-span-4">
                <button type="button" className={btnPrimary} disabled={busy || String(itemForm.name || "").trim().length < 2} onClick={async () => {
                  setBusy(true);
                  try {
                    await laundryApi.saveConsumable({ name: itemForm.name, kind: itemForm.kind, unit: itemForm.unit, purchase_rate: Number(itemForm.purchase_rate) || 0,
                      supplier_id: itemForm.supplier_id ?? null, tax_id: itemForm.tax_id ?? null, track_stock: !!itemForm.track_stock,
                      min_stock: itemForm.track_stock && itemForm.min_stock !== "" && itemForm.min_stock != null ? Number(itemForm.min_stock) : null,
                      is_active: itemForm.is_active !== false }, itemForm.id);
                    toast.success("Item saved");
                    setItemForm(null);
                    loadMasters();
                  } catch (error) { toast.error(apiErrorMessage(error, "Could not save.")); } finally { setBusy(false); }
                }}>Save item</button>
                <button type="button" className={btnSecondary} onClick={() => setItemForm(null)}>Cancel</button>
              </div>
            </div>
          ) : <button type="button" className={btnPrimary} onClick={() => setItemForm({ name: "", kind: "consumable", unit: "Litre", purchase_rate: "", track_stock: false, is_active: true })}>Add item</button>}
          {items.length ? (
            <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[760px]">
              <thead><tr>{["Item", "Category", "Unit", "Rate", "Supplier", "Stock", "Status", ""].map((h) => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
              <tbody>{items.map((i) => (
                <tr key={i.id}><td className={tdCls}>{i.name}</td><td className={tdCls}>{i.category}</td><td className={tdCls}>{i.unit}</td>
                  <td className={`${tdCls} text-right`}>{money(i.purchase_rate)}</td><td className={tdCls}>{i.supplier_name || "-"}</td>
                  <td className={`${tdCls} ${i.low_stock ? "font-semibold text-red-600" : ""}`}>{i.track_stock ? `${i.current_stock} ${i.unit}${i.low_stock ? " (low)" : ""}` : "Not tracked"}</td>
                  <td className={tdCls}>{i.is_active ? "Active" : "Inactive"}</td>
                  <td className={tdCls}><button type="button" className={btnSecondary} onClick={() => setItemForm({ ...i, min_stock: i.min_stock ?? "" })}>Edit</button></td></tr>))}</tbody></table></div>
          ) : <Empty>No consumable items yet. Add detergent, softener, hangers, covers and other supplies.</Empty>}
        </div>
      ) : null}
    </LaundryShell>
  );
}
