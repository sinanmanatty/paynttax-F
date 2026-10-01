import { useState } from "react";
import type { InventoryUnitSummary as Unit } from "../../services/inventory/inventoryUnitService";
import InventoryUnitDetailsDrawer from "./InventoryUnitDetailsDrawer";
import { useAuthStore } from "../../store/authStore";

type UnitGroup = {
  itemName: string;
  units: Unit[];
};

export default function InventoryUnitSummary({ groups }: { groups: UnitGroup[] }) {
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);
  const businessCategory = useAuthStore((state) => state.businessCategory);
  if (businessCategory !== "HYPERMARKET" || groups.length === 0) return null;

  return (
    <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[#0d254b]">Individual Units</h3>
      {groups.map((group, groupIndex) => (
        <div key={`${group.itemName}-${groupIndex}`} className="overflow-hidden rounded-md border border-slate-200">
          <div className="bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            {group.itemName} · {group.units.length} unit{group.units.length === 1 ? "" : "s"}
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="text-left text-slate-500">
                <tr>
                  <th className="px-3 py-2">Serial</th>
                  <th className="px-3 py-2">IMEI1</th>
                  <th className="px-3 py-2">IMEI2</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Role / Custody</th>
                  <th className="px-3 py-2">Service Case</th>
                  <th className="px-3 py-2">Replacement Date</th>
                  <th className="px-3 py-2">Customer Warranty</th>
                  <th className="px-3 py-2 print:hidden">Details</th>
                </tr>
              </thead>
              <tbody>
                {group.units.map((unit) => (
                  <tr key={unit.id} className="border-t border-slate-100">
                    <td className="px-3 py-2">{unit.serial_number || "—"}</td>
                    <td className="px-3 py-2">{unit.imei1 || "—"}</td>
                    <td className="px-3 py-2">{unit.imei2 || "—"}</td>
                    <td className="px-3 py-2 capitalize">{unit.status}</td>
                    <td className="px-3 py-2">{[unit.lineage_role, unit.custody].filter(Boolean).join(" · ").replaceAll("_", " ") || "—"}</td>
                    <td className="px-3 py-2">{unit.service_case_id ? `#${unit.service_case_id}` : "—"}</td>
                    <td className="px-3 py-2">{unit.replacement_completed_at ? new Date(unit.replacement_completed_at).toLocaleDateString() : "—"}</td>
                    <td className="px-3 py-2">{unit.warranty_start || unit.warranty_end ? `${unit.warranty_start || "—"} – ${unit.warranty_end || "—"}` : "—"}</td>
                    <td className="px-3 py-2 print:hidden">
                      <button type="button" onClick={() => setSelectedUnitId(unit.id)} className="font-medium text-[#0146AD] hover:underline">
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <InventoryUnitDetailsDrawer unitId={selectedUnitId} onClose={() => setSelectedUnitId(null)} />
    </div>
  );
}
