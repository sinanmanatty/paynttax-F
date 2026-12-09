import { useCallback, useEffect, useState } from "react";
import ItemPricesTab from "../../components/inventory/ItemPricesTab";
import { canWrite } from "../../utils/permissionAliases";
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
import { getAllSalesReturns } from "../../services/billing/salesReturnService";
import { apiErrorMessage } from "../../utils/apiError";

// UOM v3 governance screen, one job per tab: quick item price update, price lists (S13), price approvals inbox
// (S12), sales return receipts (S10) and feature switches (S8). Features the server has not released are hidden. The server
// enforces every rule; this page only submits and shows results.
// Always a string: a 422 `detail` is a list, and rendering it crashed the whole app.
const detail = (error, fallback) => apiErrorMessage(error, fallback);
// Server decimals arrive as "90.000000" or "0E-17"; show them as plain numbers.
const num = (value) => (value === null || value === undefined || value === "" ? "-" : String(Number(Number(value).toFixed(6))));
const isNumberText = (value) => /^\s*(\d+(\.\d*)?|\.\d+)\s*$/.test(String(value));
const NUMBER_HELP = "Use digits only, without commas (for example 1000 or 12.50)";
// One look for every tab: same card, text size, buttons and blue table header as the price list tab.
const box = "space-y-3 rounded border border-gray-200 bg-white p-4";
const input = "h-8 rounded border border-gray-300 bg-white px-2 text-xs";
const button = "h-8 rounded bg-[#0146AD] px-4 text-xs font-semibold text-white hover:bg-[#003f98] disabled:opacity-50";
const plainButton = "h-8 rounded border border-gray-300 px-3 text-xs hover:bg-gray-100 disabled:opacity-50";
const heading = "text-sm font-semibold text-[#0d254b]";
const help = "text-xs text-slate-600";
const thc = "border-r border-white/20 bg-[#0146AD] px-3 py-2 text-left text-xs font-medium uppercase text-white last:border-r-0";
const tdc = "border-b border-gray-200 px-3 py-1.5 text-xs";
const emptyText = "text-xs text-slate-500";
const card = "space-y-1 rounded border border-gray-200 p-3 text-xs";

function Field({ label, children }) {
  return <div className="flex min-w-0 flex-col gap-1">
    <span className="text-xs text-slate-600" aria-hidden="true">{label}</span>{children}</div>;
}

const FEATURES = {
  PRICE_LISTS: ["Customer price lists", "Give some customers a different price. Bills pick it automatically."],
  MIN_PRICE_ENFORCEMENT: ["Minimum price approval",
    "A sale below the minimum price (without tax) needs approval before it can be saved."],
  RETURN_RECEIPTS: ["Receive returned goods", "Returned stock is added only after you record the goods."],
  LANDED_COST: ["Landed cost on purchases",
    "Add transport or loading charges on the Purchase page. They raise item cost and the supplier's bill amount."],
};
const isOn = (row) => Boolean(row?.effective ?? (row?.enabled && row?.released !== false));

// The company's switches, loaded once for the whole page. rows is null until the first answer arrives.
function useFeatures() {
  const isAdmin = useAuthStore((state) => state.role) === "admin";
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => getInventoryFeatures().then((r) => setRows(r.data?.data || []))
    .catch((e) => { setRows((current) => current || []); setError(detail(e, "Could not load settings")); }), []);
  useEffect(() => { load(); }, [load]);
  const setOn = async (feature, on) => {
    setBusy(true); setError("");
    try { await setInventoryFeature(feature, on); await load(); }
    catch (e) { setError(detail(e, "Could not change the setting")); }
    finally { setBusy(false); }
  };
  const row = (feature) => (rows || []).find((f) => f.feature === feature);
  return { rows: rows || [], loaded: rows !== null, row, setOn, busy, error, isAdmin,
    released: (feature) => row(feature)?.released !== false };
}

// Shown on a tab whose switch is off, so it can be turned on right there.
function OffNotice({ features, feature }) {
  const row = features.row(feature);
  if (!row || isOn(row)) return null;
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">
    <span>{FEATURES[feature][0]} is turned off.
      {features.isAdmin ? " Bills do not use it yet." : " Ask your company admin to turn it on."}</span>
    {features.isAdmin && <button type="button" className={button} disabled={features.busy}
      onClick={() => features.setOn(feature, true)}>Turn on now</button>}
  </div>;
}

