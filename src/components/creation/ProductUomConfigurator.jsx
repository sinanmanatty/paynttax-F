import { useEffect, useState } from "react";
import { getUnits } from "../../services/creations/unitService";
import {
  createProductUnit, getProductUnits, setProductBaseUnit, updateProductUnit,
} from "../../services/creations/productUomService";
import LegacyBaseUnitAdoption from "./LegacyBaseUnitAdoption";

const empty = {
  unit_id: "", purchase_enabled: false, sales_enabled: false,
  default_conversion_factor: "", is_package_unit: false,
  variable_package_size: false, purchase_price: "", sales_price: "", is_active: true,
  // UOM v3 S2/S3
  editable_content: false, min_content: "", max_content: "", pack_sizes: "",
  is_default_purchase: false, is_default_sales: false,
};

const modeOf = (form) => (form.variable_package_size ? "VARIABLE" : form.editable_content ? "EDITABLE" : "FIXED");
const packList = (text) => String(text || "").split(",").map((value) => value.trim()).filter(Boolean);
const modeLabel = { FIXED: "Fixed", EDITABLE: "Editable", VARIABLE: "Variable" };

const message = (error) => error?.response?.data?.detail || "Could not save product units";

export default function ProductUomConfigurator({ product, onChanged }) {
  const [units, setUnits] = useState([]);
  const [rows, setRows] = useState([]);
  const [baseId, setBaseId] = useState(product?.base_unit_id || null);
  const [baseChoice, setBaseChoice] = useState("");
  const [baseSearch, setBaseSearch] = useState("");
  const [unitSearch, setUnitSearch] = useState("");
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = async () => {
    const response = await getProductUnits(product.id);
    setRows(response.data?.data || []);
    setBaseId(response.data?.base_unit_id || null);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getUnits(), getProductUnits(product.id)])
      .then(([unitResponse, mappingResponse]) => {
        if (!active) return;
        setUnits(unitResponse?.data || []);
        setRows(mappingResponse.data?.data || []);
        setBaseId(mappingResponse.data?.base_unit_id || null);
      })
      .catch((failure) => active && setError(message(failure)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [product.id]);

  const base = units.find((unit) => unit.id === Number(baseId));
  const pending = product.base_unit_status === "reconciliation_pending" && !baseId;
  const options = units.filter((unit) =>
    `${unit.name} ${unit.short_name || ""}`.toLowerCase().includes(unitSearch.toLowerCase()));

  const saveBase = async () => {
    if (!baseChoice) { setError("Select a base unit"); return; }
    setBusy(true); setError("");
    try {
      await setProductBaseUnit(product.id, Number(baseChoice));
      await reload();
      onChanged?.();
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  };

  const saveMapping = async () => {
    if (!form.unit_id || (!form.purchase_enabled && !form.sales_enabled)) {
      setError("Select a unit and enable purchase or sales"); return;
    }
    if (form.variable_package_size && !form.is_package_unit) {
      setError("Variable size requires a package unit"); return;
    }
    if (!form.variable_package_size && !form.default_conversion_factor) {
      setError("Enter a default conversion factor"); return;
    }
    if (form.editable_content && !form.is_package_unit) {
      setError("Editable content requires a package unit"); return;
    }
    const mode = modeOf(form);
    const payload = {
      unit_id: Number(form.unit_id), purchase_enabled: form.purchase_enabled,
      sales_enabled: form.sales_enabled,
      default_conversion_factor: form.variable_package_size ? null : form.default_conversion_factor,
      is_package_unit: form.is_package_unit,
      variable_package_size: form.variable_package_size,
      purchase_price: form.purchase_price || null,
      sales_price: form.sales_price || null,
      is_active: form.is_active,
      conversion_mode: mode,
      min_content: mode === "FIXED" ? null : form.min_content || null,
      max_content: mode === "FIXED" ? null : form.max_content || null,
      pack_sizes: mode === "FIXED" ? [] : packList(form.pack_sizes),
      is_default_purchase: form.purchase_enabled && form.is_default_purchase,
      is_default_sales: form.sales_enabled && form.is_default_sales,
    };
    setBusy(true); setError("");
    try {
      if (editing) await updateProductUnit(product.id, editing, payload);
      else await createProductUnit(product.id, payload);
      await reload();
      setForm(empty); setEditing(null); setUnitSearch("");
      onChanged?.();
    } catch (failure) { setError(message(failure)); }
    finally { setBusy(false); }
  };

  if (product.item_type === "service" || product.is_non_inventory || product.tracking_mode !== "quantity") return null;
  const field = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
  const check = (name, label) => <label className="flex items-center gap-2 text-sm text-slate-700">
    <input type="checkbox" checked={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.checked })} />{label}
  </label>;

  return <section className="space-y-4 border-t border-slate-200 pt-5" aria-label="Product units">
    <div><h3 className="font-semibold text-[#0d254b]">Product units</h3>
      <p className="text-xs text-slate-600">Unit prices are suggestions. Purchases and sales still use current stock units until conversion posting is enabled.</p>
    </div>
    {loading && <p className="text-sm text-slate-500">Loading units…</p>}
    {error && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {pending ? <p className="rounded bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
      Legacy Stock Reconciliation Pending. Product units are locked until historical stock is verified.
    </p> : null}
    {pending && <LegacyBaseUnitAdoption product={product} units={units}
      onAdopted={async () => { await reload(); onChanged?.(); }} />}
    {!loading && !base && !pending && <div className="space-y-2 rounded-md border border-slate-200 p-3">
      <label className="block text-sm font-medium">Base unit</label>
      <input className={field} placeholder="Search units" value={baseSearch} onChange={(event) => setBaseSearch(event.target.value)} />
      <select className={field} value={baseChoice} onChange={(event) => setBaseChoice(event.target.value)}>
        <option value="">Select base unit</option>
        {units.filter((unit) => `${unit.name} ${unit.short_name || ""}`.toLowerCase().includes(baseSearch.toLowerCase())).map((unit) =>
          <option key={unit.id} value={unit.id}>{unit.name} ({unit.short_name || unit.category})</option>)}
      </select>
      <button type="button" disabled={busy} onClick={saveBase} className="rounded bg-[#0d254b] px-4 py-2 text-sm text-white disabled:opacity-50">Set base unit</button>
    </div>}
    {base && <div className="rounded bg-slate-50 px-3 py-2 text-sm">Base unit: <strong>{base.name}</strong></div>}
    {base && !loading && <>
      <div className="space-y-2">
        {rows.length === 0 ? <p className="text-sm text-slate-500">No purchase or sales units configured.</p> : rows.map((row) =>
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3 text-sm">
            <span><strong>{units.find((unit) => unit.id === row.unit_id)?.name || row.unit_id}</strong>
              {row.variable_package_size ? " · Variable package content required per transaction" : ` · 1 = ${row.default_conversion_factor} ${base.short_name || base.name}`}
              {row.conversion_mode === "EDITABLE" ? " · Editable content" : ""}
              {row.purchase_enabled ? " · Purchase" : ""}{row.sales_enabled ? " · Sales" : ""}{!row.is_active ? " · Inactive" : ""}
              {row.is_default_purchase ? " · Default purchase unit" : ""}{row.is_default_sales ? " · Default sales unit" : ""}
            </span>
            <button type="button" onClick={() => { setEditing(row.id); setForm({ ...empty, ...row,
              unit_id: String(row.unit_id), default_conversion_factor: row.default_conversion_factor ?? "",
              purchase_price: row.purchase_price ?? "", sales_price: row.sales_price ?? "",
              editable_content: row.conversion_mode === "EDITABLE",
              min_content: row.min_content ?? "", max_content: row.max_content ?? "",
              pack_sizes: (row.pack_sizes || []).join(", "),
              is_default_purchase: Boolean(row.is_default_purchase), is_default_sales: Boolean(row.is_default_sales) }); }}
              className="text-[#0d254b] underline">Edit</button>
          </div>)}
      </div>
      <div className="space-y-3 rounded-md border border-slate-200 p-3">
        <h4 className="text-sm font-semibold">{editing ? "Edit unit" : "Add unit"}</h4>
        {!editing && <input className={field} placeholder="Search available units" value={unitSearch}
          onChange={(event) => setUnitSearch(event.target.value)} />}
        <select className={field} value={form.unit_id} disabled={Boolean(editing)}
          onChange={(event) => setForm({ ...form, unit_id: event.target.value })}>
          <option value="">Select unit</option>
          {options.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.short_name || unit.category})</option>)}
        </select>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{check("purchase_enabled", "Purchase eligible")}{check("sales_enabled", "Sales eligible")}
          {check("is_package_unit", "Package unit")}{check("variable_package_size", "Variable package size")}{check("is_active", "Active")}
          {!form.variable_package_size && check("editable_content", "Editable content per transaction")}
          {form.purchase_enabled && check("is_default_purchase", "Default purchase unit")}
          {form.sales_enabled && check("is_default_sales", "Default sales unit")}</div>
        <p className="text-xs text-slate-600">Conversion mode: <strong>{modeLabel[modeOf(form)]}</strong>
          {modeOf(form) === "FIXED" ? " (factor locked on every line)" : modeOf(form) === "EDITABLE"
            ? " (default factor, actual content may be entered per line)" : " (content required on every line)"}</p>
        {modeOf(form) !== "FIXED" && <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="text-sm">Minimum content<input className={field} inputMode="decimal" value={form.min_content}
            onChange={(event) => setForm({ ...form, min_content: event.target.value })} /></label>
          <label className="text-sm">Maximum content<input className={field} inputMode="decimal" value={form.max_content}
            onChange={(event) => setForm({ ...form, max_content: event.target.value })} /></label>
          <label className="text-sm">Allowed contents<input className={field} value={form.pack_sizes} placeholder="e.g. 25, 40, 50"
            onChange={(event) => setForm({ ...form, pack_sizes: event.target.value })} /></label>
        </div>}
        {!form.variable_package_size && <label className="block text-sm">Default conversion factor
          <input className={field} inputMode="decimal" value={form.default_conversion_factor}
            onChange={(event) => setForm({ ...form, default_conversion_factor: event.target.value })} placeholder={`Base ${base.short_name || base.name} per unit`} />
        </label>}
        {form.variable_package_size && <p className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Actual content must be entered for every transaction. No default factor will be used.
        </p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm">Purchase price suggestion<input className={field} inputMode="decimal" value={form.purchase_price}
            onChange={(event) => setForm({ ...form, purchase_price: event.target.value })} /></label>
          <label className="text-sm">Sales price suggestion<input className={field} inputMode="decimal" value={form.sales_price}
            onChange={(event) => setForm({ ...form, sales_price: event.target.value })} /></label>
        </div>
        <div className="flex gap-3"><button type="button" disabled={busy} onClick={saveMapping}
          className="rounded bg-[#0d254b] px-4 py-2 text-sm text-white disabled:opacity-50">{editing ? "Update unit" : "Add unit"}</button>
          {editing && <button type="button" onClick={() => { setEditing(null); setForm(empty); }} className="text-sm text-slate-600">Cancel</button>}</div>
      </div>
    </>}
  </section>;
}
