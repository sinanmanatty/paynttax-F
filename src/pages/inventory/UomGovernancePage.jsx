import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import ItemPricesTab from "../../components/inventory/ItemPricesTab";
import { currencyDecimals, roundMoney } from "../../utils/money";
import { canWrite } from "../../utils/permissionAliases";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import CountBadge from "../../components/common/CountBadge";
import { usePriceApprovalStore } from "../../store/priceApprovalStore";
import { useAuthStore } from "../../store/authStore";
import {
  getPriceApprovals,
  decidePriceApproval,
  assignCustomerPriceList, assignSupplierPriceList, bulkSavePriceListItems, createPriceList,
  createReturnReceipt, deletePriceList, deletePriceListItem, getInventoryFeatures, getPriceListItems,
  getPriceListPreview, getPriceLists, getReturnReceipts, reverseReturnReceipt, savePriceListItem,
  setCreditOnly, setInventoryFeature, updatePriceList, updatePriceListItem,
} from "../../services/inventory/uomV3Service";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { getAllBranches } from "../../services/creations/branchService";
import { getProducts } from "../../services/creations/productService";
import { getUnits } from "../../services/creations/unitService";
import { getProductUnits } from "../../services/creations/productUomService";
import { getAllCustomers } from "../../services/creations/customerService";
import { getAllSuppliers } from "../../services/creations/supplierService";
import { getAllSalesReturns } from "../../services/billing/salesReturnService";
import { apiErrorMessage } from "../../utils/apiError";

// UOM v3 governance screen, one job per tab: quick item price update, price lists (S13), sales return
// receipts (S10) and feature switches (S8). Features the server has not released are hidden. The server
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
const card = "space-y-1 rounded border border-gray-200 p-3 text-xs";

function Field({ label, children }) {
  return <div className="flex min-w-0 flex-col gap-1">
    <span className="text-xs text-slate-600" aria-hidden="true">{label}</span>{children}</div>;
}