function Settings({ features }) {
  const rows = features.rows.filter((row) => row.released !== false);
  return <section className={box} aria-label="Inventory feature settings">
    <h2 className={heading}>Settings</h2>
    <p className={help}>Turn on only what your shop needs.</p>
    {rows.map((row) => <div key={row.feature} className="flex items-center justify-between gap-3 border-t border-gray-200 pt-3 text-xs">
      <span><span className="text-sm font-medium">{FEATURES[row.feature]?.[0] || row.feature}</span>
        <span className={`ml-2 rounded px-2 py-0.5 text-[11px] font-medium ${row.enabled
          ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}>{row.enabled ? "On" : "Off"}</span>
        <span className="block text-xs text-slate-600">{FEATURES[row.feature]?.[1]}</span></span>
      <button type="button" className={row.enabled ? plainButton : button} disabled={!features.isAdmin || features.busy}
        title={features.isAdmin ? undefined : "Only the company admin can change this"}
        onClick={() => features.setOn(row.feature, !row.enabled)}>{row.enabled ? "Turn off" : "Turn on"}</button>
    </div>)}
    <p className="border-t border-gray-200 pt-3 text-xs text-slate-500">Units (box, kg, piece) and their sizes are set on each item.</p>
  </section>;
}

// UOM v3 S6: what an approver needs to see before deciding (F1). document_ref is "key:<billing key>" or
// "invoice:<draft id>"; the server binds the approval to exactly that document.
const documentLabel = (ref) => {
  const [kind, ...rest] = String(ref || "").split(":");
  const value = rest.join(":");
  if (kind === "invoice") return `Draft invoice #${value}`;
  if (kind === "key") return `Billing document ${value.slice(0, 8)}`;   // enough to tell bills apart
  return ref || "-";
};
const STATUS_VIEWS = { PENDING: "PENDING", DECIDED: "APPROVED,REJECTED,CONSUMED" };
const FORBIDDEN_TEXT = "You do not have permission to review price approvals. Ask a company admin to assign "
  + "PRICE_OVERRIDE_APPROVE.";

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
    className={view === key ? button : plainButton} onClick={() => setView(key)}>{label}</button>;
  return <section className={box} aria-label="Price approvals">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className={heading}>Price approvals</h2>
      <span className="flex gap-2">
        {tab("PENDING", "Pending")}
        {tab("DECIDED", "Decided")}
        <button type="button" className={plainButton} disabled={busy}
          onClick={() => load()}>Refresh</button>
      </span>
    </div>
    <p className={help}>Staff asked to sell below the minimum price. Approve or reject. Amounts are without tax.</p>
    {forbidden && <p role="alert" className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">{FORBIDDEN_TEXT}</p>}
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    {!forbidden && (rows.length === 0
      ? <p className={emptyText}>{view === "PENDING" ? "No pending requests." : "No decided requests."}</p>
      : rows.map((row) => <div key={row.id} className={card}
        data-testid={`approval-${row.id}`}>
        <p className="text-sm font-semibold text-[#0d254b]">{row.product_name || `Product #${row.product_id}`}
          {row.unit_name && <span> · {row.unit_name}</span>}
          {row.batch_no && <span> · Batch {row.batch_no}</span>}</p>
        <p>Requested {num(row.requested_price)} (minimum {num(row.min_price)}) · Customer: {row.customer_name
          || (row.customer_id ? `#${row.customer_id}` : "none")} · {documentLabel(row.document_ref)}</p>
        <p className="text-slate-600">Reason: {row.reason} · requested by {row.requested_by_name || row.requested_by_role}
          {row.created_at && <span> on {String(row.created_at).replace("T", " ").slice(0, 16)}</span>}</p>
        {row.status === "PENDING" ? <div className="flex flex-wrap items-center gap-2">
          <input className={input} aria-label={`Decision reason for request ${row.id}`} placeholder="Reason (optional)"
            value={reasons[row.id] || ""} onChange={(e) => setReasons({ ...reasons, [row.id]: e.target.value })} />
          <button type="button" className={button} disabled={busy} onClick={() => decide(row, true)}>Approve</button>
          <button type="button" className={plainButton} disabled={busy}
            onClick={() => decide(row, false)}>Reject</button>
        </div> : <p className="text-slate-600">{row.status}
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
export function PriceLists({ showMinimum = true }) {
  const [lists, setLists] = useState([]);
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [newList, setNewList] = useState({ name: "", tax_inclusive: false, is_default: false });
  const [entry, setEntry] = useState({ product_id: "", unit_id: "", price: "", min_price: "", valid_from: "", valid_to: "" });
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState(new Map());
  const [productUnits, setProductUnits] = useState({ base: null, others: [], loaded: false });
  const [customers, setCustomers] = useState([]);
  const [assign, setAssign] = useState({ customer_id: "", price_list_id: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => getPriceLists().then((r) => {
    const rows = r.data?.data || [];
    setLists(rows);
    // Open a list straight away (the default one first), so prices can be typed without an extra click.
    setSelected((current) => current ?? (rows.find((l) => l.is_default) || rows[0])?.id ?? null);
  }).catch((e) => setError(detail(e, "Could not load price lists"))), []);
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
    const empty = { base: null, others: [], loaded: false };
    setProductUnits(empty);
    if (!entry.product_id) return undefined;
    let alive = true;   // a slow answer for the previous product must not overwrite this one
    getProductUnits(Number(entry.product_id)).then((r) => {
      const base = Number(r.data?.base_unit_id) || null;
      const others = (r.data?.data || []).filter((m) => m.is_active !== false && m.sales_enabled)
        .map((m) => Number(m.unit_id)).filter((id) => id !== base);
      if (alive) setProductUnits({ base, others, loaded: true });
    }).catch(() => { if (alive) setProductUnits(empty); });
    return () => { alive = false; };
  }, [entry.product_id]);
  const noUnit = productUnits.loaded && !productUnits.base && !productUnits.others.length;
  const needsUnit = productUnits.loaded && !productUnits.base && productUnits.others.length > 0;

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
    if (!entry.product_id || entry.price === "") { setError("Choose a product and enter a price"); return; }
    if (!isNumberText(entry.price) || (entry.min_price !== "" && !isNumberText(entry.min_price))) { setError(NUMBER_HELP); return; }
    if (noUnit) { setError("This product has no base unit yet. Set it on the item first, then add the price."); return; }
    if (needsUnit && !entry.unit_id) { setError("Choose a unit"); return; }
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

  const customerName = (c) => c.name || c.customer_name || c.ledger_name || `#${c.id}`;
  const small = "h-8 rounded border border-gray-300 bg-white px-2 text-xs";
  const btn = "h-8 rounded bg-[#0146AD] px-4 text-xs font-semibold text-white hover:bg-[#003f98] disabled:opacity-50";
  const ghost = "text-xs text-[#0146AD] hover:underline disabled:opacity-50";
  const [newOpen, setNewOpen] = useState(false);
  const creating = newOpen || !lists.length;
  return <section className="space-y-3" aria-label="Price lists">
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    {notice && <p className="rounded bg-green-50 px-3 py-2 text-xs text-green-700">{notice}</p>}

    <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        {lists.map((list) => <button key={list.id} type="button" aria-pressed={selected === list.id}
          className={`h-8 rounded px-3 text-xs ${selected === list.id ? "bg-[#0146AD] text-white" : "border border-gray-300 hover:bg-gray-100"}`}
          onClick={() => setSelected(list.id)}>{list.name}{list.is_default ? " (default)" : ""}
          {list.is_active === false ? " (inactive)" : ""}</button>)}
        {lists.length > 0 && <button type="button" className={ghost} onClick={() => setNewOpen(!newOpen)}>
          {newOpen ? "Cancel" : "+ New list"}</button>}
      </div>

      {creating && <div className="flex flex-wrap items-center gap-3 rounded bg-gray-50 p-2">
        <input className={`${small} w-48`} placeholder="New list name" value={newList.name}
          onChange={(e) => setNewList({ ...newList, name: e.target.value })} />
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={newList.tax_inclusive}
          onChange={(e) => setNewList({ ...newList, tax_inclusive: e.target.checked })} />Prices include tax</label>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={newList.is_default}
          onChange={(e) => setNewList({ ...newList, is_default: e.target.checked })} />Default list</label>
        <button type="button" className={btn} disabled={busy} onClick={addList}>Add list</button>
      </div>}

      {current && <>
        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
          <span>{current.tax_inclusive ? "Prices include tax" : "Prices exclude tax"}</span>
          <button type="button" className={ghost} disabled={busy}
            onClick={() => updateList({ is_default: !current.is_default })}>
            {current.is_default ? "Remove default" : "Make default"}</button>
          <button type="button" className={ghost} disabled={busy}
            onClick={() => updateList({ is_active: current.is_active === false })}>
            {current.is_active === false ? "Activate" : "Deactivate"}</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className={`${small} min-w-44`} aria-label="Product" value={entry.product_id}
            onChange={(e) => setEntry({ ...entry, product_id: e.target.value, unit_id: "" })}>
            <option value="">Choose item</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className={small} aria-label="Unit" value={entry.unit_id} disabled={!entry.product_id}
            onChange={(e) => setEntry({ ...entry, unit_id: e.target.value })}>
            <option value="">{needsUnit ? "Select unit" : noUnit ? "No unit set" : productUnits.base
              ? `Base unit (${unitName(productUnits.base)})` : "Base unit"}</option>
            {productUnits.others.map((id) => <option key={id} value={id}>{unitName(id)}</option>)}
          </select>
          <input className={`${small} w-24 text-right`} aria-label="Price" placeholder="Price" inputMode="decimal"
            value={entry.price} onChange={(e) => setEntry({ ...entry, price: e.target.value })} />
          {showMinimum && <input className={`${small} w-32 text-right`} aria-label="Minimum price"
            placeholder="Lowest (no tax)" inputMode="decimal" value={entry.min_price}
            onChange={(e) => setEntry({ ...entry, min_price: e.target.value })} />}
          <input className={small} aria-label="Valid from" type="date" title="From date (optional)" value={entry.valid_from}
            onChange={(e) => setEntry({ ...entry, valid_from: e.target.value })} />
          <input className={small} aria-label="Valid to" type="date" title="To date (optional)" value={entry.valid_to}
            onChange={(e) => setEntry({ ...entry, valid_to: e.target.value })} />
          <button type="button" className={btn} disabled={busy} onClick={saveEntry}>Save price</button>
        </div>
        {noUnit && <p className="text-xs text-amber-700">This item has no base unit. Open the item, set its base unit, then add its price here.</p>}
        {!items.length ? <p className="text-xs text-gray-500">No prices in this list yet.</p> :
          <div className="overflow-x-auto rounded border border-gray-200"><table className="w-full min-w-[480px] border-separate border-spacing-0 text-xs">
            <thead><tr><th className={thc}>Item</th><th className={thc}>Unit</th><th className={`${thc} text-right`}>Price</th>
              {showMinimum && <th className={`${thc} text-right`}>Lowest</th>}<th className={thc}>From</th><th className={thc}>To</th></tr></thead>
            <tbody>{items.map((row) => <tr key={row.id} className="odd:bg-white even:bg-gray-50">
              <td className={tdc}>{productName(row.product_id)}</td><td className={tdc}>{unitName(row.unit_id)}</td>
              <td className={`${tdc} text-right`}>{num(row.price)}</td>
              {showMinimum && <td className={`${tdc} text-right`}>{num(row.min_price)}</td>}
              <td className={tdc}>{row.valid_from ? String(row.valid_from) : "-"}</td>
              <td className={tdc}>{row.valid_to ? String(row.valid_to) : "-"}</td></tr>)}</tbody>
          </table></div>}
      </>}
    </div>

    <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-gray-700">Customer price list</span>
        <select className={small} aria-label="Customer" value={assign.customer_id}
          onChange={(e) => {
            const customer = customers.find((c) => String(c.id) === e.target.value);
            setAssign({ customer_id: e.target.value, price_list_id: customer?.price_list_id ? String(customer.price_list_id) : "" });
          }}>
          <option value="">Choose customer</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{customerName(c)}</option>)}
        </select>
        <select className={small} aria-label="Customer price list" value={assign.price_list_id}
          onChange={(e) => setAssign({ ...assign, price_list_id: e.target.value })}>
          <option value="">Default prices</option>
          {lists.filter((l) => l.is_active !== false).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <button type="button" className={btn} disabled={busy} onClick={assignCustomer}>Assign</button>
      </div>
      {current && <p className="text-xs text-gray-600">Customers on {current.name}: {assigned.length
        ? assigned.map(customerName).join(", ") : "none"}</p>}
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
  const [waiting, setWaiting] = useState(null);   // null until the list has loaded
  const [locationError, setLocationError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(newReceiptKey);

  useEffect(() => {
    getStockLocations().then((res) => setLocations(locationRows(res))).catch((e) => {
      setLocations([]);
      setLocationError(detail(e, "Could not load stock locations"));
    });
  }, []);
  useEffect(() => {
    // Posted returns that add stock only through receipts, so nobody has to remember an internal ID.
    Promise.resolve(getAllSalesReturns?.()).then((res) => setWaiting(locationRows(res)
      .filter((r) => r.receipt_mode && r.status === "posted"))).catch(() => setWaiting([]));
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
    if (entries.some(([, v]) => !isNumberText(v.base_qty))) { setError(NUMBER_HELP); return; }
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
    try { await fn(); await load(status?.sales_return_id); return true; }
    catch (e) { setError(detail(e, "Could not complete the action")); return false; }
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
  const saveCredit = async (line) => {
    const qty = creditDraft[line.sales_return_item_id];
    if (qty === undefined || qty === "" || Number(qty) < 0) { setError("Credit Only quantity must be zero or more"); return; }
    if (!isNumberText(qty)) { setError(NUMBER_HELP); return; }
    // The typed value is cleared only once the server has accepted it.
    if (await act(() => setCreditOnly(status.sales_return_id, line.sales_return_item_id, String(qty).trim()))) {
      setCreditDraft((d) => ({ ...d, [line.sales_return_item_id]: undefined }));
    }
  };
  const reverse = (receipt) => {
    if (!window.confirm(`Reverse receipt #${receipt.id}? Its stock will be taken back out.`)) return;
    act(() => reverseReturnReceipt(receipt.id));
  };

  const editable = Boolean(status?.receipt_mode) && status.status === "posted";
  return <section className={box} aria-label="Sales return receipts">
    <h2 className={heading}>Receive returned goods</h2>
    <p className={help}>Stock comes back only after you record the goods here.</p>
    <ol className="list-decimal pl-5 text-xs text-slate-600">
      <li>On Sales Return, tick "Receive goods after inspection" and save.</li>
      <li>Choose that return below.</li>
      <li>Enter quantity, condition and location, then press Record receipt.</li>
    </ol>
    {waiting?.length === 0 && <p className={help}>No return is waiting for goods yet.</p>}
    <div className="flex flex-wrap gap-2">
      {waiting?.length > 0 && <select className={input} aria-label="Return waiting for goods" value={returnId}
        onChange={(e) => { setReturnId(e.target.value); setLines({}); setCreditDraft({}); if (e.target.value) load(e.target.value); }}>
        <option value="">Choose a return</option>
        {waiting.map((r) => <option key={r.id} value={r.id}>
          {[r.return_no, r.customer_name, String(r.return_date || "").slice(0, 10)].filter(Boolean).join(" · ")}</option>)}
      </select>}
      <input className={input} placeholder="Sales return ID" value={returnId}
      onChange={(e) => setReturnId(e.target.value)} />
      <button type="button" className={button} onClick={() => load()} disabled={loading}>{loading ? "Opening…" : "Open"}</button></div>
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    {status && !status.receipt_mode && <p className={help}>This return was restocked when it was posted; it takes no receipts.</p>}
    {status?.receipt_mode && status.status !== "posted" && <p className={help}>
      Receipts can be recorded only on a posted return (this one is {status.status}).</p>}
    {status?.receipt_mode && <>
      {locationError && <p className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">
        {locationError}. Goods cannot be received without a stock location; ask the company admin for access.</p>}
      {!status.lines?.length && <p className={help}>This return has no stock lines.</p>}
      {status.lines?.length > 0 && <div className="overflow-x-auto rounded border border-gray-200"><table className="w-full min-w-[760px] border-separate border-spacing-0 text-xs">
        <thead><tr>{["Item", "Returned", "Credit only", "Received", "Outstanding", "Receive now", "Condition", "Location"]
          .map((h) => <th key={h} className={thc}>{h}</th>)}</tr></thead>
        <tbody>{status.lines.map((line) => {
          const id = line.sales_return_item_id;
          const row = lines[id] || {};
          const condition = row.condition || "GOOD";
          const choices = allowedLocations(condition);
          const done = !(Number(line.outstanding_base_qty) > 0);
          return <tr key={id} className="align-top">
            <td className={tdc}>{line.product_name}</td><td className={tdc}>{num(line.returned_base_qty)}</td>
            <td className={tdc}>{editable ? <span className="flex gap-1">
              <input className={`${input} w-20`} aria-label="Credit only quantity"
                value={creditDraft[id] ?? num(line.credit_only_qty)}
                onChange={(e) => setCreditDraft((d) => ({ ...d, [id]: e.target.value }))} />
              {creditDraft[id] !== undefined && <button type="button" className="text-xs underline" disabled={busy}
                onClick={() => saveCredit(line)}>Save</button>}
            </span> : num(line.credit_only_qty)}</td>
            <td className={tdc}>{num(line.received_base_qty)}</td><td className={tdc}>{num(line.outstanding_base_qty)}</td>
            <td className={tdc}><input className={`${input} w-24`} aria-label="Received quantity" inputMode="decimal" disabled={!editable || done}
              value={row.base_qty || ""} onChange={(e) => set(id, "base_qty", e.target.value)} /></td>
            <td className={tdc}><select className={input} aria-label="Condition" value={condition} disabled={!editable || done}
              onChange={(e) => set(id, "condition", e.target.value)}>
              <option value="GOOD">Good</option><option value="DAMAGED">Damaged</option><option value="EXPIRED">Expired</option>
            </select></td>
            <td className={tdc}><select className={input} aria-label="Location" value={row.location_id || ""} disabled={!editable || done}
              onChange={(e) => set(id, "location_id", e.target.value)}>
              <option value="">{choices.length ? "Select location" : (condition === "GOOD"
                ? "No sellable location" : "No non-sellable location")}</option>
              {choices.map((l) => <option key={l.id} value={l.id}>{l.name || l.location_name || `Location ${l.id}`}</option>)}
            </select></td>
          </tr>;
        })}</tbody></table></div>}
      {editable && <button type="button" className={button} disabled={busy} onClick={receive}>
        {busy ? "Saving…" : "Record receipt"}</button>}
      <h3 className={heading}>Receipt history</h3>
      {!status.receipts?.length && <p className={help}>No receipts recorded yet.</p>}
      {(status.receipts || []).map((receipt) => <div key={receipt.id} className={`${card} flex flex-wrap items-center justify-between gap-2`}>
        <span>Receipt #{receipt.id} · {receipt.status} · {receipt.lines.map((l) => `${num(l.base_qty)} ${l.condition.toLowerCase()}`).join(", ")}</span>
        {receipt.status === "POSTED" && <button type="button" className="text-xs text-[#0146AD] hover:underline" disabled={busy}
          onClick={() => reverse(receipt)}>Reverse</button>}
      </div>)}
    </>}
  </section>;
}

const TABS = [
  ["items", "Item prices"], ["lists", "Price lists"], ["approvals", "Price approvals", "MIN_PRICE_ENFORCEMENT"],
  ["returns", "Returns", "RETURN_RECEIPTS"], ["settings", "Settings"],
];

export default function UomGovernancePage() {
  const returnId = new URLSearchParams(window.location.search).get("return") || "";
  const role = useAuthStore((state) => state.role);
  const permissions = useAuthStore((state) => state.permissions);
  const mayPrice = canWrite(role, permissions, "ITEM");       // same rule as editing one item
  const [tab, setTab] = useState(returnId ? "returns" : mayPrice ? "items" : "lists");
  const [pricesOpened, setPricesOpened] = useState(false);
  const features = useFeatures();
  // A feature the server has not released has no tab at all.
  const tabs = TABS.filter(([key, , feature]) => (key !== "items" || mayPrice) && (!feature || features.released(feature)));
  const active = tabs.some(([key]) => key === tab) ? tab : "lists";
  // Once opened, the price sheet stays mounted so typed prices survive a look at another tab.
  if (active === "items" && !pricesOpened) setPricesOpened(true);
  return <Layout><div className="min-w-0 space-y-3 p-2 sm:p-4">
    <Breadcrumb type="purchase" label="Units, Pricing & Returns" />
    <ModuleTabs type="inventory" />
    {features.error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{features.error}</p>}
    {!features.loaded ? <p className={help}>Loading…</p> : <>
      <div role="tablist" aria-label="Sections" className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={active === key}
          className={`whitespace-nowrap border-b-2 px-2 py-2 text-sm sm:px-4 ${active === key
            ? "border-[#0146AD] font-semibold text-[#0146AD]" : "border-transparent text-slate-600"}`}
          onClick={() => setTab(key)}>{label}</button>)}
      </div>
      {pricesOpened && mayPrice && <div hidden={active !== "items"}><ItemPricesTab /></div>}
      {active === "lists" && <>
        <OffNotice features={features} feature="PRICE_LISTS" />
        <PriceLists showMinimum={features.released("MIN_PRICE_ENFORCEMENT")} />
      </>}
      {active === "approvals" && <>
        <OffNotice features={features} feature="MIN_PRICE_ENFORCEMENT" />
        <Approvals />
      </>}
      {active === "returns" && <>
        <OffNotice features={features} feature="RETURN_RECEIPTS" />
        <ReturnReceipts initialReturnId={returnId} />
      </>}
      {active === "settings" && <Settings features={features} />}
    </>}
  </div></Layout>;
}
