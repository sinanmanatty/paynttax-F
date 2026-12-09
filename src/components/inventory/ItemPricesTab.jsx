// Quick price update: type new prices for many items, check them, save once. The server derives the other tax
// figure, refuses stale or invalid lines and saves all or nothing; the figures worked out here are a preview.
import { useCallback, useEffect, useMemo, useState } from "react";
import { getItemPrices, saveItemPrices } from "../../services/inventory/itemPriceService";
import { apiErrorMessage } from "../../utils/apiError";
import { currencyDecimals, roundMoney } from "../../utils/money";
import { calcMarginTaxAmounts } from "../../utils/taxCalculation";

const PAGE_SIZES = [10, 25, 50, 100];
// Quick filters. "missing" is a figure nobody has entered yet.
const SHOW = {
  all: ["All items", () => true],
  changed: ["Changed only", (row, edits) => Boolean(edits[row.product_id])],
  no_price: ["No selling price", (row) => !(row.selling_price_exc_tax > 0)],
  below_cost: ["Selling below cost", (row) => row.selling_price_exc_tax > 0 && row.selling_price_exc_tax < row.purchase_cost],
  no_mrp: ["No MRP", (row) => !(row.mrp > 0)],
  no_lowest: ["No lowest price", (row) => !(row.min_selling_rate > 0)],
};
const MAX_SAVE = 1000;
const input = "h-8 rounded border border-gray-300 bg-white px-2 text-xs focus:border-[#0146AD] focus:outline-none";
const button = "h-8 rounded bg-[#0146AD] px-4 text-xs font-semibold text-white hover:bg-[#003f98] disabled:opacity-50";
const plainButton = "h-8 rounded border border-gray-300 bg-white px-3 text-xs hover:bg-gray-100 disabled:opacity-50";
const th = "sticky top-0 border-r border-white/20 bg-[#0146AD] px-3 py-2 text-xs font-medium uppercase text-white last:border-r-0";
const td = "border-b border-r border-gray-200 px-3 py-1 align-middle last:border-r-0";
const pageButton = "h-7 min-w-7 rounded px-2 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent";

const priceField = (basis) => (basis === "inclusive" ? "selling_price_inc_tax" : "selling_price_exc_tax");
const savedValue = (row, field, basis) => (field === "price" ? row[priceField(basis)] : row[field]);
const isAmount = (text, places) => new RegExp(places ? `^\\d+(\\.\\d{1,${places}})?$` : "^\\d+$").test(text);

