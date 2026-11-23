// UOM v3 S5 (Spec 4.4): the Units step of guided product creation. The rows are sent as `units` with
// POST /product; the server creates the product and every unit in one transaction and re-validates
// everything (modes, factors, defaults, permissions). Nothing here converts quantities.
import { useEffect, useMemo, useState } from "react";
import { getUnits } from "../../services/creations/unitService";

const MODES = [
  { value: "FIXED", label: "Fixed", hint: "Factor locked on every line (Rice 1 BAG = 25 KG)" },
  { value: "EDITABLE", label: "Editable", hint: "Default factor; actual content may be entered per line (Tomato)" },
  { value: "VARIABLE", label: "Variable", hint: "Content required on every line (Onion 25 / 40 / 50 KG)" },
];

let rowSeq = 0;
export const emptyUnitRow = () => ({
  key: `u${++rowSeq}`, unit_id: "", mode: "FIXED", factor: "", min_content: "", max_content: "", pack_sizes: "",
  purchase_enabled: true, sales_enabled: true, is_default_purchase: false, is_default_sales: false,
  purchase_price: "", sales_price: "",
});

const positive = (value) => value !== "" && Number.isFinite(Number(value)) && Number(value) > 0;
const packList = (text) => String(text || "").split(",").map((v) => v.trim()).filter(Boolean);

export function validateNewProductUnits(rows, baseUnitId) {
  const seen = new Set();
  let defaultPurchase = 0;
  let defaultSales = 0;
  for (const [index, row] of rows.entries()) {
    const n = index + 1;
    if (!row.unit_id) return `Unit row ${n}: choose a unit`;
    if (String(row.unit_id) === String(baseUnitId)) return `Unit row ${n}: the base unit is already included`;
    if (seen.has(String(row.unit_id))) return `Unit row ${n}: this unit is listed twice`;
    seen.add(String(row.unit_id));
    if (!row.purchase_enabled && !row.sales_enabled) return `Unit row ${n}: enable purchase or sales`;
    if (row.mode !== "VARIABLE" && !positive(row.factor)) return `Unit row ${n}: enter a factor greater than 0`;
    if (row.min_content !== "" && !positive(row.min_content)) return `Unit row ${n}: minimum content must be positive`;
    if (row.max_content !== "" && !positive(row.max_content)) return `Unit row ${n}: maximum content must be positive`;
    if (row.min_content !== "" && row.max_content !== "" && Number(row.min_content) > Number(row.max_content)) {
      return `Unit row ${n}: minimum content is above the maximum`;
    }
    if (packList(row.pack_sizes).some((v) => !positive(v))) return `Unit row ${n}: allowed contents must be positive numbers`;
    if (row.is_default_purchase && !row.purchase_enabled) return `Unit row ${n}: a default purchase unit must be purchase-enabled`;
    if (row.is_default_sales && !row.sales_enabled) return `Unit row ${n}: a default sales unit must be sales-enabled`;
    defaultPurchase += row.is_default_purchase ? 1 : 0;
    defaultSales += row.is_default_sales ? 1 : 0;
  }
  if (defaultPurchase > 1 || defaultSales > 1) return "Choose at most one default purchase unit and one default sales unit";
  return null;
}

export function buildNewProductUnitsPayload(rows, unitsById) {
  return rows.map((row) => {
    const kind = unitsById.get(Number(row.unit_id))?.kind;
    const variable = row.mode === "VARIABLE";
    const contentRules = row.mode !== "FIXED";
    return {
      unit_id: Number(row.unit_id),
      conversion_mode: row.mode,
      default_conversion_factor: variable ? null : String(row.factor),
      is_package_unit: contentRules || kind === "PACKAGE",
      variable_package_size: variable,
      min_content: contentRules && row.min_content !== "" ? String(row.min_content) : null,
      max_content: contentRules && row.max_content !== "" ? String(row.max_content) : null,
      pack_sizes: contentRules ? packList(row.pack_sizes) : [],
      purchase_enabled: Boolean(row.purchase_enabled),
      sales_enabled: Boolean(row.sales_enabled),
      is_default_purchase: Boolean(row.is_default_purchase),
      is_default_sales: Boolean(row.is_default_sales),
      purchase_price: row.purchase_price === "" ? null : String(row.purchase_price),
      sales_price: row.sales_price === "" ? null : String(row.sales_price),
      is_active: true,
    };
  });
}

export function useUnitsById() {
  const [state, setState] = useState({ units: [], byId: new Map(), error: "", loading: true });
  useEffect(() => {
    let alive = true;
    getUnits()
      .then((res) => {
        const list = res?.data?.data ?? res?.data ?? [];
        const rows = Array.isArray(list) ? list.filter((u) => u.is_active !== false) : [];
        if (alive) setState({ units: rows, byId: new Map(rows.map((u) => [Number(u.id), u])), error: "", loading: false });
      })
      .catch(() => alive && setState({ units: [], byId: new Map(), error: "Units could not be loaded", loading: false }));
    return () => { alive = false; };
  }, []);
  return state;
}

