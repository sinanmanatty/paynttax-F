// UOM v3 S5-S7: one unit picker for opening stock, stock adjustment, purchase order and transfer lines.
// The browser never converts: the base quantity shown comes from the server preview endpoint, which runs
// the same validation as posting (Spec 1.3 rule 3). A product without a verified base unit stays base-only.
import { useEffect, useMemo, useRef, useState } from "react";
import { getProductUnits } from "../../services/creations/productUomService";
import { getUnits } from "../../services/creations/unitService";
import { previewConversion } from "../../services/inventory/uomV3Service";

let unitNamesPromise = null;
const productUnitPromises = new Map();

export function clearUnitPickerCache() {
  unitNamesPromise = null;
  productUnitPromises.clear();
}

export function loadUnitNames() {
  if (!unitNamesPromise) {
    unitNamesPromise = getUnits()
      .then((res) => {
        const rows = res?.data?.data ?? res?.data ?? [];
        return new Map((Array.isArray(rows) ? rows : []).map((unit) => [Number(unit.id), unit]));
      })
      .catch((error) => { unitNamesPromise = null; throw error; });
  }
  return unitNamesPromise;
}

export function loadProductUnits(productId) {
  const key = Number(productId);
  if (!productUnitPromises.has(key)) {
    productUnitPromises.set(key, getProductUnits(key)
      .then((res) => res?.data ?? {})
      .catch((error) => { productUnitPromises.delete(key); throw error; }));
  }
  return productUnitPromises.get(key);
}

export const conversionModeOf = (row) =>
  row?.conversion_mode || (row?.variable_package_size ? "VARIABLE" : "FIXED");

const eligibleFor = (row, side) => row.is_active !== false && (
  side === "purchase" ? row.purchase_enabled : side === "sale" ? row.sales_enabled
    : (row.purchase_enabled || row.sales_enabled));

export const formatQty = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const text = String(value);
  return text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
};

export const serverError = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg).filter(Boolean).join("; ") || fallback;
  return fallback;
};

/**
 * Props: productId, unitId (null = base), qty, content, side, onChange({ unit_id, package_content_qty }),
 * onPreview(snapshot | null), applyDefault (pre-select the default unit for the side once), disabled.
 */