const FEATURES = {
  PRICE_LISTS: ["Customer price lists", "Give some customers a different price. Bills pick it automatically."],
  RETURN_RECEIPTS: ["Receive returned goods", "Returned stock is added only after you record the goods."],
  MIN_PRICE_ENFORCEMENT: ["Minimum selling price approval",
    "A sale below the minimum price needs an approval before it can be saved."],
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
  // Only the pricing / unit switches listed above belong here (repair jobs has its own switch on Inventory Units).
  const rows = features.rows.filter((row) => row.released !== false && FEATURES[row.feature]);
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

const rowsOf = (res) => {
  const data = res?.data?.data ?? res?.data ?? res ?? [];
  return Array.isArray(data) ? data : [];
};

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
// CONSUMED is an approval that a posted invoice has used.
const STATUS_COLOURS = { PENDING: "bg-yellow-100 text-yellow-800", APPROVED: "bg-green-100 text-green-800",
  CONSUMED: "bg-green-100 text-green-800", REJECTED: "bg-red-100 text-red-700" };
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
  const [openId, setOpenId] = useState(null);      // the one request whose details are showing
  const load = useCallback(() => {
    setError("");
    void usePriceApprovalStore.getState().refresh();   // the red counts follow each decision and Refresh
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
      : <div className="overflow-x-auto rounded border border-gray-200">
        <table className="w-full min-w-[520px] border-separate border-spacing-0 text-xs" aria-label="Price requests">
          <thead><tr><th className={`${thc} w-16`}>ID</th><th className={thc}>Request</th>
            <th className={`${thc} w-28`}>Status</th><th className={`${thc} w-16 text-center`}>Action</th></tr></thead>
          <tbody>{rows.map((row) => {
            const open = openId === row.id;
            const title = <>{row.product_name || `Product #${row.product_id}`}
              {row.unit_name && <span> · {row.unit_name}</span>}
              {row.batch_no && <span> · Batch {row.batch_no}</span>}</>;
            return <Fragment key={row.id}>
              <tr data-testid={`approval-${row.id}`} className="hover:bg-blue-50">
                <td className={`${tdc} tabular-nums`}>#{row.id}</td>
                <td className={`${tdc} font-medium`}>{title}</td>
                <td className={tdc}><span className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                  STATUS_COLOURS[row.status] || "bg-gray-100 text-gray-700"}`}>{row.status}</span></td>
                <td className={`${tdc} text-center`}>
                  <button type="button" className="h-6 w-8 rounded border border-gray-300 hover:bg-gray-100"
                    aria-expanded={open} aria-label={`Details of request ${row.id}`}
                    onClick={() => setOpenId(open ? null : row.id)}>{open ? "▲" : "▼"}</button></td>
              </tr>
              {open && <tr><td colSpan={4} className="space-y-1 border-b border-gray-200 bg-gray-50 px-3 py-2 text-xs">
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
              </td></tr>}
            </Fragment>;
          })}</tbody>
        </table>
      </div>)}
  </section>;
}

// S7 price lists: list settings (tax basis, default, active), dated product/unit prices and customer assignment.
// The server resolves prices (customer list, then default list, then the normal price) and checks every rule.
const ruleFromList = (list) => {
  const value = Number(list?.rule_value || 0);
  return {
    type: list?.rule_type || "none",
    dir: value < 0 ? "down" : "up",
    value: value ? String(Math.abs(value)) : "",
  };
};

export function PriceLists() {
  const [lists, setLists] = useState([]);
  const [selected, setSelected] = useState(null);
  const [subTab, setSubTab] = useState("items");
  const [items, setItems] = useState([]);
  const [newList, setNewList] = useState({
    name: "", list_type: "sales", branch_id: "", customer_group: "", currency: "",
    tax_inclusive: false, is_default: false,
  });
  const [scope, setScope] = useState({ branch_id: "", customer_group: "", currency: "" });
  const [entry, setEntry] = useState({ product_id: "", unit_id: "", min_qty: "1", price: "", valid_from: "", valid_to: "" });
  const [productSearch, setProductSearch] = useState("");
  const [itemFilter, setItemFilter] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState("");
  const [confirmDeleteList, setConfirmDeleteList] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editUnits, setEditUnits] = useState({ base: null, others: [], loaded: false });
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkSearch, setBulkSearch] = useState("");
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkPage, setBulkPage] = useState(0);
  const [bulkDates, setBulkDates] = useState({ valid_from: "", valid_to: "" });
  const [bulkDrafts, setBulkDrafts] = useState({});
  const [bulkMinPrices, setBulkMinPrices] = useState({});
  const [bulkMaxPrices, setBulkMaxPrices] = useState({});
  const [bulkMinQtys, setBulkMinQtys] = useState({});
  const [bulkUnits, setBulkUnits] = useState({});
  const [bulkUnitCache, setBulkUnitCache] = useState({});
  const places = currencyDecimals();
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState(new Map());
  const [productUnits, setProductUnits] = useState({ base: null, others: [], loaded: false });
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [assign, setAssign] = useState({ customer_id: "", price_list_id: "" });
  const [assignSupplier, setAssignSupplier] = useState({ supplier_id: "", price_list_id: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [rule, setRule] = useState({ type: "none", dir: "up", value: "" });
  const [preview, setPreview] = useState(null);
  const [previewSearch, setPreviewSearch] = useState("");
  const [previewOffset, setPreviewOffset] = useState(0);
  const [previewDraftActive, setPreviewDraftActive] = useState(false);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const syncListState = useCallback((list) => {
    setRule(ruleFromList(list));
    setScope({
      branch_id: list?.branch_id ? String(list.branch_id) : "",
      customer_group: list?.customer_group || "",
      currency: list?.currency || "",
    });
  }, []);

  const selectList = useCallback((list) => {
    setSelected(list?.id ?? null);
    syncListState(list);
    setRenaming(false);
    setConfirmDeleteList(false);
    setEditingItem(null);
    setConfirmDeleteItemId(null);
  }, [syncListState]);

  const load = useCallback((preferredId) => getPriceLists().then((r) => {
    const rows = r.data?.data || [];
    setLists(rows);
    // Open a list straight away (the default one first), so prices can be typed without an extra click.
    const targetId = preferredId !== undefined ? preferredId : selectedRef.current;
    const picked = rows.find((l) => l.id === targetId) || rows.find((l) => l.is_default) || rows[0] || null;
    setSelected(picked?.id ?? null);
    syncListState(picked);
  }).catch((e) => setError(detail(e, "Could not load price lists"))), [syncListState]);
  useEffect(() => {
    load();
    getAllBranches().then((r) => setBranches(rowsOf(r))).catch(() => setBranches([]));
    getProducts().then((r) => setProducts(rowsOf(r))).catch(() => setProducts([]));
    getUnits().then((r) => setUnits(new Map(rowsOf(r).map((u) => [Number(u.id), u.short_name || u.name]))))
      .catch(() => setUnits(new Map()));
    getAllCustomers().then((r) => setCustomers(rowsOf(r))).catch(() => setCustomers([]));
    getAllSuppliers().then((r) => setSuppliers(rowsOf(r))).catch(() => setSuppliers([]));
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
  useEffect(() => {
    const empty = { base: null, others: [], loaded: false };
    setEditUnits(empty);
    if (!editingItem?.product_id) return undefined;
    let alive = true;
    getProductUnits(Number(editingItem.product_id)).then((r) => {
      const base = Number(r.data?.base_unit_id) || null;
      const others = (r.data?.data || []).filter((m) => m.is_active !== false && m.sales_enabled)
        .map((m) => Number(m.unit_id)).filter((id) => id !== base);
      if (alive) setEditUnits({ base, others, loaded: true });
    }).catch(() => { if (alive) setEditUnits(empty); });
    return () => { alive = false; };
  }, [editingItem?.product_id]);
  const noUnit = productUnits.loaded && !productUnits.base && !productUnits.others.length;
  const needsUnit = productUnits.loaded && !productUnits.base && productUnits.others.length > 0;

  const run = async (fn, done) => {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await fn(); if (done) setNotice(typeof done === "function" ? done() : done); } catch (e) { setError(detail(e, "The change was not saved")); }
    finally { setBusy(false); }
  };
  const productName = (id) => products.find((p) => Number(p.id) === Number(id))?.name || `Product ${id}`;
  const unitName = (id) => (id ? units.get(Number(id)) || `Unit ${id}` : "Base unit");
  const current = lists.find((l) => l.id === selected);

  const loadPreview = useCallback((params) => {
    if (!selected) return Promise.resolve();
    return getPriceListPreview(selected, params).then((r) => setPreview(r.data?.data || null))
      .catch((e) => setError(detail(e, "Could not load the preview")));
  }, [selected]);
  useEffect(() => {
    setPreview(null);
    setPreviewOffset(0);
    setPreviewDraftActive(false);
    if (selected) loadPreview({});
  }, [selected, loadPreview, current?.rule_type, current?.rule_value]);
  // Signed rule value as text ("-10" for a decrease), or null (and an error shown) when it is not valid.
  const ruleValue = () => {
    if (rule.type === "none") return "0";
    if (!isNumberText(rule.value)) { setError(NUMBER_HELP); return null; }
    if (rule.type === "percent" && rule.dir === "down" && Number(rule.value) >= 100) {
      setError("A percentage decrease must be below 100"); return null;
    }
    return `${rule.dir === "down" && Number(rule.value) !== 0 ? "-" : ""}${String(rule.value).trim()}`;
  };
  const saveRule = () => {
    const value = ruleValue();
    if (value === null) return;
    run(async () => { await updatePriceList(selected, { rule_type: rule.type, rule_value: value }); await load(); }, "Rate method saved");
  };
  const showDraftPreview = (nextOffset = 0) => {
    const value = ruleValue();
    if (value === null) return;
    setError("");
    setPreviewOffset(nextOffset);
    setPreviewDraftActive(true);
    loadPreview({
      rule_type: rule.type,
      rule_value: value,
      search: previewSearch.trim() || undefined,
      ...(nextOffset > 0 ? { offset: nextOffset } : {}),
    });
  };
  const pagePreview = (nextOffset) => {
    if (previewDraftActive) {
      showDraftPreview(nextOffset);
      return;
    }
    setPreviewOffset(nextOffset);
    loadPreview({
      search: previewSearch.trim() || undefined,
      ...(nextOffset > 0 ? { offset: nextOffset } : {}),
    });
  };

  const addList = () => {
    if (!newList.name.trim()) { setError("Enter a name for the price list"); return; }
    run(async () => {
      const res = await createPriceList({
        name: newList.name.trim(),
        list_type: newList.list_type || "sales",
        branch_id: newList.branch_id ? Number(newList.branch_id) : null,
        customer_group: newList.customer_group.trim() || null,
        currency: newList.currency.trim().toUpperCase() || null,
        tax_inclusive: newList.tax_inclusive,
        is_default: newList.is_default,
      });
      const createdId = res?.data?.data?.id;
      setNewList({
        name: "", list_type: "sales", branch_id: "", customer_group: "", currency: "",
        tax_inclusive: false, is_default: false,
      });
      setNewOpen(false);
      await load(createdId);
    }, "Price list created");
  };
  const saveScope = () => run(async () => {
    await updatePriceList(selected, {
      branch_id: scope.branch_id ? Number(scope.branch_id) : null,
      customer_group: scope.customer_group.trim() || null,
      currency: scope.currency.trim().toUpperCase() || null,
    });
    await load();
  }, "Scope saved");
  const updateList = (patch) => run(async () => { await updatePriceList(selected, patch); await load(); }, "Price list updated");
  const saveRename = () => {
    const name = renameText.trim();
    if (!name) { setError("Enter a name for the price list"); return; }
    run(async () => {
      await updatePriceList(selected, { name });
      setRenaming(false);
      await load();
    }, "Price list renamed");
  };
  const removeList = () => {
    if (!selected) return;
    run(async () => {
      await deletePriceList(selected);
      setConfirmDeleteList(false);
      await load(null);
    }, "Price list deleted");
  };
  const saveEntry = () => {
    if (!entry.product_id || entry.price === "") { setError("Choose a product and enter a price"); return; }
    if (!isNumberText(entry.price)) { setError(NUMBER_HELP); return; }
    if (entry.min_qty && (!isNumberText(entry.min_qty) || Number(entry.min_qty) <= 0)) {
      setError("Minimum quantity must be greater than 0"); return;
    }
    if (noUnit) { setError("This product has no base unit yet. Set it on the item first, then add the price."); return; }
    if (needsUnit && !entry.unit_id) { setError("Choose a unit"); return; }
    if (entry.valid_from && entry.valid_to && entry.valid_to < entry.valid_from) { setError("The end date is before the start date"); return; }
    run(async () => {
      await savePriceListItem(selected, {
        product_id: Number(entry.product_id), unit_id: entry.unit_id ? Number(entry.unit_id) : null,
        min_qty: entry.min_qty ? String(entry.min_qty).trim() : "1",
        price: entry.price, valid_from: entry.valid_from || null, valid_to: entry.valid_to || null,
      });
      setItems((await getPriceListItems(selected)).data?.data || []);
      setEntry({ product_id: entry.product_id, unit_id: "", min_qty: "1", price: "", valid_from: "", valid_to: "" });
      await loadPreview({});
    }, "Price saved");
  };
  const startEditItem = (row) => {
    setConfirmDeleteItemId(null);
    setEditingItem({
      id: row.id,
      product_id: row.product_id,
      unit_id: row.unit_id ? String(row.unit_id) : "",
      min_qty: row.min_qty ? num(row.min_qty) : "1",
      price: num(row.price),
      valid_from: row.valid_from ? String(row.valid_from) : "",
      valid_to: row.valid_to ? String(row.valid_to) : "",
    });
  };
  const saveEditItem = () => {
    if (!editingItem) return;
    if (editingItem.price === "" || !isNumberText(editingItem.price)) { setError(NUMBER_HELP); return; }
    if (!isNumberText(editingItem.min_qty) || Number(editingItem.min_qty) <= 0) {
      setError("Minimum quantity must be greater than 0"); return;
    }
    if (editingItem.valid_from && editingItem.valid_to && editingItem.valid_to < editingItem.valid_from) {
      setError("The end date is before the start date"); return;
    }
    run(async () => {
      await updatePriceListItem(selected, editingItem.id, {
        unit_id: editingItem.unit_id ? Number(editingItem.unit_id) : null,
        min_qty: String(editingItem.min_qty).trim(),
        price: String(editingItem.price).trim(),
        valid_from: editingItem.valid_from || null,
        valid_to: editingItem.valid_to || null,
      });
      setItems((await getPriceListItems(selected)).data?.data || []);
      setEditingItem(null);
      await loadPreview({});
    }, "Price updated");
  };
  const removeItem = (itemId) => {
    run(async () => {
      await deletePriceListItem(selected, itemId);
      setItems((await getPriceListItems(selected)).data?.data || []);
      setConfirmDeleteItemId(null);
      if (editingItem?.id === itemId) setEditingItem(null);
      await loadPreview({});
    }, "Price removed");
  };
  const loadBulkUnitsFor = (productId) => {
    if (bulkUnitCache[productId]) return;
    getProductUnits(Number(productId)).then((r) => {
      const base = Number(r.data?.base_unit_id) || null;
      const others = (r.data?.data || []).filter((m) => m.is_active !== false)
        .map((m) => Number(m.unit_id)).filter((id) => id && id !== base);
      setBulkUnitCache((prev) => ({ ...prev, [productId]: { base, others } }));
    }).catch(() => {});
  };
  const productTaxRate = (p) => {
    const isPurchase = (current?.list_type || "sales") === "purchase";
    const raw = isPurchase
      ? (p.default_purchase_tax_rate ?? p.purchase_tax_percent ?? 0)
      : (p.default_sales_tax_rate ?? p.sale_tax_percent ?? 0);
    return Number(raw) || 0;
  };
  const productCategory = (p) => p.category_name || p.category?.name || (typeof p.category === "string" ? p.category : "") || "-";
  const updateBulkDraft = (p, field, raw) => {
    const text = String(raw ?? "");
    if (text.trim() === "") {
      setBulkDrafts((prev) => {
        const next = { ...prev };
        delete next[p.id];
        return next;
      });
      return;
    }
    const cost = Number(p.purchase_cost) || 0;
    const tax = productTaxRate(p);
    const factor = 1 + tax / 100;
    const val = Number(text);
    if (!Number.isFinite(val)) {
      setBulkDrafts((prev) => ({ ...prev, [p.id]: { ...(prev[p.id] || {}), [field]: text } }));
      return;
    }
    let exc = 0;
    let inc = 0;
    let marginAmt = 0;
    let marginPct = 0;
    if (field === "exc") {
      exc = val;
      inc = roundMoney(exc * factor, places);
      marginAmt = roundMoney(exc - cost, places);
      marginPct = cost > 0 ? roundMoney((marginAmt / cost) * 100, 2) : 0;
    } else if (field === "inc") {
      inc = val;
      exc = roundMoney(inc / factor, places);
      marginAmt = roundMoney(exc - cost, places);
      marginPct = cost > 0 ? roundMoney((marginAmt / cost) * 100, 2) : 0;
    } else if (field === "marginAmt") {
      marginAmt = val;
      exc = roundMoney(Math.max(cost + marginAmt, 0), places);
      inc = roundMoney(exc * factor, places);
      marginPct = cost > 0 ? roundMoney((marginAmt / cost) * 100, 2) : 0;
    } else if (field === "marginPct") {
      marginPct = val;
      exc = roundMoney(Math.max(cost * (1 + marginPct / 100), 0), places);
      inc = roundMoney(exc * factor, places);
      marginAmt = roundMoney(exc - cost, places);
    }
    setBulkDrafts((prev) => ({
      ...prev,
      [p.id]: {
        exc: field === "exc" ? text : String(exc),
        inc: field === "inc" ? text : String(inc),
        marginAmt: field === "marginAmt" ? text : String(marginAmt),
        marginPct: field === "marginPct" ? text : String(marginPct),
      },
    }));
  };
  const saveBulk = () => {
    const entries = Object.entries(bulkDrafts)
      .map(([productId, draft]) => ({
        product_id: Number(productId),
        unit_id: bulkUnits[productId] ? Number(bulkUnits[productId]) : null,
        min_qty: String(bulkMinQtys[productId] ?? "1").trim() || "1",
        min_price: String(bulkMinPrices[productId] ?? "").trim(),
        max_price: String(bulkMaxPrices[productId] ?? "").trim(),
        value: String((current?.tax_inclusive ? draft?.inc : draft?.exc) ?? "").trim(),
      }))
      .filter((r) => r.value !== "");
    if (!entries.length) { setError("Enter at least one price to save"); return; }
    const bad = entries.find((r) => !isNumberText(r.value));
    if (bad) { setError(`${productName(bad.product_id)}: ${NUMBER_HELP}`); return; }
    const badQty = entries.find((r) => !isNumberText(r.min_qty) || Number(r.min_qty) <= 0);
    if (badQty) { setError(`${productName(badQty.product_id)}: Minimum quantity must be greater than 0`); return; }
    const badBound = entries.find((r) => (r.min_price && !isNumberText(r.min_price)) || (r.max_price && !isNumberText(r.max_price)));
    if (badBound) { setError(`${productName(badBound.product_id)}: ${NUMBER_HELP}`); return; }
    const badOrder = entries.find((r) => r.min_price && r.max_price && Number(r.min_price) > Number(r.max_price));
    if (badOrder) { setError(`${productName(badOrder.product_id)}: Minimum price cannot exceed maximum price`); return; }
    if (bulkDates.valid_from && bulkDates.valid_to && bulkDates.valid_to < bulkDates.valid_from) {
      setError("The end date is before the start date"); return;
    }
    run(async () => {
      await bulkSavePriceListItems(selected, entries.map((r) => ({
        product_id: r.product_id,
        unit_id: r.unit_id,
        min_qty: r.min_qty,
        price: r.value,
        ...(r.min_price ? { min_price: r.min_price } : {}),
        ...(r.max_price ? { max_price: r.max_price } : {}),
        valid_from: bulkDates.valid_from || null,
        valid_to: bulkDates.valid_to || null,
      })));
      setItems((await getPriceListItems(selected)).data?.data || []);
      setBulkDrafts({});
      setBulkMinPrices({});
      setBulkMaxPrices({});
      setBulkMinQtys({});
      setBulkUnits({});
      setBulkOpen(false);
      await loadPreview({});
    }, `${entries.length} price${entries.length === 1 ? "" : "s"} saved`);
  };
  const importFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selected) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      if (!rows.length) { setError("The file has no rows"); return; }
      const unitByName = new Map();
      units.forEach((label, id) => unitByName.set(String(label).trim().toLowerCase(), id));
      const payload = [];
      for (let i = 0; i < rows.length; i += 1) {
        const raw = Object.fromEntries(Object.entries(rows[i]).map(([k, v]) => [String(k).trim().toLowerCase(), v]));
        const pidRaw = raw.product_id ?? raw.id;
        const codeRaw = String(raw.code ?? raw.product_code ?? "").trim().toLowerCase();
        const nameRaw = String(raw.name ?? raw.product_name ?? raw.item ?? "").trim().toLowerCase();
        const prod = products.find((p) => (pidRaw && Number(p.id) === Number(pidRaw))
          || (codeRaw && String(p.code || "").trim().toLowerCase() === codeRaw)
          || (nameRaw && String(p.name || "").trim().toLowerCase() === nameRaw));
        if (!prod) { setError(`Row ${i + 2}: item not found`); return; }
        const priceVal = String(raw.price ?? raw.rate ?? "").trim();
        if (!isNumberText(priceVal)) { setError(`Row ${i + 2} (${prod.name}): ${NUMBER_HELP}`); return; }
        const unitRaw = String(raw.unit ?? raw.unit_name ?? "").trim().toLowerCase();
        const uid = unitRaw ? (unitByName.get(unitRaw) ?? null) : null;
        if (unitRaw && !uid) { setError(`Row ${i + 2} (${prod.name}): unit '${unitRaw}' not found`); return; }
        const minQtyVal = String(raw.min_qty ?? raw.qty ?? "1").trim() || "1";
        if (!isNumberText(minQtyVal) || Number(minQtyVal) <= 0) {
          setError(`Row ${i + 2} (${prod.name}): minimum quantity must be greater than 0`); return;
        }
        payload.push({
          product_id: prod.id,
          unit_id: uid,
          min_qty: minQtyVal,
          price: priceVal,
          valid_from: String(raw.valid_from ?? "").trim() || null,
          valid_to: String(raw.valid_to ?? "").trim() || null,
        });
      }
      await run(async () => {
        await bulkSavePriceListItems(selected, payload);
        setItems((await getPriceListItems(selected)).data?.data || []);
        await loadPreview({});
      }, `${payload.length} price${payload.length === 1 ? "" : "s"} imported`);
    } catch (err) {
      setError(detail(err, "Could not read the import file"));
    }
  };
  const assignCustomer = () => {
    if (!assign.customer_id) { setError("Choose a customer"); return; }
    run(async () => {
      await assignCustomerPriceList(Number(assign.customer_id), assign.price_list_id ? Number(assign.price_list_id) : null);
      setCustomers(rowsOf(await getAllCustomers()));
    }, assign.price_list_id ? "Customer assigned" : "Customer now uses the default prices");
  };
  const assignSupplierAction = () => {
    if (!assignSupplier.supplier_id) { setError("Choose a supplier"); return; }
    run(async () => {
      await assignSupplierPriceList(Number(assignSupplier.supplier_id),
        assignSupplier.price_list_id ? Number(assignSupplier.price_list_id) : null);
      setSuppliers(rowsOf(await getAllSuppliers()));
    }, assignSupplier.price_list_id ? "Supplier assigned" : "Supplier now uses the default prices");
  };
  const assigned = customers.filter((c) => selected && Number(c.price_list_id) === Number(selected));
  const assignedSuppliers = suppliers.filter((s) => selected && Number(s.price_list_id) === Number(selected));
  const productQuery = productSearch.trim().toLowerCase();
  const filteredProducts = productQuery
    ? products.filter((p) => [p.name, p.code, p.barcode].some((v) => String(v || "").toLowerCase().includes(productQuery)))
    : products;
  const itemQuery = itemFilter.trim().toLowerCase();
  const filteredItems = itemQuery
    ? items.filter((row) => productName(row.product_id).toLowerCase().includes(itemQuery)
        || unitName(row.unit_id).toLowerCase().includes(itemQuery))
    : items;
  const BULK_PAGE_SIZE = 25;
  const bulkCategories = [...new Set(products.map(productCategory).filter((c) => c && c !== "-"))].sort();
  const bulkQuery = bulkSearch.trim().toLowerCase();
  const bulkFilteredProducts = products.filter((p) => (!bulkCategory || productCategory(p) === bulkCategory)
    && (!bulkQuery || [p.name, p.code, p.barcode].some((v) => String(v || "").toLowerCase().includes(bulkQuery))));
  const bulkPages = Math.max(Math.ceil(bulkFilteredProducts.length / BULK_PAGE_SIZE), 1);
  const safeBulkPage = Math.min(bulkPage, bulkPages - 1);
  const bulkProducts = bulkFilteredProducts.slice(safeBulkPage * BULK_PAGE_SIZE, (safeBulkPage + 1) * BULK_PAGE_SIZE);
  const bulkCount = Object.values(bulkDrafts).filter((d) => String((current?.tax_inclusive ? d?.inc : d?.exc) ?? "").trim() !== "").length;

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
          onClick={() => selectList(list)}>{list.name}{list.is_default ? " (default)" : ""}
          {list.is_active === false ? " (inactive)" : ""}</button>)}
        {lists.length > 0 && <button type="button" className={ghost} onClick={() => setNewOpen(!newOpen)}>
          {newOpen ? "Cancel" : "+ New list"}</button>}
      </div>

      {creating && <div className="flex flex-wrap items-center gap-2 rounded bg-gray-50 p-2">
        <input className={`${small} w-44`} placeholder="New list name" value={newList.name}
          onChange={(e) => setNewList({ ...newList, name: e.target.value })} />
        <select className={small} aria-label="List type" value={newList.list_type}
          onChange={(e) => setNewList({ ...newList, list_type: e.target.value })}>
          <option value="sales">Sales</option>
          <option value="purchase">Purchase</option>
        </select>
        {branches.length > 0 && <select className={small} aria-label="New list branch" value={newList.branch_id}
          onChange={(e) => setNewList({ ...newList, branch_id: e.target.value })}>
          <option value="">All branches</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name || b.branch_name}</option>)}
        </select>}
        <input className={`${small} w-32`} aria-label="New list party group" placeholder="Group (optional)"
          value={newList.customer_group} onChange={(e) => setNewList({ ...newList, customer_group: e.target.value })} />
        <input className={`${small} w-24`} aria-label="New list currency" placeholder="Currency"
          value={newList.currency} onChange={(e) => setNewList({ ...newList, currency: e.target.value })} />
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={newList.tax_inclusive}
          onChange={(e) => setNewList({ ...newList, tax_inclusive: e.target.checked })} />Prices include tax</label>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={newList.is_default}
          onChange={(e) => setNewList({ ...newList, is_default: e.target.checked })} />Default list</label>
        <button type="button" className={btn} disabled={busy} onClick={addList}>Add list</button>
      </div>}

      {current && <>
        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
          <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
            {(current.list_type || "sales") === "purchase" ? "Purchase" : "Sales"}
          </span>
          <span>{current.tax_inclusive ? "Prices include tax" : "Prices exclude tax"}</span>
          {!renaming ? <button type="button" className={ghost} disabled={busy}
            onClick={() => { setRenameText(current.name); setRenaming(true); }}>Rename</button>
            : <span className="flex flex-wrap items-center gap-1">
              <input className={`${small} w-44`} aria-label="Rename price list" value={renameText}
                onChange={(e) => setRenameText(e.target.value)} />
              <button type="button" className={btn} disabled={busy} onClick={saveRename}>Save name</button>
              <button type="button" className={plainButton} onClick={() => setRenaming(false)}>Cancel</button>
            </span>}
          <button type="button" className={ghost} disabled={busy}
            onClick={() => updateList({ is_default: !current.is_default })}>
            {current.is_default ? "Remove default" : "Make default"}</button>
          <button type="button" className={ghost} disabled={busy}
            onClick={() => updateList({ is_active: current.is_active === false })}>
            {current.is_active === false ? "Activate" : "Deactivate"}</button>
          {!confirmDeleteList ? <button type="button" className="text-xs text-red-600 hover:underline disabled:opacity-50"
            disabled={busy || assigned.length > 0 || assignedSuppliers.length > 0}
            title={assigned.length > 0 || assignedSuppliers.length > 0 ? "Unassign parties before deleting this list" : undefined}
            onClick={() => setConfirmDeleteList(true)}>Delete list</button>
            : <span className="flex items-center gap-1">
              <button type="button" className="h-7 rounded bg-red-600 px-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                disabled={busy} onClick={removeList}>Confirm delete</button>
              <button type="button" className={plainButton} onClick={() => setConfirmDeleteList(false)}>Cancel</button>
            </span>}
        </div>
        <div role="tablist" aria-label="Price list sections" className="flex gap-1 border-b border-gray-200">
          {[
            ["items", `Item Prices (${items.length})`],
            ["rules", "Rule, Scope & Preview"],
            ["parties", (current.list_type || "sales") === "purchase"
              ? `Suppliers (${assignedSuppliers.length})` : `Customers (${assigned.length})`],
          ].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={subTab === key}
              className={`border-b-2 px-3 py-1.5 text-xs ${subTab === key
                ? "border-[#0146AD] font-semibold text-[#0146AD]" : "border-transparent text-slate-600 hover:text-slate-900"}`}
              onClick={() => setSubTab(key)}>{label}</button>
          ))}
        </div>

        {subTab === "rules" && <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 rounded bg-gray-50 p-2 text-xs">
          <span className="font-medium text-gray-700">Scope</span>
          <select className={small} aria-label="List branch" value={scope.branch_id}
            onChange={(e) => setScope({ ...scope, branch_id: e.target.value })}>
            <option value="">All branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name || b.branch_name}</option>)}
          </select>
          <input className={`${small} w-36`} aria-label="List party group" placeholder="Party group (optional)"
            value={scope.customer_group} onChange={(e) => setScope({ ...scope, customer_group: e.target.value })} />
          <input className={`${small} w-24`} aria-label="List currency" placeholder="Currency"
            value={scope.currency} onChange={(e) => setScope({ ...scope, currency: e.target.value })} />
          <button type="button" className={plainButton} disabled={busy} onClick={saveScope}>Save scope</button>
        </div>
        <div className="space-y-2 rounded bg-gray-50 p-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-gray-700">Rate method</span>
            <select className={small} aria-label="Rate method" value={rule.type}
              onChange={(e) => setRule({ ...rule, type: e.target.value })}>
              <option value="none">Manual item prices only</option>
              <option value="percent">Percentage of item price</option>
              <option value="fixed">Fixed amount on item price</option>
            </select>
            {rule.type !== "none" && <>
              <select className={small} aria-label="Increase or decrease" value={rule.dir}
                onChange={(e) => setRule({ ...rule, dir: e.target.value })}>
                <option value="up">Increase</option>
                <option value="down">Decrease</option>
              </select>
              <input className={`${small} w-24 text-right`} aria-label="Adjustment" inputMode="decimal"
                placeholder={rule.type === "percent" ? "0 %" : "0.00"} value={rule.value}
                onChange={(e) => setRule({ ...rule, value: e.target.value })} />
              <span className="text-xs text-gray-500">{rule.type === "percent" ? "%" : "per unit sold"}</span>
            </>}
            <button type="button" className={btn} disabled={busy} onClick={saveRule}>Save method</button>
          </div>
          <p className="text-xs text-gray-500">{rule.type === "none"
            ? "Only items with a price below use this list; every other item sells at its normal price."
            : "Items with no price below get the item selling price changed by this rule, and follow it when the item price changes. A price below always wins."}</p>
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${small} w-48`} aria-label="Search preview items" placeholder="Search items to preview"
              value={previewSearch} onChange={(e) => setPreviewSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") showDraftPreview(0); }} />
            <button type="button" className={ghost} onClick={() => showDraftPreview(0)}>Preview before saving</button>
          </div>
          {preview && (preview.items.length ? <div className="space-y-1">
            <div className="max-h-72 overflow-auto rounded border border-gray-200 bg-white">
              <table className="w-full min-w-[560px] border-separate border-spacing-0 text-xs" aria-label="Rate preview">
                <thead><tr><th className={thc}>Item</th><th className={`${thc} text-right`}>Item price</th>
                  <th className={`${thc} text-right`}>List price, no tax</th><th className={`${thc} text-right`}>List price, with tax</th>
                  <th className={thc}>From</th></tr></thead>
                <tbody>{preview.items.map((row) => <tr key={row.product_id} className="odd:bg-white even:bg-gray-50">
                  <td className={tdc}>{row.name}</td>
                  <td className={`${tdc} text-right`}>{preview.tax_inclusive ? row.item_price_inc_tax : row.item_price_exc_tax}</td>
                  <td className={`${tdc} text-right`}>{row.list_price_exc_tax}</td>
                  <td className={`${tdc} text-right`}>{row.list_price_inc_tax}</td>
                  <td className={tdc}>{row.source === "manual" ? "Price below" : row.source === "rule" ? "Rate method" : "Item price"}</td>
                </tr>)}</tbody>
              </table>
            </div>
            {(preview.total ?? preview.items.length) > (preview.limit ?? 200) && <div className="flex items-center justify-between text-xs text-gray-600">
              <span>Showing {(preview.offset ?? previewOffset) + 1}–{(preview.offset ?? previewOffset) + preview.items.length} of {preview.total}</span>
              <span className="flex gap-2">
                <button type="button" className={plainButton} disabled={busy || (preview.offset ?? previewOffset) <= 0}
                  onClick={() => pagePreview(Math.max(0, (preview.offset ?? previewOffset) - (preview.limit ?? 200)))}>Previous</button>
                <button type="button" className={plainButton}
                  disabled={busy || (preview.offset ?? previewOffset) + preview.items.length >= (preview.total ?? 0)}
                  onClick={() => pagePreview((preview.offset ?? previewOffset) + (preview.limit ?? 200))}>Next</button>
              </span>
            </div>}
          </div> : <p className="text-xs text-gray-500">No items match.</p>)}
        </div>
        </div>}

        {subTab === "items" && <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-gray-700">Price for one item (overrides the rate method)</p>
          <div className="flex items-center gap-3">
            <label className={`${ghost} cursor-pointer`}>
              + Import CSV/Excel
              <input type="file" accept=".csv,.xlsx,.xls" aria-label="Import price list file" className="hidden"
                onChange={importFile} />
            </label>
            <button type="button" className={ghost} onClick={() => setBulkOpen(!bulkOpen)}>
              {bulkOpen ? "Close bulk entry" : "+ Bulk entry"}</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input className={`${small} w-44`} aria-label="Search item to add" placeholder="Search item by name or code"
            value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
          <select className={`${small} min-w-44`} aria-label="Product" value={entry.product_id}
            onChange={(e) => setEntry({ ...entry, product_id: e.target.value, unit_id: "" })}>
            <option value="">{productQuery ? `Choose item (${filteredProducts.length})` : "Choose item"}</option>
            {filteredProducts.map((p) => <option key={p.id} value={p.id}>{p.name}{p.code ? ` (${p.code})` : ""}</option>)}
          </select>
          <select className={small} aria-label="Unit" value={entry.unit_id} disabled={!entry.product_id}
            onChange={(e) => setEntry({ ...entry, unit_id: e.target.value })}>
            <option value="">{needsUnit ? "Select unit" : noUnit ? "No unit set" : productUnits.base
              ? `Base unit (${unitName(productUnits.base)})` : "Base unit"}</option>
            {productUnits.others.map((id) => <option key={id} value={id}>{unitName(id)}</option>)}
          </select>
          <input className={`${small} w-20 text-right`} aria-label="Min qty" placeholder="Min qty" inputMode="decimal"
            title="Minimum quantity for this tier" value={entry.min_qty}
            onChange={(e) => setEntry({ ...entry, min_qty: e.target.value })} />
          <input className={`${small} w-24 text-right`} aria-label="Price" placeholder="Price" inputMode="decimal"
            value={entry.price} onChange={(e) => setEntry({ ...entry, price: e.target.value })} />
          <input className={small} aria-label="Valid from" type="date" title="From date (optional)" value={entry.valid_from}
            onChange={(e) => setEntry({ ...entry, valid_from: e.target.value })} />
          <input className={small} aria-label="Valid to" type="date" title="To date (optional)" value={entry.valid_to}
            onChange={(e) => setEntry({ ...entry, valid_to: e.target.value })} />
          <button type="button" className={btn} disabled={busy} onClick={saveEntry}>Save price</button>
        </div>
        {bulkOpen && <div className="space-y-2 rounded border border-gray-200 bg-gray-50 p-3" aria-label="Bulk add prices">
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${small} w-52`} aria-label="Search items for bulk entry"
              placeholder="Search items for bulk entry" value={bulkSearch}
              onChange={(e) => { setBulkSearch(e.target.value); setBulkPage(0); }} />
            {bulkCategories.length > 0 && <select className={small} aria-label="Bulk category filter"
              value={bulkCategory} onChange={(e) => { setBulkCategory(e.target.value); setBulkPage(0); }}>
              <option value="">All categories</option>
              {bulkCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>}
            <input className={small} aria-label="Bulk valid from" type="date" title="From date (optional)"
              value={bulkDates.valid_from} onChange={(e) => setBulkDates({ ...bulkDates, valid_from: e.target.value })} />
            <input className={small} aria-label="Bulk valid to" type="date" title="To date (optional)"
              value={bulkDates.valid_to} onChange={(e) => setBulkDates({ ...bulkDates, valid_to: e.target.value })} />
            <button type="button" className={btn} disabled={busy || !bulkCount} onClick={saveBulk}>
              Save bulk prices{bulkCount ? ` (${bulkCount})` : ""}</button>
          </div>
          {!bulkProducts.length ? <p className="text-xs text-gray-500">No items match.</p>
            : <div className="space-y-1">
              <div className="max-h-72 overflow-auto rounded border border-gray-200 bg-white">
                <table className="w-full min-w-[1100px] border-separate border-spacing-0 text-xs" aria-label="Bulk prices">
                  <thead><tr>
                    <th className={thc}>Item Name</th><th className={thc}>Item Code</th><th className={thc}>Category</th>
                    <th className={thc}>Unit</th><th className={`${thc} text-right`}>Min Qty</th>
                    <th className={`${thc} text-right`}>Purchase Rate</th><th className={`${thc} text-right`}>Min Price</th>
                    <th className={`${thc} text-right`}>Max Price</th><th className={`${thc} text-right`}>Tax %</th>
                    <th className={`${thc} text-right`}>Margin %</th><th className={`${thc} text-right`}>Margin Amt</th>
                    <th className={`${thc} text-right`}>Rate Exclusive</th><th className={`${thc} text-right`}>Rate Inclusive</th>
                  </tr></thead>
                  <tbody>{bulkProducts.map((p) => {
                    const cached = bulkUnitCache[p.id];
                    const draft = bulkDrafts[p.id] || {};
                    const tax = productTaxRate(p);
                    return <tr key={p.id} className="odd:bg-white even:bg-gray-50">
                      <td className={tdc}>{p.name}</td>
                      <td className={tdc}>{p.code || "-"}</td>
                      <td className={tdc}>{productCategory(p)}</td>
                      <td className={tdc}>
                        <select className={small} aria-label={`Bulk unit for ${p.name}`}
                          value={bulkUnits[p.id] ?? ""} onFocus={() => loadBulkUnitsFor(p.id)}
                          onChange={(e) => setBulkUnits({ ...bulkUnits, [p.id]: e.target.value })}>
                          <option value="">{cached?.base ? unitName(cached.base) : "Base unit"}</option>
                          {(cached?.others || []).map((uid) => <option key={uid} value={uid}>{unitName(uid)}</option>)}
                        </select>
                      </td>
                      <td className={`${tdc} text-right`}>
                        <input className={`${small} w-16 text-right`} aria-label={`Bulk min qty for ${p.name}`}
                          placeholder="1" inputMode="decimal" value={bulkMinQtys[p.id] ?? ""}
                          onChange={(e) => setBulkMinQtys({ ...bulkMinQtys, [p.id]: e.target.value })} />
                      </td>
                      <td className={`${tdc} text-right tabular-nums`}>{p.purchase_cost != null ? num(p.purchase_cost) : "0"}</td>
                      <td className={`${tdc} text-right`}>
                        <input className={`${small} w-20 text-right`} aria-label={`Bulk min price for ${p.name}`}
                          placeholder="0.00" inputMode="decimal" value={bulkMinPrices[p.id] ?? ""}
                          onChange={(e) => setBulkMinPrices({ ...bulkMinPrices, [p.id]: e.target.value })} />
                      </td>
                      <td className={`${tdc} text-right`}>
                        <input className={`${small} w-20 text-right`} aria-label={`Bulk max price for ${p.name}`}
                          placeholder="0.00" inputMode="decimal" value={bulkMaxPrices[p.id] ?? ""}
                          onChange={(e) => setBulkMaxPrices({ ...bulkMaxPrices, [p.id]: e.target.value })} />
                      </td>
                      <td className={`${tdc} text-right tabular-nums`}>{tax}%</td>
                      <td className={`${tdc} text-right`}>
                        <input className={`${small} w-20 text-right`} aria-label={`Bulk margin percent for ${p.name}`}
                          placeholder="0.00" inputMode="decimal" value={draft.marginPct ?? ""}
                          onChange={(e) => updateBulkDraft(p, "marginPct", e.target.value)} />
                      </td>
                      <td className={`${tdc} text-right`}>
                        <input className={`${small} w-20 text-right`} aria-label={`Bulk margin amount for ${p.name}`}
                          placeholder="0.00" inputMode="decimal" value={draft.marginAmt ?? ""}
                          onChange={(e) => updateBulkDraft(p, "marginAmt", e.target.value)} />
                      </td>
                      <td className={`${tdc} text-right`}>
                        <input className={`${small} w-24 text-right`}
                          aria-label={current.tax_inclusive ? `Bulk price exc for ${p.name}` : `Bulk price for ${p.name}`}
                          placeholder="0.00" inputMode="decimal" value={draft.exc ?? ""}
                          onChange={(e) => updateBulkDraft(p, "exc", e.target.value)} />
                      </td>
                      <td className={`${tdc} text-right`}>
                        <input className={`${small} w-24 text-right`}
                          aria-label={current.tax_inclusive ? `Bulk price for ${p.name}` : `Bulk price inc for ${p.name}`}
                          placeholder="0.00" inputMode="decimal" value={draft.inc ?? ""}
                          onChange={(e) => updateBulkDraft(p, "inc", e.target.value)} />
                      </td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
              {bulkFilteredProducts.length > BULK_PAGE_SIZE && <div className="flex items-center justify-between text-xs text-gray-600">
                <span>Showing {safeBulkPage * BULK_PAGE_SIZE + 1}–{safeBulkPage * BULK_PAGE_SIZE + bulkProducts.length} of {bulkFilteredProducts.length}</span>
                <span className="flex gap-2">
                  <button type="button" className={plainButton} disabled={safeBulkPage <= 0}
                    onClick={() => setBulkPage((p) => Math.max(0, p - 1))}>Previous</button>
                  <button type="button" className={plainButton} disabled={safeBulkPage >= bulkPages - 1}
                    onClick={() => setBulkPage((p) => Math.min(bulkPages - 1, p + 1))}>Next</button>
                </span>
              </div>}
            </div>}
        </div>}
        {noUnit && <p className="text-xs text-amber-700">This item has no base unit. Open the item, set its base unit, then add its price here.</p>}
        {items.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <input className={`${small} w-52`} aria-label="Filter price list items" placeholder="Filter saved prices"
            value={itemFilter} onChange={(e) => setItemFilter(e.target.value)} />
          <span className="text-xs text-gray-500">{filteredItems.length} of {items.length} entries</span>
        </div>}
        {!items.length ? <p className="text-xs text-gray-500">No prices in this list yet.</p> :
          !filteredItems.length ? <p className="text-xs text-gray-500">No saved prices match.</p> :
          <div className="overflow-x-auto rounded border border-gray-200"><table className="w-full min-w-[620px] border-separate border-spacing-0 text-xs" aria-label="Saved price list items">
            <thead><tr><th className={thc}>Item</th><th className={thc}>Unit</th><th className={`${thc} text-right`}>Min Qty</th>
              <th className={`${thc} text-right`}>Price</th><th className={thc}>From</th><th className={thc}>To</th><th className={thc}>Actions</th></tr></thead>
            <tbody>{filteredItems.map((row) => {
              const isEditing = editingItem?.id === row.id;
              const isDeleting = confirmDeleteItemId === row.id;
              const rowUnitIds = [editUnits.base, ...editUnits.others].filter(Boolean);
              if (editingItem?.unit_id && !rowUnitIds.includes(Number(editingItem.unit_id))) {
                rowUnitIds.unshift(Number(editingItem.unit_id));
              }
              return <tr key={row.id} className="odd:bg-white even:bg-gray-50">
                <td className={tdc}>{productName(row.product_id)}</td>
                <td className={tdc}>{isEditing ? <select className={small} aria-label="Edit unit"
                  value={editingItem.unit_id} onChange={(e) => setEditingItem({ ...editingItem, unit_id: e.target.value })}>
                  {rowUnitIds.map((id) => <option key={id} value={id}>{unitName(id)}</option>)}
                </select> : unitName(row.unit_id)}</td>
                <td className={`${tdc} text-right`}>{isEditing ? <input className={`${small} w-20 text-right`}
                  aria-label="Edit min qty" inputMode="decimal" value={editingItem.min_qty}
                  onChange={(e) => setEditingItem({ ...editingItem, min_qty: e.target.value })} /> : num(row.min_qty ?? 1)}</td>
                <td className={`${tdc} text-right`}>{isEditing ? <input className={`${small} w-24 text-right`}
                  aria-label="Edit price" inputMode="decimal" value={editingItem.price}
                  onChange={(e) => setEditingItem({ ...editingItem, price: e.target.value })} /> : num(row.price)}</td>
                <td className={tdc}>{isEditing ? <input className={small} aria-label="Edit valid from" type="date"
                  value={editingItem.valid_from}
                  onChange={(e) => setEditingItem({ ...editingItem, valid_from: e.target.value })} />
                  : (row.valid_from ? String(row.valid_from) : "-")}</td>
                <td className={tdc}>{isEditing ? <input className={small} aria-label="Edit valid to" type="date"
                  value={editingItem.valid_to}
                  onChange={(e) => setEditingItem({ ...editingItem, valid_to: e.target.value })} />
                  : (row.valid_to ? String(row.valid_to) : "-")}</td>
                <td className={tdc}>
                  {isEditing ? <span className="flex items-center gap-2">
                    <button type="button" className={ghost} disabled={busy} onClick={saveEditItem}>Save</button>
                    <button type="button" className="text-xs text-gray-600 hover:underline"
                      onClick={() => setEditingItem(null)}>Cancel</button>
                  </span> : isDeleting ? <span className="flex items-center gap-2">
                    <button type="button" className="text-xs font-semibold text-red-600 hover:underline"
                      disabled={busy} onClick={() => removeItem(row.id)}>Confirm</button>
                    <button type="button" className="text-xs text-gray-600 hover:underline"
                      onClick={() => setConfirmDeleteItemId(null)}>Cancel</button>
                  </span> : <span className="flex items-center gap-2">
                    <button type="button" className={ghost} disabled={busy} onClick={() => startEditItem(row)}>Edit</button>
                    <button type="button" className="text-xs text-red-600 hover:underline disabled:opacity-50"
                      disabled={busy} onClick={() => { setEditingItem(null); setConfirmDeleteItemId(row.id); }}>Delete</button>
                  </span>}
                </td>
              </tr>;
            })}</tbody>
          </table></div>}
        </div>}

        {subTab === "parties" && <div className="space-y-2 rounded bg-gray-50 p-3">
          {(current?.list_type || "sales") === "purchase" ? <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-gray-700">Supplier price list</span>
              <select className={small} aria-label="Supplier" value={assignSupplier.supplier_id}
                onChange={(e) => {
                  const sup = suppliers.find((s) => String(s.id) === e.target.value);
                  setAssignSupplier({ supplier_id: e.target.value, price_list_id: sup?.price_list_id ? String(sup.price_list_id) : "" });
                }}>
                <option value="">Choose supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{customerName(s)}</option>)}
              </select>
              <select className={small} aria-label="Supplier price list" value={assignSupplier.price_list_id}
                onChange={(e) => setAssignSupplier({ ...assignSupplier, price_list_id: e.target.value })}>
                <option value="">Default prices</option>
                {lists.filter((l) => l.is_active !== false && (l.list_type || "sales") === "purchase")
                  .map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <button type="button" className={btn} disabled={busy} onClick={assignSupplierAction}>Assign</button>
            </div>
            {current && <p className="text-xs text-gray-600">Suppliers on {current.name}: {assignedSuppliers.length
              ? assignedSuppliers.map(customerName).join(", ") : "none"}</p>}
          </> : <>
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
                {lists.filter((l) => l.is_active !== false && (l.list_type || "sales") === "sales")
                  .map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <button type="button" className={btn} disabled={busy} onClick={assignCustomer}>Assign</button>
            </div>
            {current && <p className="text-xs text-gray-600">Customers on {current.name}: {assigned.length
              ? assigned.map(customerName).join(", ") : "none"}</p>}
          </>}
        </div>}
      </>}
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
  ["returns", "Returned goods", "RETURN_RECEIPTS"], ["settings", "Settings"],
];

/** returnsOnly: Sales > Returned Goods, the Returned goods tab alone and labelled as a Sales page. */
export default function UomGovernancePage({ returnsOnly = false }) {
  const role = useAuthStore((state) => state.role);
  const permissions = useAuthStore((state) => state.permissions);
  const mayPrice = canWrite(role, permissions, "ITEM");       // same rule as editing one item
  const returnId = new URLSearchParams(window.location.search).get("return") || "";
  const [tab, setTab] = useState(returnId || returnsOnly ? "returns" : mayPrice ? "items" : "lists");
  const [pricesOpened, setPricesOpened] = useState(false);
  const features = useFeatures();
  const pendingPrices = usePriceApprovalStore((state) => state.pending);
  // A feature the server has not released has no tab at all.
  // A tab is offered only to someone who can use it (the server refuses the rest): a cashier with Sales Return
  // sees Returned goods only, not the price lists' Delete buttons or the company switches.
  const can = (permission) => canWrite(role, permissions, permission);
  const allowed = { items: mayPrice, lists: can("PRICE_LIST") || can("INVENTORY"),
    approvals: can("PRICE_OVERRIDE_APPROVE"), returns: can("SALES_RETURN") || can("INVENTORY"), settings: role === "admin" };
  const tabs = TABS.filter(([key, , feature]) => allowed[key] && (!feature || features.released(feature))
    && (!returnsOnly || key === "returns"));
  const active = tabs.some(([key]) => key === tab) ? tab : tabs.some(([key]) => key === "lists") ? "lists" : tabs[0]?.[0];
  // Once opened, the price sheet stays mounted so typed prices survive a look at another tab.
  if (active === "items" && !pricesOpened) setPricesOpened(true);
  return <Layout><div className="min-w-0 space-y-3 p-2 sm:p-4">
    {returnsOnly ? <Breadcrumb type="billing" label="Returned Goods" /> : <Breadcrumb type="purchase" label="Units, Pricing & Returns" />}
    <ModuleTabs type={returnsOnly ? "billing" : "inventory"} />
    {features.error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{features.error}</p>}
    {!features.loaded ? <p className={help}>Loading…</p> : <>
      <div role="tablist" aria-label="Sections" className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={active === key}
          className={`whitespace-nowrap border-b-2 px-2 py-2 text-sm sm:px-4 ${active === key
            ? "border-[#0146AD] font-semibold text-[#0146AD]" : "border-transparent text-slate-600"}`}
          onClick={() => setTab(key)}>{label}{key === "approvals" && (
            <CountBadge count={pendingPrices} className="ms-1 inline-flex align-middle" />)}</button>)}
      </div>
      {pricesOpened && mayPrice && <div hidden={active !== "items"}><ItemPricesTab /></div>}
      {active === "lists" && <>
        <OffNotice features={features} feature="PRICE_LISTS" />
        <PriceLists />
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
      {tabs.length === 0 && <p className={help}>Returned goods is not turned on for this company.</p>}
    </>}
  </div></Layout>;
}
