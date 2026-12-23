// Quick price update: type new prices for many items, check them, save once. The server derives the other tax
// figure, refuses stale or invalid lines and saves all or nothing; the figures worked out here are a preview.
import { useCallback, useEffect, useMemo, useState } from "react";
import Select from "../common/Select";
import SmartSearch from "../common/SmartSearch";
import { getItemPrices, saveItemPrices } from "../../services/inventory/itemPriceService";
import { getAllTaxes } from "../../services/creations/taxService";
import { apiErrorMessage } from "../../utils/apiError";
import { currencyDecimals, roundMoney } from "../../utils/money";
import { calcMarginTaxAmounts } from "../../utils/taxCalculation";
import { useAuthStore } from "../../store/authStore";
import { PRICE_LOCKED_TITLE, canChangePrices } from "../../utils/pricePermission";

const PAGE_SIZES = [10, 25, 50, 100];
// Quick filters. "missing" is a figure nobody has entered yet.
const SHOW = {
  all: ["All items", () => true],
  changed: ["Changed only", (row, edits) => Boolean(edits[row.product_id])],
  no_price: ["No selling price", (row) => !(row.selling_price_exc_tax > 0)],
  below_cost: ["Selling below cost", (row) => row.selling_price_exc_tax > 0 && row.selling_price_exc_tax < row.purchase_cost],
  no_mrp: ["No MRP", (row) => !(row.mrp > 0)],
};
const MAX_SAVE = 1000;
const input = "h-8 rounded border border-gray-300 bg-white px-2 text-xs focus:border-[#0146AD] focus:outline-none";
const button = "h-8 rounded bg-[#0146AD] px-4 text-xs font-semibold text-white hover:bg-[#003f98] disabled:opacity-50";
const plainButton = "h-8 rounded border border-gray-300 bg-white px-3 text-xs hover:bg-gray-100 disabled:opacity-50";
const th = "sticky top-0 border-r border-white/20 bg-[#0146AD] px-3 py-2 text-xs font-medium uppercase text-white last:border-r-0";
const td = "border-b border-r border-gray-200 px-3 py-1 align-middle last:border-r-0";
const pageButton = "h-7 min-w-7 rounded px-2 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent";

const priceField = (basis) => (basis === "inclusive" ? "selling_price_inc_tax" : "selling_price_exc_tax");
const savedValue = (row, field, basis) => {
  if (field === "price" || field === "price_exc") return row.selling_price_exc_tax;
  if (field === "price_inc") return row.selling_price_inc_tax;
  if (field === "margin_pct") return row.margin_percent ?? 0;
  if (field === "margin_amt") return row.margin_amount ?? 0;
  return row[field];
};
const isAmount = (text, places) => new RegExp(places ? `^\\d+(\\.\\d{1,${places}})?$` : "^\\d+$").test(text);
const isSignedAmount = (text, places) => new RegExp(places ? `^-?\\d+(\\.\\d{1,${places}})?$` : "^-?\\d+$").test(text);

// A typed cell is a change only when it differs from what is saved. An empty MRP/min/max clears it, so clearing an unset
// one is no change.
export function isChanged(row, field, text, basis) {
  const saved = savedValue(row, field, basis);
  if (text.trim() === "") {
    if (field === "price" || field === "price_exc" || field === "price_inc"
        || field === "margin_pct" || field === "margin_amt") return false;
    return saved != null;
  }
  return saved == null || Number(text) !== Number(saved);
}

// (without tax, with tax) for a typed selling price, the way the item form works it out.
export function bothPrices(row, basis, price, places = currencyDecimals()) {
  const rate = Number(row.tax_rate) || 0;
  if (row.tax_on_margin) {
    const m = calcMarginTaxAmounts(price, Number(row.purchase_cost) || 0, rate, basis);
    return basis === "inclusive"
      ? { exc: roundMoney(m.net, places), inc: price } : { exc: price, inc: roundMoney(m.total, places) };
  }
  return basis === "inclusive"
    ? { exc: roundMoney(price / (1 + rate / 100), places), inc: price }
    : { exc: price, inc: roundMoney(price * (1 + rate / 100), places) };
}

