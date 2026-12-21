import { useEffect, useState } from "react";
import { getProductUnits } from "../../../services/creations/productUomService";
import { useUnits } from "../../common/useUnits";

export default function PosSalesUnitSelector({ productId, selectedId, qty, content, onChange }) {
  const { units } = useUnits();
  const [options, setOptions] = useState(null);
  const [baseId, setBaseId] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!productId) return;
    let live = true;
    setOptions(null);
    setFailed(false);
    getProductUnits(productId).then((response) => {
      if (!live) return;
      const base = Number(response.data?.base_unit_id) || 0;
      const all = response.data?.data || [];
      const active = all.filter((row) => row.is_active && row.sales_enabled);
      const eligible = base && !all.some((row) => Number(row.unit_id) === base)
        ? [{ unit_id: base, default_conversion_factor: 1, variable_package_size: false,
             sales_price: null }, ...active] : active;
      setBaseId(base);
      setOptions(eligible);
      // UOM v3 S3: an unsent cart line starts in the product's default sales unit, else the base unit.
      const wanted = Number(response.data?.default_sales_unit_id) || base;
      const pick = eligible.find((row) => Number(row.unit_id) === wanted)
        || eligible.find((row) => Number(row.unit_id) === base);
      if (base && !selectedId && pick) {
        const id = Number(pick.unit_id);
        const name = units.find((unit) => Number(unit.id) === id)?.name || (id === base ? "Base unit" : `Unit ${id}`);
        onChange(id, name, "", pick.sales_price == null ? undefined : Number(pick.sales_price),
          pick.variable_package_size ? undefined : Number(pick.default_conversion_factor ?? 1));
      }
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [productId]); // Selection callback is intentionally excluded: only product change reloads mappings.

  if (failed) return <span className="text-[10px] text-red-600">Could not load sales units</span>;
  if (!options) return <span className="text-[10px] text-slate-500">Loading units…</span>;
  if (!baseId) return null; // Unreconciled legacy product uses its existing billing unit.
  if (!options.length) return <span className="text-[10px] text-red-600">No sales units enabled</span>;

  // One fixed unit with factor 1 (the base unit): nothing to choose or convert, show nothing. The effect above still stamps the unit on the line.
  const only = options.length === 1 ? options[0] : null;
  if (only && !only.variable_package_size && only.conversion_mode !== "EDITABLE"
    && Number(only.default_conversion_factor ?? 1) === 1) return null;

  const selected = options.find((row) => Number(row.unit_id) === Number(selectedId));
  const editable = selected?.conversion_mode === "EDITABLE";
  const factor = selected?.variable_package_size || (editable && Number(content) > 0)
    ? Number(content) : Number(selected?.default_conversion_factor ?? 1);
  const preview = Number(qty) * factor;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
      <select aria-label="POS sales unit" value={selectedId || ""}
        className="rounded border border-slate-200 bg-white px-1 py-0.5"
        onChange={(event) => {
          const id = Number(event.target.value);
          const mapping = options.find((row) => Number(row.unit_id) === id);
          const name = units.find((unit) => Number(unit.id) === id)?.name || `Unit ${id}`;
          onChange(id, name, "", mapping?.sales_price == null ? undefined : Number(mapping.sales_price),
            mapping?.variable_package_size ? undefined : Number(mapping?.default_conversion_factor ?? 1));
        }}>
        <option value="" disabled>Select unit</option>
        {options.map((row) => <option key={row.unit_id} value={row.unit_id}>
          {units.find((unit) => Number(unit.id) === Number(row.unit_id))?.name || `Unit ${row.unit_id}`}
        </option>)}
      </select>
      {selected?.variable_package_size && <input aria-label="POS package content" type="number"
        min="0" step="any" required placeholder="Content per package"
        value={content || ""} className="w-28 rounded border border-slate-200 px-1 py-0.5"
        onChange={(event) => onChange(Number(selectedId),
          units.find((unit) => Number(unit.id) === Number(selectedId))?.name || "", event.target.value,
          undefined, Number(event.target.value))} />}
      {editable && <input aria-label="POS actual content" type="number" min="0" step="any"
        placeholder={`Content (default ${selected?.default_conversion_factor})`}
        value={content || ""} className="w-28 rounded border border-slate-200 px-1 py-0.5"
        onChange={(event) => onChange(Number(selectedId),
          units.find((unit) => Number(unit.id) === Number(selectedId))?.name || "", event.target.value,
          selected?.sales_price == null ? undefined : Number(selected.sales_price),
          Number(event.target.value) > 0 ? Number(event.target.value) : Number(selected?.default_conversion_factor ?? 1))} />}
      {selected?.variable_package_size && !Number(content) &&
        <span className="text-red-600">Enter package content</span>}
      {Number.isFinite(preview) && preview > 0 && factor !== 1 &&
        <span className="text-slate-500">Approx. base qty {preview}</span>}
    </div>
  );
}
