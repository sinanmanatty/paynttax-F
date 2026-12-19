import { useCallback, useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import { useAuthStore } from "../../store/authStore";
import {
  createPriceList, createReturnReceipt, decidePriceApproval, getInventoryFeatures, getPriceApprovals,
  getPriceListItems, getPriceLists, getReturnReceipts, reverseReturnReceipt, savePriceListItem, setCreditOnly,
  setInventoryFeature, updatePriceList, assignCustomerPriceList,
} from "../../services/inventory/uomV3Service";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { getProducts } from "../../services/creations/productService";
import { getUnits } from "../../services/creations/unitService";
import { getProductUnits } from "../../services/creations/productUomService";
import { getAllCustomers } from "../../services/creations/customerService";

// UOM v3 governance screen: feature switches (S8), price approvals inbox (S12), price lists (S13) and
// sales return receipts (S10). The server enforces every rule; this page only submits and shows results.
const detail = (error, fallback) => error?.response?.data?.detail || fallback;
const box = "space-y-3 rounded-lg border border-slate-200 bg-white p-4";
const input = "rounded-md border border-slate-300 px-2 py-1.5 text-sm";
const button = "rounded bg-[#0d254b] px-3 py-1.5 text-sm text-white disabled:opacity-50";

const FEATURE_LABELS = {
  MIN_PRICE_ENFORCEMENT: "Minimum selling price approval",
  PRICE_LISTS: "Customer price lists",
  RETURN_RECEIPTS: "Sales return goods receipts",
  LANDED_COST: "Landed cost on purchases",
};

function Features() {
  const isAdmin = useAuthStore((state) => state.role) === "admin";
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => getInventoryFeatures().then((r) => setRows(r.data?.data || []))
    .catch((e) => setError(detail(e, "Could not load settings"))), []);
  useEffect(() => { load(); }, [load]);
  const toggle = async (row) => {
    setBusy(true); setError("");
    try { await setInventoryFeature(row.feature, !row.enabled); await load(); }
    catch (e) { setError(detail(e, "Could not change the setting")); }
    finally { setBusy(false); }
  };
  return <section className={box} aria-label="Inventory feature settings">
    <h2 className="font-semibold text-[#0d254b]">Inventory features</h2>
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {rows.map((row) => <div key={row.feature} className="flex items-center justify-between gap-3 text-sm">
      <span>{FEATURE_LABELS[row.feature] || row.feature}
        {!row.released && <span className="ml-2 text-xs text-amber-700">(awaiting accountant approval)</span>}</span>
      <button type="button" className={button} disabled={!isAdmin || busy || (!row.released && !row.enabled)}
        title={isAdmin ? undefined : "Only the company admin can change this"}
        onClick={() => toggle(row)}>{row.enabled ? "Turn off" : "Turn on"}</button>
    </div>)}
  </section>;
}

// UOM v3 S6: what an approver needs to see before deciding (F1). document_ref is "key:<billing key>" or
// "invoice:<draft id>"; the server binds the approval to exactly that document.
const documentLabel = (ref) => {
  const [kind, ...rest] = String(ref || "").split(":");
  const value = rest.join(":");
  if (kind === "invoice") return `Draft invoice #${value}`;
  if (kind === "key") return `Billing document ${value}`;
  return ref || "-";
};
const STATUS_VIEWS = { PENDING: "PENDING", DECIDED: "APPROVED,REJECTED,CONSUMED" };
const FORBIDDEN_TEXT = "You do not have permission to review price approvals. Ask a company admin to assign "
  + "PRICE_OVERRIDE_APPROVE.";