export default function NewProductUnitsStep({ baseUnitId, rows, onChange, disabled = false }) {
  const { units, byId, error, loading } = useUnitsById();
  const base = byId.get(Number(baseUnitId));
  const baseLabel = base?.short_name || base?.name || "base unit";
  const choices = useMemo(() => units.filter((u) => String(u.id) !== String(baseUnitId)), [units, baseUnitId]);
  const update = (key, patch) => onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const setDefault = (key, field) => onChange(rows.map((row) => ({ ...row, [field]: row.key === key ? !row[field] : false })));
  const field = "w-full rounded border border-slate-300 px-2 py-1 text-xs";

  if (!baseUnitId) {
    return <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">Choose the base unit in step 1 first.</p>;
  }
  return (
    <section className="space-y-3" aria-label="Product units">
      <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm">
        Stock is counted in <strong>{base?.name || baseLabel}</strong> (base unit, factor 1). Add the other units this
        item is bought or sold in. Leave the table empty to keep the base unit only.
      </div>
      {loading && <p className="text-xs text-slate-500">Loading units…</p>}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {!loading && rows.length === 0 && <p className="text-xs text-slate-500">No additional units.</p>}
      {rows.map((row, index) => {
        const mode = MODES.find((m) => m.value === row.mode);
        return (
          <div key={row.key} className="space-y-2 rounded border border-slate-200 p-3" data-testid={`unit-row-${index}`}>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="text-xs">Unit
                <select aria-label={`Unit ${index + 1}`} className={field} disabled={disabled} value={row.unit_id}
                  onChange={(e) => update(row.key, { unit_id: e.target.value })}>
                  <option value="">Select unit</option>
                  {choices.map((u) => <option key={u.id} value={u.id}>{u.name}{u.kind === "PACKAGE" ? " (package)" : ""}</option>)}
                </select>
              </label>
              <label className="text-xs">Conversion mode
                <select aria-label={`Conversion mode ${index + 1}`} className={field} disabled={disabled} value={row.mode}
                  onChange={(e) => update(row.key, { mode: e.target.value, ...(e.target.value === "VARIABLE" ? { factor: "" } : {}) })}>
                  {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </label>
              {row.mode !== "VARIABLE" ? (
                <label className="text-xs">{row.mode === "EDITABLE" ? "Default" : "Factor"} ({baseLabel} per unit)
                  <input aria-label={`Factor ${index + 1}`} inputMode="decimal" className={field} disabled={disabled}
                    value={row.factor} onChange={(e) => update(row.key, { factor: e.target.value })} />
                </label>
              ) : <p className="self-end text-xs text-amber-700">Content is entered on every line.</p>}
            </div>
            <p className="text-[11px] text-slate-500">{mode?.hint}</p>
            {row.mode !== "FIXED" && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="text-xs">Minimum content<input aria-label={`Minimum content ${index + 1}`} inputMode="decimal"
                  className={field} disabled={disabled} value={row.min_content}
                  onChange={(e) => update(row.key, { min_content: e.target.value })} /></label>
                <label className="text-xs">Maximum content<input aria-label={`Maximum content ${index + 1}`} inputMode="decimal"
                  className={field} disabled={disabled} value={row.max_content}
                  onChange={(e) => update(row.key, { max_content: e.target.value })} /></label>
                <label className="text-xs">Allowed contents<input aria-label={`Allowed contents ${index + 1}`} className={field}
                  disabled={disabled} placeholder="e.g. 25, 40, 50" value={row.pack_sizes}
                  onChange={(e) => update(row.key, { pack_sizes: e.target.value })} /></label>
              </div>
            )}
            <div className="flex flex-wrap gap-4 text-xs">
              {[["purchase_enabled", "Buy"], ["sales_enabled", "Sell"]].map(([key, label]) => (
                <label key={key} className="flex items-center gap-1">
                  <input type="checkbox" aria-label={`${label} ${index + 1}`} disabled={disabled} checked={row[key]}
                    onChange={(e) => update(row.key, { [key]: e.target.checked,
                      ...(e.target.checked ? {} : { [key === "purchase_enabled" ? "is_default_purchase" : "is_default_sales"]: false }) })} />
                  {label}
                </label>
              ))}
              <label className="flex items-center gap-1">
                <input type="checkbox" aria-label={`Default purchase unit ${index + 1}`} disabled={disabled || !row.purchase_enabled}
                  checked={row.is_default_purchase} onChange={() => setDefault(row.key, "is_default_purchase")} />Default purchase
              </label>
              <label className="flex items-center gap-1">
                <input type="checkbox" aria-label={`Default sales unit ${index + 1}`} disabled={disabled || !row.sales_enabled}
                  checked={row.is_default_sales} onChange={() => setDefault(row.key, "is_default_sales")} />Default sales
              </label>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="text-xs">Purchase price per unit (optional)<input inputMode="decimal" className={field}
                aria-label={`Purchase price ${index + 1}`} disabled={disabled} value={row.purchase_price}
                onChange={(e) => update(row.key, { purchase_price: e.target.value })} /></label>
              <label className="text-xs">Sales price per unit (optional)<input inputMode="decimal" className={field}
                aria-label={`Sales price ${index + 1}`} disabled={disabled} value={row.sales_price}
                onChange={(e) => update(row.key, { sales_price: e.target.value })} /></label>
              <div className="flex items-end justify-end">
                <button type="button" className="text-xs text-red-600 hover:underline" disabled={disabled}
                  onClick={() => onChange(rows.filter((r) => r.key !== row.key))}>Remove unit</button>
              </div>
            </div>
          </div>
        );
      })}
      <button type="button" className="rounded border border-[#0146AD] px-3 py-1 text-xs font-semibold text-[#0146AD]"
        disabled={disabled || loading} onClick={() => onChange([...rows, emptyUnitRow()])}>Add unit</button>
    </section>
  );
}