export default function UnitQuantityPicker({
  productId, unitId, qty, content, side = "stock", unitLabel = "", onChange, onPreview, applyDefault = false, disabled = false,
}) {
  const [config, setConfig] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState("");
  const [checking, setChecking] = useState(false);
  const defaultApplied = useRef(false);
  const requestNo = useRef(0);

  useEffect(() => {
    let alive = true;
    setConfig(null);
    setLoadError("");
    defaultApplied.current = false;
    if (!productId) return undefined;
    Promise.all([loadProductUnits(productId), loadUnitNames()])
      .then(([product, names]) => {
        if (!alive) return;
        const baseId = product.base_unit_id ? Number(product.base_unit_id) : null;
        if (!baseId) { setConfig({ legacy: true }); return; }
        const label = (id) => names.get(Number(id))?.short_name || names.get(Number(id))?.name || `Unit ${id}`;
        const options = [{ unit_id: baseId, label: label(baseId), mode: "BASE", packSizes: [] }];
        for (const row of product.data || []) {
          if (Number(row.unit_id) === baseId || !eligibleFor(row, side)) continue;
          options.push({ unit_id: Number(row.unit_id), label: label(row.unit_id), mode: conversionModeOf(row),
                         factor: row.default_conversion_factor, packSizes: row.pack_sizes || [] });
        }
        const defaultId = side === "purchase" ? product.default_purchase_unit_id
          : side === "sale" ? product.default_sales_unit_id : baseId;
        setConfig({ baseId, baseLabel: label(baseId), options, defaultId: Number(defaultId || baseId) });
      })
      .catch((error) => { if (alive) setLoadError(serverError(error, "Could not load this product's units")); });
    return () => { alive = false; };
  }, [productId, side]);

  useEffect(() => {
    if (!applyDefault || !config || config.legacy || defaultApplied.current || unitId) return;
    defaultApplied.current = true;
    if (config.options.some((o) => o.unit_id === config.defaultId)) {
      onChange?.({ unit_id: config.defaultId, package_content_qty: "" });
    }
  }, [applyDefault, config, unitId, onChange]);

  const selected = useMemo(() => {
    if (!config || config.legacy) return null;
    const id = Number(unitId || config.baseId);
    return config.options.find((o) => o.unit_id === id) || null;
  }, [config, unitId]);

  const needsContent = selected && (selected.mode === "EDITABLE" || selected.mode === "VARIABLE");

  useEffect(() => {
    const id = ++requestNo.current;
    setPreviewError("");
    const amount = Number(qty);
    if (config?.legacy && amount > 0) {   // no verified base unit: the quantity is the base quantity, as today
      const snap = { base_qty: String(qty), conversion_factor: "1", legacy: true };
      setPreview(snap);
      onPreview?.(snap);
      return undefined;
    }
    if (!config || config.legacy || !selected || !(amount > 0)) {
      setPreview(null);
      setChecking(false);
      onPreview?.(null);
      return undefined;
    }
    if (selected.mode === "BASE") {
      const snap = { base_qty: String(qty), conversion_factor: "1", entered_unit_id: selected.unit_id,
                     base_unit_id: selected.unit_id };
      setPreview(snap);
      onPreview?.(snap);
      return undefined;
    }
    if (selected.mode === "VARIABLE" && !content) {
      setPreview(null);
      onPreview?.(null);
      setPreviewError(`Enter the content in ${config.baseLabel}`);
      return undefined;
    }
    setChecking(true);
    const timer = setTimeout(() => {
      previewConversion(productId, {
        unit_id: selected.unit_id, qty: String(qty), side,
        ...(needsContent && content ? { package_content_qty: String(content) } : {}),
      })
        .then((res) => {
          if (id !== requestNo.current) return;
          const snap = res?.data?.data ?? null;
          setPreview(snap);
          onPreview?.(snap);
        })
        .catch((error) => {
          if (id !== requestNo.current) return;
          setPreview(null);
          onPreview?.(null);
          setPreviewError(serverError(error, "This quantity cannot be converted"));
        })
        .finally(() => { if (id === requestNo.current) setChecking(false); });
    }, 300);
    return () => clearTimeout(timer);
    // onPreview is a callback prop; the preview depends only on the line values below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, selected, qty, content, productId, side, needsContent]);

  if (!productId) return null;
  if (loadError) return <span role="alert" className="text-[10px] text-red-600">{loadError}</span>;
  if (!config) return <span className="text-[10px] text-slate-400">Loading units…</span>;
  if (config.legacy) {
    return <span className="text-[10px] text-slate-500" title="No verified base unit: base unit only">{unitLabel || "Base unit"}</span>;
  }

  return (
    <div className="flex min-w-[110px] flex-col gap-0.5" data-testid="unit-quantity-picker">
      <select
        aria-label="Unit"
        disabled={disabled}
        className="w-full rounded border border-slate-200 bg-white px-1 py-0.5 text-xs"
        value={selected?.unit_id ?? ""}
        onChange={(event) => onChange?.({ unit_id: Number(event.target.value), package_content_qty: "" })}
      >
        {config.options.map((option) => (
          <option key={option.unit_id} value={option.unit_id}>
            {option.mode === "BASE" ? `${option.label} (base)`
              : option.mode === "FIXED" ? `${option.label} = ${formatQty(option.factor)} ${config.baseLabel}`
                : `${option.label} (${option.mode === "EDITABLE" ? "editable" : "variable"})`}
          </option>
        ))}
      </select>
      {needsContent && (
        <>
          <input
            aria-label="Content per unit"
            inputMode="decimal"
            disabled={disabled}
            list={selected.packSizes.length ? `pack-sizes-${productId}-${selected.unit_id}` : undefined}
            className="w-full rounded border border-slate-200 px-1 py-0.5 text-xs"
            placeholder={selected.mode === "VARIABLE" ? `${config.baseLabel} per unit (required)`
              : `${formatQty(selected.factor)} ${config.baseLabel} default`}
            value={content ?? ""}
            onChange={(event) => onChange?.({ unit_id: selected.unit_id, package_content_qty: event.target.value })}
          />
          {selected.packSizes.length > 0 && (
            <datalist id={`pack-sizes-${productId}-${selected.unit_id}`}>
              {selected.packSizes.map((size) => <option key={String(size)} value={formatQty(size)} />)}
            </datalist>
          )}
        </>
      )}
      {checking && <span className="text-[10px] text-slate-400">Checking…</span>}
      {!checking && preview && selected.mode !== "BASE" && (
        <span data-testid="base-qty-preview" className="text-[10px] text-slate-500">
          = {formatQty(preview.base_qty)} {config.baseLabel}
        </span>
      )}
      {previewError && <span role="alert" className="text-[10px] text-red-600">{previewError}</span>}
    </div>
  );
}