// The server sends UTC without a zone marker.
const localTime = (value) => {
  const text = String(value);
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`);
  return Number.isNaN(date.getTime()) ? text : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
};

export function Approvals() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("PENDING");
  const [reasons, setReasons] = useState({});
  const load = useCallback(() => {
    setError("");
    return getPriceApprovals(STATUS_VIEWS[view])
      .then((r) => { setForbidden(false); setRows(r.data?.data || []); })
      .catch((e) => {
        // F4: the server refuses the tenant-wide list without PRICE_OVERRIDE_APPROVE; show that plainly.
        if (e?.response?.status === 403) { setForbidden(true); setRows([]); }
        else setError(detail(e, "Could not load approvals"));
      });
  }, [view]);
  useEffect(() => { load(); }, [load]);
  const decide = async (row, approve) => {
    setBusy(true); setError("");
    // F2: optional reason; without one the decision keeps the previous default text.
    const reason = (reasons[row.id] || "").trim() || (approve ? "Approved" : "Rejected");
    try {
      await decidePriceApproval(row.id, approve, reason);
      setReasons((current) => { const next = { ...current }; delete next[row.id]; return next; });
      await load();
    } catch (e) {
      setError(e?.response?.status === 403
        ? `Not allowed: ${detail(e, "permission required")}` : detail(e, "Could not record the decision"));
    } finally { setBusy(false); }
  };
  const tab = (key, label) => <button type="button" aria-pressed={view === key} disabled={busy}
    className={view === key ? button : "rounded border px-3 py-1.5 text-sm"} onClick={() => setView(key)}>{label}</button>;
  return <section className={box} aria-label="Price approvals">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold text-[#0d254b]">Below-minimum price requests</h2>
      <span className="flex gap-2">
        {tab("PENDING", "Pending")}
        {tab("DECIDED", "Decided")}
        <button type="button" className="rounded border px-3 py-1.5 text-sm" disabled={busy}
          onClick={() => load()}>Refresh</button>
      </span>
    </div>
    {forbidden && <p role="alert" className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">{FORBIDDEN_TEXT}</p>}
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {!forbidden && (rows.length === 0
      ? <p className="text-sm text-slate-500">{view === "PENDING" ? "No pending requests." : "No decided requests."}</p>
      : rows.map((row) => <div key={row.id} className="space-y-1 border-t pt-2 text-sm"
        data-testid={`approval-${row.id}`}>
        <p className="font-medium">{row.product_name || `Product #${row.product_id}`}
          {row.unit_name && <span> · {row.unit_name}</span>}
          {row.batch_no && <span> · Batch {row.batch_no}</span>}</p>
        <p>Requested {Number(row.requested_price)} (minimum {Number(row.min_price)}), without tax
          {row.approved_qty != null && <span> · Quantity {Number(row.approved_qty)}</span>} · Customer: {row.customer_name
          || (row.customer_id ? `#${row.customer_id}` : "none")} · {documentLabel(row.document_ref)}</p>
        <p className="text-slate-600">Reason: {row.reason} · requested by {row.requested_by_name || row.requested_by_role}
          {row.created_at && <span> on {localTime(row.created_at)}</span>}</p>
        {row.status === "PENDING" ? <div className="flex flex-wrap items-center gap-2">
          <input className={input} aria-label={`Decision reason for request ${row.id}`} placeholder="Reason (optional)"
            value={reasons[row.id] || ""} onChange={(e) => setReasons({ ...reasons, [row.id]: e.target.value })} />
          <button type="button" className={button} disabled={busy} onClick={() => decide(row, true)}>Approve</button>
          <button type="button" className="rounded border px-3 py-1.5 text-sm" disabled={busy}
            onClick={() => decide(row, false)}>Reject</button>
        </div> : <p className="text-slate-600">{row.status}
          {row.expired && <span className="text-red-600"> (expired: valid on the day it was approved only)</span>}
          {row.decided_by_name && <span> by {row.decided_by_name}</span>}
          {row.decision_reason && <span> · {row.decision_reason}</span>}
          {row.status === "CONSUMED" && row.consumed_document_id
            && <span> · used by invoice #{row.consumed_document_id}</span>}</p>}
      </div>))}
  </section>;
}

const rowsOf = (res) => {
  const data = res?.data?.data ?? res?.data ?? res ?? [];
  return Array.isArray(data) ? data : [];
};