// A typed cell is a change only when it differs from what is saved. An empty MRP or lowest price clears it
// (the server stores no lowest price as 0), so clearing an unset one is no change.
export function isChanged(row, field, text, basis) {
  const saved = savedValue(row, field, basis);
  if (text.trim() === "") {
    if (field === "price") return false;
    return saved != null && (field === "mrp" || Number(saved) > 0);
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

export default function ItemPricesTab() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [basis, setBasis] = useState("exclusive");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [show, setShow] = useState("all");
  const [sort, setSort] = useState({ key: "name", down: false });
  const [bulkOpen, setBulkOpen] = useState(false);
  const [edits, setEdits] = useState({});
  const [bulk, setBulk] = useState({ direction: "raise", kind: "percent", amount: "" });
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const places = currencyDecimals();

  const load = useCallback(() => getItemPrices().then((r) => setRows(r.data?.data || []))
    .catch((e) => { setRows((current) => current || []); setError(apiErrorMessage(e, "Could not load item prices")); }), []);
  useEffect(() => { load(); }, [load]);

  const categories = useMemo(() => [...new Set((rows || []).map((r) => r.category_name).filter(Boolean))].sort(), [rows]);
  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    const list = (rows || []).filter((r) => (!category || r.category_name === category) && SHOW[show][1](r, edits)
      && (!text || [r.name, r.code, r.barcode].some((v) => String(v || "").toLowerCase().includes(text))));
    // Sorted on saved figures, so a row does not jump away while its price is being typed.
    const value = (r) => (sort.key === "name" ? String(r.name).trim().toLowerCase()
      : Number(sort.key === "price" ? r[priceField(basis)] : r.purchase_cost) || 0);
    return list.sort((a, b) => (value(a) > value(b) ? 1 : value(a) < value(b) ? -1 : 0) * (sort.down ? -1 : 1));
  }, [rows, search, category, show, edits, sort, basis]);
  const pages = Math.max(Math.ceil(filtered.length / pageSize), 1);
  const shownPage = Math.min(page, pages - 1);
  const shown = filtered.slice(shownPage * pageSize, (shownPage + 1) * pageSize);
  const filtering = Boolean(search || category || show !== "all");
  const clearFilters = () => { setSearch(""); setCategory(""); setShow("all"); setPage(0); };
  // First, last and the pages around the current one; null marks a gap.
  const pageNumbers = [...new Set([0, shownPage - 1, shownPage, shownPage + 1, pages - 1])]
    .filter((n) => n >= 0 && n < pages).sort((a, b) => a - b)
    .flatMap((n, i, list) => (i && n - list[i - 1] > 1 ? [null, n] : [n]));

  // Every changed cell across all pages and filters, plus any cell that is not a usable number.
  const { changes, invalid } = useMemo(() => {
    const list = [];
    const bad = [];
    for (const row of rows || []) {
      const edit = edits[row.product_id];
      if (!edit) continue;
      const fields = {};
      for (const [field, text] of Object.entries(edit)) {
        const value = text.trim();
        if (value !== "" && !isAmount(value, places)) bad.push(row.name);
        else if (isChanged(row, field, text, basis)) fields[field] = value === "" ? null : value;
      }
      if (Object.keys(fields).length) list.push({ row, fields });
    }
    return { changes: list, invalid: bad };
  }, [rows, edits, basis, places]);
  const priceTyped = Object.values(edits).some((e) => (e.price ?? "").trim() !== "");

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

  const applyBulk = () => {
    setError(""); setNotice(""); setConfirming(false);
    const amount = bulk.amount.trim();
    if (!/^\d+(\.\d+)?$/.test(amount) || Number(amount) <= 0) {
      setError("Enter how much to raise or lower, as a number above zero"); return;
    }
    const priced = filtered.filter((r) => Number(savedValue(r, "price", basis)) > 0);
    setEdits((current) => {
      const next = { ...current };
      for (const row of priced) {
        const price = changedPrice(Number(savedValue(row, "price", basis)), bulk.direction, bulk.kind,
          Number(amount), places);
        next[row.product_id] = { ...next[row.product_id], price: String(price) };
      }
      return next;
    });
    const skipped = filtered.length - priced.length;
    setNotice(`New prices filled for ${priced.length} item(s). Check them, then press Save.`
      + (skipped ? ` ${skipped} without a price were left alone.` : ""));
  };

  const clear = () => { setEdits({}); setConfirming(false); setNotice(""); setError(""); };

  const save = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const res = await saveItemPrices({ basis, items: changes.map(({ row, fields }) => ({
        product_id: row.product_id,
        expected: { selling_price_exc_tax: row.selling_price_exc_tax, selling_price_inc_tax: row.selling_price_inc_tax,
          mrp: row.mrp, min_selling_rate: row.min_selling_rate },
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

  const cell = (row, field, label) => {
    const saved = savedValue(row, field, basis);
    const edited = edits[row.product_id]?.[field];
    const text = edited ?? (saved == null ? "" : String(saved));
    const changed = edited !== undefined && isChanged(row, field, text, basis);
    const bad = edited !== undefined && text.trim() !== "" && !isAmount(text.trim(), places);
    return <td className={td}>
      <input aria-label={`${label} for ${row.name}`} inputMode="decimal" value={text} data-field={field}
        onChange={(e) => type(row.product_id, field, e.target.value)} onFocus={(e) => e.target.select()}
        onKeyDown={(e) => move(e, field)}
        className={`h-7 w-full rounded border px-2 text-right text-xs focus:border-[#0146AD] focus:outline-none ${
          bad ? "border-red-500 bg-red-50" : changed ? "border-amber-500 bg-amber-50 font-semibold" : "border-gray-300"}`} />
      {changed && <span className="block text-right text-[10px] text-gray-500">was {saved ?? "empty"}</span>}
    </td>;
  };

  const heading = (label, key, align = "text-left") => <th className={`${th} ${align}`}
    aria-sort={sort.key === key ? (sort.down ? "descending" : "ascending") : undefined}>
    {key ? <button type="button" className="font-medium uppercase"
      onClick={() => { setSort({ key, down: sort.key === key && !sort.down }); setPage(0); }}>
      {label}{sort.key === key ? (sort.down ? " ↓" : " ↑") : ""}</button> : label}
  </th>;

  const otherLabel = basis === "inclusive" ? "Without tax" : "With tax";
  if (rows === null) return <p className="text-sm text-slate-600">Loading…</p>;
  return <section className="overflow-hidden rounded-lg border border-gray-200 bg-white" aria-label="Item prices">
    {error && <p role="alert" className="border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    {notice && <p className="border-b border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">{notice}</p>}

    <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 p-2">
      <input className={`${input} min-w-48 flex-1`} aria-label="Search items" placeholder="Search item, code or barcode"
        value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      <select className={input} aria-label="Category" value={category}
        onChange={(e) => { setCategory(e.target.value); setPage(0); }}>
        <option value="">All categories</option>
        {categories.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
      <select className={input} aria-label="Show" value={show} onChange={(e) => { setShow(e.target.value); setPage(0); }}>
        {Object.entries(SHOW).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {filtering && <button type="button" className={plainButton} onClick={clearFilters}>Clear filters</button>}
      <label className="flex items-center gap-1 text-xs text-gray-600">Price typed
        <select className={input} aria-label="Selling price is" value={basis} disabled={priceTyped}
          title={priceTyped ? "Save or discard the typed prices first" : undefined}
          onChange={(e) => setBasis(e.target.value)}>
          <option value="exclusive">without tax</option>
          <option value="inclusive">with tax</option>
        </select>
      </label>
      <button type="button" className={plainButton} aria-expanded={bulkOpen} onClick={() => setBulkOpen(!bulkOpen)}>
        Change by % or amount</button>
    </div>

    {bulkOpen && <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-blue-50/60 p-2 text-xs">
      <select className={input} aria-label="Raise or lower" value={bulk.direction}
        onChange={(e) => setBulk({ ...bulk, direction: e.target.value })}>
        <option value="raise">Raise</option><option value="lower">Lower</option>
      </select>
      <span>selling price of all {filtered.length} filtered item(s) by</span>
      <input className={`${input} w-24`} aria-label="Change by" inputMode="decimal" value={bulk.amount}
        onChange={(e) => setBulk({ ...bulk, amount: e.target.value })} />
      <select className={input} aria-label="Change type" value={bulk.kind}
        onChange={(e) => setBulk({ ...bulk, kind: e.target.value })}>
        <option value="percent">percent</option><option value="amount">amount</option>
      </select>
      <button type="button" className={button} disabled={!filtered.length} onClick={applyBulk}>Fill new prices</button>
    </div>}

    <div className="max-h-[calc(100vh-330px)] min-h-64 overflow-auto">
      <table className="w-full min-w-[700px] table-fixed sm:min-w-[760px] border-separate border-spacing-0 text-xs">
        <colgroup><col /><col className="w-20 sm:w-24" /><col className="w-28 sm:w-36" /><col className="w-28" /><col className="w-32" />
          <col className="w-36" /></colgroup>
        <thead className="relative z-10"><tr>
          {heading("Item", "name")}{heading("Cost", "cost", "text-right")}{heading("Selling price", "price", "text-right")}
          {heading(otherLabel, null, "text-right")}{heading("MRP", null, "text-right")}
          {heading("Lowest (no tax)", null, "text-right")}
        </tr></thead>
        <tbody>
          {!shown.length && <tr><td colSpan={6} className="px-3 py-10 text-center text-gray-500">
            {rows.length ? "No items match these filters." : "No items yet. Add items first."}</td></tr>}
          {shown.map((row) => {
            const edit = edits[row.product_id] || {};
            const number = (field) => {
              if (edit[field] === undefined) return savedValue(row, field, basis);
              const text = edit[field].trim();
              return text !== "" && isAmount(text, places) ? Number(text) : null;
            };
            const price = number("price");
            const typed = edit.price !== undefined && price != null && isChanged(row, "price", edit.price, basis);
            const both = typed ? bothPrices(row, basis, price, places)
              : { exc: row.selling_price_exc_tax, inc: row.selling_price_inc_tax };
            const other = basis === "inclusive" ? both.exc : both.inc;
            const mrp = number("mrp");
            const lowest = number("min_selling_rate");
            const warnings = [
              Object.keys(edit).length && both.exc > 0 && both.exc < row.purchase_cost && "Below cost",
              mrp > 0 && both.inc > mrp && "Above MRP",
              lowest > 0 && both.exc > 0 && lowest > both.exc && "Lowest above price",
            ].filter(Boolean);
            const flags = [row.has_batch_price && "Batch price", row.has_unit_price && "Unit price",
              row.in_price_list && "Price list"].filter(Boolean);
            return <tr key={row.product_id} className="odd:bg-white even:bg-gray-50 hover:bg-blue-50">
              <td className={td}>
                <span className="block truncate font-medium text-gray-900" title={row.name}>{row.name}</span>
                <span className="flex flex-wrap items-center gap-x-2 text-[10px] text-gray-500">
                  <span>{[row.code, row.unit_name, `tax ${row.tax_rate}%`].filter(Boolean).join(", ")}</span>
                  {flags.map((f) => <span key={f} className="rounded bg-blue-100 px-1 text-blue-800"
                    title="Bills that use this do not take the price typed here">{f}</span>)}
                  {warnings.map((w) => <span key={w} className="rounded bg-amber-100 px-1 text-amber-800">{w}</span>)}
                </span>
              </td>
              <td className={`${td} text-right`}>{roundMoney(row.purchase_cost, places)}</td>
              {cell(row, "price", "Selling price")}
              <td className={`${td} text-right`}>
                {other > 0 ? Number(other).toFixed(places) : !(price > 0) ? other : <span className="text-gray-400"
                  title="Not stored on this item yet. Saving a new selling price fills it.">not set</span>}</td>
              {cell(row, "mrp", "MRP")}
              {cell(row, "min_selling_rate", "Lowest price")}
            </tr>;
          })}
        </tbody>
      </table>
    </div>

    <div className="flex flex-wrap items-center gap-2 border-t border-gray-300 px-3 py-2 pr-20 text-xs text-gray-600">
      <span className={changes.length ? "font-semibold text-gray-900" : ""}>
        {changes.length ? `${changes.length} item(s) changed, not saved` : "No changes yet"}</span>
      <button type="button" className={plainButton} disabled={saving || !Object.keys(edits).length} onClick={clear}>Discard</button>
      {confirming
        ? <button type="button" className={button} disabled={saving} onClick={save}>
          {saving ? "Saving…" : `Yes, save ${changes.length} item(s)`}</button>
        : <button type="button" className={button} onClick={() => setConfirming(true)}
          disabled={!changes.length || invalid.length > 0 || changes.length > MAX_SAVE}>Save</button>}
      {invalid.length > 0 && <span className="text-red-700">Fix the red boxes: digits only, at most {places} decimals
        ({invalid[0]})</span>}
      {changes.length > MAX_SAVE && <span className="text-red-700">Save at most {MAX_SAVE} items at a time</span>}

      <span className="ml-auto flex flex-wrap items-center gap-1">
        <span className="mr-2">{filtered.length ? `${shownPage * pageSize + 1}-${shownPage * pageSize + shown.length}` : 0}
          {" "}of {filtered.length}</span>
        <span>Items</span>
        <select className={`${input} h-7`} aria-label="Items per page" value={pageSize}
          onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}>
          {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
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