// New price for "raise / lower by % or amount", worked from the saved price so repeating it never compounds.
export function changedPrice(saved, direction, kind, amount, places = currencyDecimals()) {
  const delta = kind === "percent" ? (saved * amount) / 100 : amount;
  return roundMoney(Math.max(direction === "lower" ? saved - delta : saved + delta, 0), places);
}

const FILTER_COLUMNS = [
  { key: "name", label: "ITEM NAME" },
  { key: "code", label: "ITEM CODE" },
  { key: "barcode", label: "BARCODE" },
  { key: "category_name", label: "CATEGORY" },
  { key: "item_type", label: "ITEM TYPE" },
  { key: "purchase_cost", label: "PURCHASE RATE" },
  { key: "selling_price_exc_tax", label: "SELLING EXC" },
  { key: "selling_price_inc_tax", label: "SELLING INC" },
];

export default function ItemPricesTab() {
  const canPrice = canChangePrices(useAuthStore((s) => s.role), useAuthStore((s) => s.permissions));
  const [rows, setRows] = useState(null);
  const [taxes, setTaxes] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [basis] = useState("exclusive");
  const [smartFilter, setSmartFilter] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [show, setShow] = useState("all");
  const [sort, setSort] = useState({ key: "name", down: false });
  const [edits, setEdits] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const places = currencyDecimals();

  const load = useCallback(() => getItemPrices().then((r) => setRows(r.data?.data || []))
    .catch((e) => { setRows((current) => current || []); setError(apiErrorMessage(e, "Could not load item prices")); }), []);
  useEffect(() => {
    load();
    getAllTaxes().then((r) => {
      const list = r?.data?.data ?? r?.data ?? [];
      setTaxes(Array.isArray(list) ? list : []);
    }).catch(() => setTaxes([]));
  }, [load]);

  const filtered = useMemo(() => {
    const q = smartFilter?.value || "";
    const list = (rows || []).filter((r) => {
      if (!SHOW[show][1](r, edits)) return false;
      if (!q) return true;
      if (smartFilter?.type) {
        return String(r[smartFilter.type] ?? "").toLowerCase().includes(q);
      }
      return [r.name, r.code, r.barcode, r.category_name, r.item_type].some((v) => String(v || "").toLowerCase().includes(q));
    });
    // Sorted on saved figures, so a row does not jump away while its price is being typed.
    const value = (r) => (sort.key === "name" ? String(r.name).trim().toLowerCase()
      : Number(sort.key === "price" ? r[priceField(basis)] : r.purchase_cost) || 0);
    return list.sort((a, b) => (value(a) > value(b) ? 1 : value(a) < value(b) ? -1 : 0) * (sort.down ? -1 : 1));
  }, [rows, smartFilter, show, edits, sort, basis]);
  const pages = Math.max(Math.ceil(filtered.length / pageSize), 1);
  const shownPage = Math.min(page, pages - 1);
  const shown = filtered.slice(shownPage * pageSize, (shownPage + 1) * pageSize);
  // First, last and the pages around the current one; null marks a gap.
  const pageNumbers = [...new Set([0, shownPage - 1, shownPage, shownPage + 1, pages - 1])]
    .filter((n) => n >= 0 && n < pages).sort((a, b) => a - b)
    .flatMap((n, i, list) => (i && n - list[i - 1] > 1 ? [null, n] : [n]));

  const effectiveTaxRate = useCallback((row, edit) => {
    if (edit?.default_sales_tax_id !== undefined) {
      const found = taxes.find((t) => Number(t.id) === Number(edit.default_sales_tax_id));
      if (found) return Number(found.sales_rate) || 0;
    }
    return Number(row.tax_rate) || 0;
  }, [taxes]);

  // Every changed cell across all pages and filters, plus any cell that is not a usable number.
  const { changes, invalid, crossed } = useMemo(() => {
    const list = [];
    const bad = [];
    const over = [];
    for (const row of rows || []) {
      const edit = edits[row.product_id];
      if (!edit) continue;
      const fields = {};
      if (edit.price !== undefined) {
        const val = String(edit.price).trim();
        if (val !== "" && !isAmount(val, places)) bad.push(row.name);
        else if (isChanged(row, "price", val, "exclusive")) fields.price = val === "" ? null : val;
      }
      for (const field of ["min_selling_rate", "max_selling_rate"]) {
        if (edit[field] === undefined) continue;
        const val = String(edit[field]).trim();
        if (val !== "" && !isAmount(val, places)) bad.push(row.name);
        else if (isChanged(row, field, val, "exclusive")) fields[field] = val === "" ? null : val;
      }
      if (edit.default_sales_tax_id !== undefined
          && Number(edit.default_sales_tax_id || 0) !== Number(row.default_sales_tax_id || 0)) {
        fields.default_sales_tax_id = edit.default_sales_tax_id ? Number(edit.default_sales_tax_id) : null;
      }
      for (const [f, lim] of [["margin_pct", 2], ["margin_amt", places], ["price_inc", places]]) {
        if (edit[f] === undefined) continue;
        const val = String(edit[f]).trim();
        const check = f === "price_inc" ? isAmount : isSignedAmount;
        if (val !== "" && !check(val, lim)) bad.push(row.name);
      }
      const effMin = fields.min_selling_rate !== undefined
        ? (fields.min_selling_rate === null ? null : Number(fields.min_selling_rate)) : row.min_selling_rate;
      const effMax = fields.max_selling_rate !== undefined
        ? (fields.max_selling_rate === null ? null : Number(fields.max_selling_rate)) : row.max_selling_rate;
      // A maximum of 0 (the column default) means no maximum.
      if (effMin != null && Number(effMax) > 0 && Number(effMin) > Number(effMax)) over.push(row.name);
      if (Object.keys(fields).length) list.push({ row, fields });
    }
    return { changes: list, invalid: bad, crossed: over };
  }, [rows, edits, places]);

  useEffect(() => {
    if (!changes.length) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes.length]);

  const type = (id, field, text) => {
    setNotice(""); setConfirming(false);
    setEdits((current) => ({ ...current, [id]: { ...current[id], [field]: text } }));
  };

  const changeTax = (row, taxIdText) => {
    setNotice(""); setConfirming(false);
    const taxId = taxIdText ? Number(taxIdText) : null;
    const found = taxes.find((t) => Number(t.id) === taxId);
    const nextRate = found ? Number(found.sales_rate) || 0 : Number(row.tax_rate) || 0;
    const curEdit = edits[row.product_id] || {};
    const excText = curEdit.price ?? (row.selling_price_exc_tax != null ? String(row.selling_price_exc_tax) : "");
    const excVal = Number(excText);
    const patch = { ...curEdit, default_sales_tax_id: taxId };
    if (excText !== "" && Number.isFinite(excVal)) {
      patch.price_inc = String(bothPrices({ ...row, tax_rate: nextRate }, "exclusive", excVal, places).inc);
    }
    setEdits((current) => ({ ...current, [row.product_id]: patch }));
  };

  const typePricing = (row, field, text) => {
    setNotice(""); setConfirming(false);
    const trimmed = String(text ?? "").trim();
    if (trimmed === "") {
      setEdits((current) => {
        const cur = { ...(current[row.product_id] || {}) };
        delete cur.price;
        delete cur.price_inc;
        delete cur.margin_pct;
        delete cur.margin_amt;
        if (!Object.keys(cur).length) {
          const next = { ...current };
          delete next[row.product_id];
          return next;
        }
        return { ...current, [row.product_id]: cur };
      });
      return;
    }
    const cost = Number(row.purchase_cost) || 0;
    const val = Number(trimmed);
    const validator = field === "price" || field === "price_inc" ? isAmount : isSignedAmount;
    const maxDecimals = field === "margin_pct" ? 2 : places;
    if (!Number.isFinite(val) || !validator(trimmed, maxDecimals)) {
      setEdits((current) => ({ ...current, [row.product_id]: { ...current[row.product_id], [field]: text } }));
      return;
    }
    const effRow = { ...row, tax_rate: effectiveTaxRate(row, edits[row.product_id]) };
    let exc = 0;
    let inc = 0;
    let marginAmt = 0;
    let marginPct = 0;
    if (field === "price") {
      exc = val;
      inc = bothPrices(effRow, "exclusive", exc, places).inc;
      marginAmt = roundMoney(exc - cost, places);
      marginPct = cost > 0 ? roundMoney((marginAmt / cost) * 100, 2) : 0;
    } else if (field === "price_inc") {
      inc = val;
      exc = bothPrices(effRow, "inclusive", inc, places).exc;
      marginAmt = roundMoney(exc - cost, places);
      marginPct = cost > 0 ? roundMoney((marginAmt / cost) * 100, 2) : 0;
    } else if (field === "margin_amt") {
      marginAmt = val;
      exc = roundMoney(Math.max(cost + marginAmt, 0), places);
      inc = bothPrices(effRow, "exclusive", exc, places).inc;
      marginPct = cost > 0 ? roundMoney((marginAmt / cost) * 100, 2) : 0;
    } else if (field === "margin_pct") {
      marginPct = val;
      exc = roundMoney(Math.max(cost * (1 + marginPct / 100), 0), places);
      inc = bothPrices(effRow, "exclusive", exc, places).inc;
      marginAmt = roundMoney(exc - cost, places);
    }
    setEdits((current) => ({
      ...current,
      [row.product_id]: {
        ...current[row.product_id],
        price: field === "price" ? text : String(exc),
        price_inc: field === "price_inc" ? text : String(inc),
        margin_amt: field === "margin_amt" ? text : String(marginAmt),
        margin_pct: field === "margin_pct" ? text : String(marginPct),
      },
    }));
  };

  const clear = () => { setEdits({}); setConfirming(false); setNotice(""); setError(""); };

  const save = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const res = await saveItemPrices({ basis: "exclusive", items: changes.map(({ row, fields }) => ({
        product_id: row.product_id,
        expected: {
          selling_price_exc_tax: row.selling_price_exc_tax,
          selling_price_inc_tax: row.selling_price_inc_tax,
          mrp: row.mrp,
          min_selling_rate: row.min_selling_rate,
          max_selling_rate: row.max_selling_rate,
          default_sales_tax_id: row.default_sales_tax_id,
        },
        ...fields })) });
      await load();
      setEdits({});
      setNotice(res.data?.message || "Prices saved");
    } catch (e) {
      setError(apiErrorMessage(e, "Could not save the prices"));
      if (e?.response?.status === 409) await load();   // show the current figures; typed values stay
    } finally {
      setSaving(false); setConfirming(false);
    }
  };

  // Enter or arrow keys move down / up the same column, so a column of prices can be typed without the mouse.
  const move = (event, field) => {
    const step = event.key === "Enter" || event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const cells = [...event.target.closest("tbody").querySelectorAll(`input[data-field="${field}"]`)];
    cells[cells.indexOf(event.target) + step]?.focus();
  };

  const cell = (row, field, label, onValueChange, signed = false, maxDecimals = places) => {
    const saved = savedValue(row, field, "exclusive");
    const edited = edits[row.product_id]?.[field];
    const text = edited ?? (saved == null ? "" : String(saved));
    const changed = edited !== undefined && isChanged(row, field, text, "exclusive");
    const validator = signed ? isSignedAmount : isAmount;
    const bad = edited !== undefined && text.trim() !== "" && !validator(text.trim(), maxDecimals);
    return <td className={td}>
      <input aria-label={`${label} for ${row.name}`} inputMode="decimal" value={text} data-field={field}
        onChange={(e) => (onValueChange ? onValueChange(row, field, e.target.value) : type(row.product_id, field, e.target.value))}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => move(e, field)}
      className={`h-8 w-full min-w-24 rounded border px-2 text-right text-xs focus:border-[#0146AD] focus:outline-none ${
        bad ? "border-red-500 bg-red-50" : changed ? "border-amber-500 bg-amber-50 font-semibold" : "border-gray-200 bg-white"}`} />
      {changed && field !== "price_inc" && field !== "margin_pct" && field !== "margin_amt"
        && <span className="block text-right text-[10px] text-gray-500">was {saved ?? "empty"}</span>}
    </td>;
  };

  const heading = (label, key, align = "text-left") => <th className={`${th} whitespace-nowrap ${align}`}
    aria-sort={sort.key === key ? (sort.down ? "descending" : "ascending") : undefined}>
    {key ? <button type="button" className="font-medium uppercase"
      onClick={() => { setSort({ key, down: sort.key === key && !sort.down }); setPage(0); }}>
      {label}{sort.key === key ? (sort.down ? " ↓" : " ↑") : ""}</button> : label}
  </th>;

  if (rows === null) return <p className="text-sm text-slate-600">Loading…</p>;
  return <section className="overflow-hidden rounded-lg border border-gray-200 bg-white" aria-label="Item prices">
    {error && <p role="alert" className="border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    {notice && <p className="border-b border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">{notice}</p>}

    <div className="flex flex-wrap items-end gap-2 border-b border-gray-200 p-2">
      <SmartSearch
        columns={FILTER_COLUMNS}
        live
        onFilter={(f) => {
          const val = f?.value?.trim().toLowerCase() || "";
          setSmartFilter(val ? { type: f?.type || "", value: val } : null);
          setPage(0);
        }}
      />
      <Select className={`${input} h-7 min-w-36`} aria-label="Show" value={show} onChange={(e) => { setShow(e.target.value); setPage(0); }}>
        {Object.entries(SHOW).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
      </Select>
      <div className="ml-auto flex items-center gap-2">
        <button type="button" className={plainButton} disabled={saving || !Object.keys(edits).length} onClick={clear}>Discard</button>
        {confirming
          ? <button type="button" className={button} disabled={saving} onClick={save}>
            {saving ? "Saving…" : `Yes, update ${changes.length}`}</button>
          : <button type="button" className={button} onClick={() => setConfirming(true)}
            title={canPrice ? undefined : PRICE_LOCKED_TITLE}
            disabled={!canPrice || !changes.length || invalid.length > 0 || crossed.length > 0 || changes.length > MAX_SAVE}>Update</button>}
      </div>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full min-w-[1100px] border-separate border-spacing-0 text-xs">
        <thead className="relative z-10"><tr>
          {heading("Item Name", "name")}
          {heading("Item Code", null)}
          {heading("Category", null)}
          {heading("Purchase Rate", "cost", "text-right")}
          {heading("Min Rate", null, "text-right")}
          {heading("Max Rate", null, "text-right")}
          {heading("Tax %", null, "text-right")}
          {heading("Margin %", null, "text-right")}
          {heading("Margin Amt", null, "text-right")}
          {heading("Selling Exc", "price", "text-right")}
          {heading("Selling Inc", null, "text-right")}
        </tr></thead>
        <tbody>
          {!shown.length && <tr><td colSpan={11} className="px-3 py-10 text-center text-gray-500">
            {rows.length ? "No items match these filters." : "No items yet. Add items first."}</td></tr>}
          {shown.map((row) => {
            const edit = edits[row.product_id] || {};
            const number = (field) => {
              if (edit[field] === undefined) return savedValue(row, field, "exclusive");
              const text = String(edit[field]).trim();
              return text !== "" && isAmount(text, places) ? Number(text) : null;
            };
            const excPrice = number("price");
            const warnings = [
              Object.keys(edit).length && excPrice > 0 && excPrice < row.purchase_cost && "Below cost",
            ].filter(Boolean);
            const flags = [row.has_batch_price && "Batch price", row.has_unit_price && "Unit price",
              row.in_price_list && "Price list"].filter(Boolean);
            const taxVal = edit.default_sales_tax_id !== undefined
              ? (edit.default_sales_tax_id ? String(edit.default_sales_tax_id) : "")
              : (row.default_sales_tax_id ? String(row.default_sales_tax_id) : "");
            return <tr key={row.product_id} className="odd:bg-white even:bg-gray-50 hover:bg-blue-50">
              <td className={`${td} min-w-44 py-2`}>
                <span className="block truncate font-medium text-gray-900" title={row.name}>{row.name}</span>
                {(flags.length > 0 || warnings.length > 0) && <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px]">
                  {flags.map((f) => <span key={f} className="rounded bg-blue-100 px-1 text-blue-800"
                    title="Bills that use this do not take the price typed here">{f}</span>)}
                  {warnings.map((w) => <span key={w} className="rounded bg-amber-100 px-1 text-amber-800">{w}</span>)}
                </span>}
              </td>
              <td className={`${td} whitespace-nowrap py-2 text-gray-600`}>{row.code || "-"}</td>
              <td className={`${td} whitespace-nowrap py-2 text-gray-600`}>{row.category_name || "-"}</td>
              <td className={`${td} py-2 text-right tabular-nums`}>{roundMoney(row.purchase_cost, places)}</td>
              {cell(row, "min_selling_rate", "Minimum selling rate")}
              {cell(row, "max_selling_rate", "Maximum selling rate")}
              <td className={td}>
                <Select className={`${input} h-8 min-w-20 text-right`} aria-label={`Tax for ${row.name}`}
                  value={taxVal} onChange={(e) => changeTax(row, e.target.value)}>
                  {!taxVal && <option value="">{row.tax_rate}%</option>}
                  {taxes.map((t) => <option key={t.id} value={String(t.id)}>{Number(t.sales_rate || 0)}%</option>)}
                </Select>
              </td>
              {cell(row, "margin_pct", "Margin percent", typePricing, true, 2)}
              {cell(row, "margin_amt", "Margin amount", typePricing, true, places)}
              {cell(row, "price", "Selling rate exclusive", typePricing, false, places)}
              {cell(row, "price_inc", "Selling rate inclusive", typePricing, false, places)}
            </tr>;
          })}
        </tbody>
      </table>
    </div>

    <div className="flex flex-wrap items-center gap-2 border-t border-gray-300 px-3 py-2 pr-20 text-xs text-gray-600">
      <span className={changes.length ? "font-semibold text-gray-900" : ""}>
        {changes.length ? `${changes.length} item(s) changed, not saved` : "No changes yet"}</span>
      {invalid.length > 0 && <span className="text-red-700">Fix the red boxes: digits only, at most {places} decimals
        ({invalid[0]})</span>}
      {crossed.length > 0 && <span className="text-red-700">Min Rate is higher than Max Rate ({crossed[0]})</span>}
      {changes.length > MAX_SAVE && <span className="text-red-700">Save at most {MAX_SAVE} items at a time</span>}

      <span className="ml-auto flex flex-wrap items-center gap-1">
        <span className="mr-2">{filtered.length ? `${shownPage * pageSize + 1}-${shownPage * pageSize + shown.length}` : 0}
          {" "}of {filtered.length}</span>
        <span>Items</span>
        <Select className={`${input} h-7 min-w-16`} aria-label="Items per page" value={String(pageSize)}
          onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}>
          {PAGE_SIZES.map((n) => <option key={n} value={String(n)}>{n}</option>)}
        </Select>
        <button type="button" className={pageButton} aria-label="Previous page" disabled={!shownPage}
          onClick={() => setPage(shownPage - 1)}>{"<"}</button>
        {pageNumbers.map((n, i) => (n === null ? <span key={`gap-${i}`}>…</span>
          : <button key={n} type="button" aria-current={n === shownPage ? "page" : undefined}
            className={`${pageButton} ${n === shownPage ? "bg-gray-200 font-semibold" : ""}`}
            onClick={() => setPage(n)}>{n + 1}</button>))}
        <button type="button" className={pageButton} aria-label="Next page" disabled={shownPage >= pages - 1}
          onClick={() => setPage(shownPage + 1)}>{">"}</button>
      </span>
    </div>
  </section>;
}