// S7 price lists: list settings (tax basis, default, active), dated product/unit prices and customer assignment.
// The server resolves prices (customer list, then default list, then the normal price) and checks every rule.
export function PriceLists() {
  const [lists, setLists] = useState([]);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [newList, setNewList] = useState({ name: "", tax_inclusive: false, is_default: false });
  const [entry, setEntry] = useState({ product_id: "", unit_id: "", price: "", min_price: "", valid_from: "", valid_to: "" });
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState(new Map());
  const [productUnits, setProductUnits] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [assign, setAssign] = useState({ customer_id: "", price_list_id: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => getPriceLists().then((r) => setLists(r.data?.data || []))
    .catch((e) => setError(detail(e, "Could not load price lists"))), []);
  useEffect(() => {
    load();
    getProducts().then((r) => setProducts(rowsOf(r))).catch(() => setProducts([]));
    getUnits().then((r) => setUnits(new Map(rowsOf(r).map((u) => [Number(u.id), u.short_name || u.name]))))
      .catch(() => setUnits(new Map()));
    getAllCustomers().then((r) => setCustomers(rowsOf(r))).catch(() => setCustomers([]));
  }, [load]);
  useEffect(() => {
    if (!selected) { setItems([]); return; }
    getPriceListItems(selected).then((r) => setItems(r.data?.data || []))
      .catch((e) => setError(detail(e, "Could not load the prices")));
  }, [selected]);
  useEffect(() => {
    setProductUnits([]);
    if (!entry.product_id) return;
    getProductUnits(Number(entry.product_id)).then((r) => {
      const base = Number(r.data?.base_unit_id) || null;
      const mapped = (r.data?.data || []).filter((m) => m.is_active !== false && m.sales_enabled)
        .map((m) => Number(m.unit_id));
      setProductUnits([...(base ? [base] : []), ...mapped.filter((id) => id !== base)]);
    }).catch(() => setProductUnits([]));
  }, [entry.product_id]);

  const run = async (fn, done) => {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await fn(); if (done) setNotice(done); } catch (e) { setError(detail(e, "The change was not saved")); }
    finally { setBusy(false); }
  };
  const productName = (id) => products.find((p) => Number(p.id) === Number(id))?.name || `Product ${id}`;
  const unitName = (id) => (id ? units.get(Number(id)) || `Unit ${id}` : "Base unit");
  const current = lists.find((l) => l.id === selected);

  const addList = () => {
    if (!newList.name.trim()) { setError("Enter a name for the price list"); return; }
    run(async () => {
      await createPriceList({ ...newList, name: newList.name.trim() });
      setNewList({ name: "", tax_inclusive: false, is_default: false });
      await load();
    }, "Price list created");
  };
  const updateList = (patch) => run(async () => { await updatePriceList(selected, patch); await load(); }, "Price list updated");
  const saveEntry = () => {
    if (!entry.product_id || entry.price === "" || !(Number(entry.price) >= 0)) { setError("Choose a product and enter a price"); return; }
    if (entry.min_price !== "" && Number(entry.min_price) > Number(entry.price)) { setError("The minimum cannot be above the price"); return; }
    if (entry.valid_from && entry.valid_to && entry.valid_to < entry.valid_from) { setError("The end date is before the start date"); return; }
    run(async () => {
      await savePriceListItem(selected, {
        product_id: Number(entry.product_id), unit_id: entry.unit_id ? Number(entry.unit_id) : null,
        price: entry.price, min_price: entry.min_price === "" ? null : entry.min_price,
        valid_from: entry.valid_from || null, valid_to: entry.valid_to || null,
      });
      setItems((await getPriceListItems(selected)).data?.data || []);
      setEntry({ product_id: entry.product_id, unit_id: "", price: "", min_price: "", valid_from: "", valid_to: "" });
    }, "Price saved");
  };
  const assignCustomer = () => {
    if (!assign.customer_id) { setError("Choose a customer"); return; }
    run(async () => {
      await assignCustomerPriceList(Number(assign.customer_id), assign.price_list_id ? Number(assign.price_list_id) : null);
      setCustomers(rowsOf(await getAllCustomers()));
    }, assign.price_list_id ? "Customer assigned" : "Customer now uses the default prices");
  };
  const assigned = customers.filter((c) => selected && Number(c.price_list_id) === Number(selected));

  return <section className={box} aria-label="Price lists">
    <h2 className="font-semibold text-[#0d254b]">Price lists</h2>
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {notice && <p className="rounded bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <input className={input} placeholder="New list name" value={newList.name}
        onChange={(e) => setNewList({ ...newList, name: e.target.value })} />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={newList.tax_inclusive}
        onChange={(e) => setNewList({ ...newList, tax_inclusive: e.target.checked })} />Prices include tax</label>
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={newList.is_default}
        onChange={(e) => setNewList({ ...newList, is_default: e.target.checked })} />Default list</label>
      <button type="button" className={button} disabled={busy} onClick={addList}>Add list</button>
    </div>
    {!lists.length && <p className="text-sm text-slate-600">No price lists yet.</p>}
    <div className="flex flex-wrap gap-2">{lists.map((list) => <button key={list.id} type="button"
      className={`rounded border px-2 py-1 text-sm ${selected === list.id ? "border-[#0d254b] font-semibold" : ""}`}
      onClick={() => setSelected(list.id)}>{list.name}{list.is_default ? " (default)" : ""}
      {list.is_active === false ? " (inactive)" : ""}</button>)}</div>
    {current && <>
      <div className="flex flex-wrap gap-3 text-sm">
        <span>{current.tax_inclusive ? "Prices include tax" : "Prices exclude tax"}</span>
        <button type="button" className="underline" disabled={busy}
          onClick={() => updateList({ is_default: !current.is_default })}>
          {current.is_default ? "Remove default" : "Make default"}</button>
        <button type="button" className="underline" disabled={busy}
          onClick={() => updateList({ is_active: current.is_active === false })}>
          {current.is_active === false ? "Activate" : "Deactivate"}</button>
      </div>
      <p className="text-xs text-slate-500">A list is used only where its tax basis matches the bill's tax mode.
        Prices already on saved invoices never change.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
        <select className={input} aria-label="Product" value={entry.product_id}
          onChange={(e) => setEntry({ ...entry, product_id: e.target.value, unit_id: "" })}>
          <option value="">Product</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className={input} aria-label="Unit" value={entry.unit_id} disabled={!entry.product_id}
          onChange={(e) => setEntry({ ...entry, unit_id: e.target.value })}>
          <option value="">Base unit</option>
          {productUnits.slice(1).map((id) => <option key={id} value={id}>{unitName(id)}</option>)}
        </select>
        <input className={input} aria-label="Price" placeholder="Price" inputMode="decimal" value={entry.price}
          onChange={(e) => setEntry({ ...entry, price: e.target.value })} />
        <input className={input} aria-label="Minimum price" placeholder="Minimum (optional)" inputMode="decimal"
          value={entry.min_price} onChange={(e) => setEntry({ ...entry, min_price: e.target.value })} />
        <input className={input} aria-label="Valid from" type="date" value={entry.valid_from}
          onChange={(e) => setEntry({ ...entry, valid_from: e.target.value })} />
        <input className={input} aria-label="Valid to" type="date" value={entry.valid_to}
          onChange={(e) => setEntry({ ...entry, valid_to: e.target.value })} />
      </div>
      <button type="button" className={button} disabled={busy} onClick={saveEntry}>Save price</button>
      {!items.length ? <p className="text-sm text-slate-600">No prices in this list yet.</p> :
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr className="text-left text-slate-600">
          <th>Product</th><th>Unit</th><th>Price</th><th>Minimum</th><th>From</th><th>To</th></tr></thead>
          <tbody>{items.map((row) => <tr key={row.id} className="border-t border-slate-100">
            <td>{productName(row.product_id)}</td><td>{unitName(row.unit_id)}</td><td>{row.price}</td>
            <td>{row.min_price ?? "-"}</td><td>{row.valid_from ? String(row.valid_from) : "-"}</td>
            <td>{row.valid_to ? String(row.valid_to) : "-"}</td></tr>)}</tbody>
        </table></div>}
      <h3 className="text-sm font-semibold text-[#0d254b]">Customers on this list</h3>
      {!assigned.length ? <p className="text-sm text-slate-600">No customer is assigned to this list.</p>
        : <p className="text-sm">{assigned.map((c) => c.name || c.customer_name || c.ledger_name || `#${c.id}`).join(", ")}</p>}
    </>}
    <div className="flex flex-wrap items-center gap-2 border-t pt-3">
      <select className={input} aria-label="Customer" value={assign.customer_id}
        onChange={(e) => {
          const customer = customers.find((c) => String(c.id) === e.target.value);
          setAssign({ customer_id: e.target.value, price_list_id: customer?.price_list_id ? String(customer.price_list_id) : "" });
        }}>
        <option value="">Customer</option>
        {customers.map((c) => <option key={c.id} value={c.id}>{c.name || c.customer_name || c.ledger_name || `#${c.id}`}</option>)}
      </select>
      <select className={input} aria-label="Customer price list" value={assign.price_list_id}
        onChange={(e) => setAssign({ ...assign, price_list_id: e.target.value })}>
        <option value="">Default prices</option>
        {lists.filter((l) => l.is_active !== false).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
      <button type="button" className={button} disabled={busy} onClick={assignCustomer}>Assign</button>
    </div>
  </section>;
}

const locationRows = (res) => {
  const data = res?.data?.data ?? res?.data ?? [];
  return Array.isArray(data) ? data : [];
};
const newReceiptKey = () => `rcpt-${(globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`)}`;

// K11: a receipt-mode return adds stock only through these receipts. GOOD goes to a sellable location, DAMAGED
// and EXPIRED to a non-sellable one, Credit Only never enters stock. The server re-checks every rule, locks the
// return row, caps quantities at the outstanding amount and replays a repeated idempotency key.
export function ReturnReceipts({ initialReturnId = "" }) {
  const [returnId, setReturnId] = useState(String(initialReturnId || ""));
  const [status, setStatus] = useState(null);
  const [lines, setLines] = useState({});
  const [creditDraft, setCreditDraft] = useState({});
  const [locations, setLocations] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newReceiptKey);

  useEffect(() => {
    getStockLocations().then((res) => setLocations(locationRows(res))).catch(() => setLocations([]));
  }, []);

  const load = useCallback(async (id = returnId) => {
    if (!Number(id)) { setError("Enter a sales return ID"); return; }
    setError(""); setLoading(true);
    try { setStatus((await getReturnReceipts(Number(id))).data?.data || null); }
    catch (e) { setStatus(null); setError(detail(e, "Could not load the return")); }
    finally { setLoading(false); }
  }, [returnId]);

  useEffect(() => { if (initialReturnId) load(initialReturnId); }, [initialReturnId]); // eslint-disable-line react-hooks/exhaustive-deps

  const allowedLocations = (condition) => locations.filter((l) => (condition === "GOOD"
    ? l.is_sellable !== false : l.is_sellable === false));

  const receive = async () => {
    if (busy) return;
    const entries = Object.entries(lines).filter(([, v]) => v.base_qty !== undefined && v.base_qty !== "");
    const invalid = entries.find(([, v]) => !(Number(v.base_qty) > 0) || !v.location_id);
    if (!entries.length || invalid) { setError("Each received line needs a quantity above zero and a location"); return; }
    const payload = entries.map(([id, v]) => ({ sales_return_item_id: Number(id), condition: v.condition || "GOOD",
      base_qty: String(v.base_qty), location_id: Number(v.location_id) }));
    setBusy(true); setError("");
    try {
      // The same key is resent after a failed attempt, so a retry can never receive the goods twice.
      setStatus((await createReturnReceipt(status.sales_return_id, { idempotency_key: key, lines: payload })).data?.data);
      setLines({}); setKey(newReceiptKey());
    } catch (e) { setError(detail(e, "Could not record the receipt")); }
    finally { setBusy(false); }
  };
  const act = async (fn) => {
    if (busy) return;
    setBusy(true); setError("");
    try { await fn(); await load(status?.sales_return_id); } catch (e) { setError(detail(e, "Could not complete the action")); }
    finally { setBusy(false); }
  };
  const set = (id, field, value) => {
    setKey(newReceiptKey());   // changed content is a new receipt, never a replay of an earlier attempt
    setLines((prev) => {
      const next = { ...(prev[id] || {}), [field]: value };
      if (field === "condition") next.location_id = "";
      return { ...prev, [id]: next };
    });
  };
  const saveCredit = (line) => {
    const qty = creditDraft[line.sales_return_item_id];
    if (qty === undefined || qty === "" || Number(qty) < 0) { setError("Credit Only quantity must be zero or more"); return; }
    act(() => setCreditOnly(status.sales_return_id, line.sales_return_item_id, String(qty)));
    setCreditDraft((d) => ({ ...d, [line.sales_return_item_id]: undefined }));
  };
  const reverse = (receipt) => {
    if (!window.confirm(`Reverse receipt #${receipt.id}? Its stock will be taken back out.`)) return;
    act(() => reverseReturnReceipt(receipt.id));
  };

  const editable = Boolean(status?.receipt_mode) && status.status === "posted";
  return <section className={box} aria-label="Sales return receipts">
    <h2 className="font-semibold text-[#0d254b]">Receive returned goods</h2>
    <div className="flex flex-wrap gap-2"><input className={input} placeholder="Sales return ID" value={returnId}
      onChange={(e) => setReturnId(e.target.value)} />
      <button type="button" className={button} onClick={() => load()} disabled={loading}>{loading ? "Opening…" : "Open"}</button></div>
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {status && !status.receipt_mode && <p className="text-sm text-slate-600">This return was restocked when it was posted; it takes no receipts.</p>}
    {status?.receipt_mode && status.status !== "posted" && <p className="text-sm text-slate-600">
      Receipts can be recorded only on a posted return (this one is {status.status}).</p>}
    {status?.receipt_mode && <>
      {!status.lines?.length && <p className="text-sm text-slate-600">This return has no stock lines.</p>}
      {status.lines?.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
        <thead><tr className="text-left text-slate-600"><th>Item</th><th>Returned</th><th>Credit only</th>
          <th>Received</th><th>Outstanding</th><th>Receive now</th><th>Condition</th><th>Location</th></tr></thead>
        <tbody>{status.lines.map((line) => {
          const id = line.sales_return_item_id;
          const row = lines[id] || {};
          const condition = row.condition || "GOOD";
          const choices = allowedLocations(condition);
          const done = !(Number(line.outstanding_base_qty) > 0);
          return <tr key={id} className="border-t border-slate-100 align-top">
            <td className="py-1">{line.product_name}</td><td>{line.returned_base_qty}</td>
            <td>{editable ? <span className="flex gap-1">
              <input className={`${input} w-20`} aria-label="Credit only quantity"
                value={creditDraft[id] ?? line.credit_only_qty}
                onChange={(e) => setCreditDraft((d) => ({ ...d, [id]: e.target.value }))} />
              {creditDraft[id] !== undefined && <button type="button" className="text-xs underline" disabled={busy}
                onClick={() => saveCredit(line)}>Save</button>}
            </span> : line.credit_only_qty}</td>
            <td>{line.received_base_qty}</td><td>{line.outstanding_base_qty}</td>
            <td><input className={`${input} w-24`} aria-label="Received quantity" inputMode="decimal" disabled={!editable || done}
              value={row.base_qty || ""} onChange={(e) => set(id, "base_qty", e.target.value)} /></td>
            <td><select className={input} aria-label="Condition" value={condition} disabled={!editable || done}
              onChange={(e) => set(id, "condition", e.target.value)}>
              <option value="GOOD">Good</option><option value="DAMAGED">Damaged</option><option value="EXPIRED">Expired</option>
            </select></td>
            <td><select className={input} aria-label="Location" value={row.location_id || ""} disabled={!editable || done}
              onChange={(e) => set(id, "location_id", e.target.value)}>
              <option value="">{choices.length ? "Select location" : (condition === "GOOD"
                ? "No sellable location" : "No non-sellable location")}</option>
              {choices.map((l) => <option key={l.id} value={l.id}>{l.name || l.location_name || `Location ${l.id}`}</option>)}
            </select></td>
          </tr>;
        })}</tbody></table></div>}
      {editable && <button type="button" className={button} disabled={busy} onClick={receive}>
        {busy ? "Saving…" : "Record receipt"}</button>}
      <h3 className="text-sm font-semibold text-[#0d254b]">Receipt history</h3>
      {!status.receipts?.length && <p className="text-sm text-slate-600">No receipts recorded yet.</p>}
      {(status.receipts || []).map((receipt) => <div key={receipt.id} className="flex flex-wrap justify-between gap-2 border-t pt-2 text-sm">
        <span>Receipt #{receipt.id} · {receipt.status} · {receipt.lines.map((l) => `${l.base_qty} ${l.condition.toLowerCase()}`).join(", ")}</span>
        {receipt.status === "POSTED" && <button type="button" className="underline" disabled={busy}
          onClick={() => reverse(receipt)}>Reverse</button>}
      </div>)}
    </>}
  </section>;
}

export default function UomGovernancePage() {
  return <Layout><div className="min-w-0 space-y-2 p-2 sm:p-4">
    <Breadcrumb type="purchase" label="Units, Pricing & Returns" />
    <ModuleTabs type="inventory" />
    <h1 className="pt-1 text-lg font-semibold text-[#0d254b]">Units, pricing and returns</h1>
    <Features />
    <Approvals />
    <PriceLists />
    <ReturnReceipts initialReturnId={new URLSearchParams(window.location.search).get("return") || ""} />
  </div></Layout>;
}
