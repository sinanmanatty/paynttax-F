import type { InventoryUnitReplacementLineage, InventoryUnitSummary } from "../../services/inventory/inventoryUnitService";

type Props = { lineage: InventoryUnitReplacementLineage | null };
const date = (value?: string | null) => value ? value.slice(0, 10) : "—";
const identity = (unit?: InventoryUnitSummary | null) =>
  unit ? unit.imei1 || unit.serial_number || `Unit #${unit.id}` : "—";
const label = (value?: string | null) => value ? value.replaceAll("_", " ") : "—";

export default function ReplacementLineageTimeline({ lineage }: Props) {
  if (!lineage) return <p className="text-xs text-slate-500">Loading replacement lineage...</p>;
  return (
    <section className="space-y-3 rounded-lg border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Replacement Chain / Warranty Lineage</h3>
        <span className="rounded bg-slate-100 px-2 py-1 text-xs">{lineage.traversal_hops} hop(s)</span>
      </div>
      <div className="grid gap-2 text-xs sm:grid-cols-2">
        <p><b>Physical root:</b> {identity(lineage.physical_root_unit)}</p>
        <p><b>Customer claim root:</b> {identity(lineage.customer_claim_root_unit)}</p>
        <p><b>Customer:</b> {lineage.source_invoice_item?.customer_name || "—"}</p>
        <p><b>Claim invoice:</b> {lineage.source_invoice_item?.invoice_no || "—"}</p>
        <p><b>Current assigned:</b> {identity(lineage.current_assigned_unit)}</p>
        <p><b>Customer-held:</b> {identity(lineage.current_customer_held_unit)}</p>
        <p><b>Custody:</b> {label(lineage.current_custody)}</p>
        <p><b>Actionable:</b> {identity(lineage.current_actionable_unit)}</p>
        <p className="sm:col-span-2"><b>Effective warranty:</b> {date(lineage.effective_warranty.warranty_start)} – {date(lineage.effective_warranty.warranty_end)}</p>
      </div>
      {lineage.blocked_reason && <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">Replacement unavailable: {label(lineage.blocked_reason)}</p>}
      {lineage.hops.length === 0 ? <p className="text-xs text-slate-500">No replacement hops.</p> : (
        <ol className="space-y-3 border-l-2 border-[#0146AD]/25 pl-4">
          {lineage.hops.map((hop, index) => (
            <li key={hop.service_case_id} className="relative rounded bg-slate-50 p-3 text-xs">
              <span className="absolute -left-[23px] top-3 h-3 w-3 rounded-full bg-[#0146AD]" />
              <p className="font-semibold">Hop {index + 1} · Service Case #{hop.service_case_id}</p>
              <p>{identity(hop.source_unit)} to {identity(hop.replacement_unit)}</p>
              <p>Issued {date(hop.completed_at)} · {label(hop.replacement_unit.status)}</p>
              <p>Customer warranty: {date(hop.effective_warranty_start)} – {date(hop.effective_warranty_end)}</p>
              {hop.replacement_returns.map((entry) => (
                <p key={entry.id} className="mt-1 rounded bg-white p-2">Replacement Return #{entry.id}: {label(entry.status)}{entry.resolution ? ` · ${label(entry.resolution)}` : ""}</p>
              ))}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
