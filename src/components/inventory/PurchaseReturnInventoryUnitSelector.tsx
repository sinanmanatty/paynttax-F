import type { ReturnableInventoryUnit } from "../../services/inventory/purchaseReturnService";

interface Props {
  units: ReturnableInventoryUnit[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  loading?: boolean;
}

const identifier = (unit: ReturnableInventoryUnit) =>
  unit.tracking_mode === "imei"
    ? [unit.imei1, unit.imei2].filter(Boolean).join(" / ")
    : unit.serial_number || "—";

export default function PurchaseReturnInventoryUnitSelector({
  units,
  selectedIds,
  onChange,
  loading = false,
}: Props) {
  if (loading) {
    return <div className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">Loading exact IMEI/serial units…</div>;
  }
  if (!units.length) return null;

  const selectedLocation = units.find((unit) => selectedIds.includes(unit.id))?.location_id;
  const toggle = (unit: ReturnableInventoryUnit) => {
    if (selectedIds.includes(unit.id)) {
      onChange(selectedIds.filter((id) => id !== unit.id));
    } else {
      onChange([...selectedIds, unit.id]);
    }
  };

  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
      <div className="mb-3">
        <h3 className="font-semibold text-slate-900">Exact IMEI / Serial Return</h3>
        <p className="text-xs text-slate-600">Select the physical units being returned to this purchase’s supplier. Damaged and warranty units can be returned too. Units from different locations must be returned separately.</p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="p-3">Return</th><th className="p-3">Product</th><th className="p-3">IMEI / Serial</th><th className="p-3">Location</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {units.map((unit) => {
              const checked = selectedIds.includes(unit.id);
              const missingLocation = unit.location_id == null;
              const disabled = missingLocation || (
                selectedLocation !== undefined && selectedLocation !== unit.location_id && !checked
              );
              return (
                <tr key={unit.id} className="border-t border-slate-100">
                  <td className="p-3"><input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggle(unit)} /></td>
                  <td className="p-3"><div className="font-medium">{unit.product_name}</div><div className="text-xs text-slate-500">{unit.product_code || "—"}</div></td>
                  <td className="p-3 font-mono text-xs">{identifier(unit)}</td>
                  <td className={`p-3 ${missingLocation ? "font-medium text-red-700" : ""}`}>
                    {missingLocation ? "Missing location" : unit.location_name || `#${unit.location_id}`}
                  </td>
                  <td className="p-3 capitalize">{unit.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
