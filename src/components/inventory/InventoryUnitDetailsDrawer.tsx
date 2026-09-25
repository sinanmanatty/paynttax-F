import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  getInventoryUnit,
  getInventoryUnitReplacementLineage,
  type InventoryUnitDetail,
  type InventoryUnitReplacementLineage,
} from "../../services/inventory/inventoryUnitService";
import InventoryUnitServiceCaseDrawer from "./InventoryUnitServiceCaseDrawer";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Props = {
  unitId: number | null;
  onClose: () => void;
};

const value = (input: unknown) => (input === null || input === undefined || input === "" ? "—" : String(input));
const dateValue = (input: unknown) => (input ? String(input).slice(0, 10) : "—");

export default function InventoryUnitDetailsDrawer({ unitId, onClose }: Props) {
  const [unit, setUnit] = useState<InventoryUnitDetail | null>(null);
  const [lineageResult, setLineageResult] = useState<{
    unitId: number;
    data: InventoryUnitReplacementLineage | null;
    unavailable: boolean;
  } | null>(null);
  const [error, setError] = useState<{ unitId: number; message: string } | null>(null);
  const [serviceOpen, setServiceOpen] = useState(false);

  useEffect(() => {
    if (!unitId) return;
    let active = true;
    getInventoryUnit(unitId)
      .then(async (response) => {
        if (!active) return;
        const loadedUnit = response.data?.data ?? null;
        setUnit(loadedUnit);
        setError(null);
        const hasReplacementLineage = Boolean(
          loadedUnit?.replacement?.service_case_id || loadedUnit?.replacement_origin?.service_case_id,
        );
        if (!hasReplacementLineage) {
          setLineageResult({ unitId, data: null, unavailable: false });
          return;
        }
        try {
          const lineageResponse = await getInventoryUnitReplacementLineage(unitId);
          if (active) setLineageResult({ unitId, data: lineageResponse.data?.data ?? null, unavailable: false });
        } catch {
          if (active) setLineageResult({ unitId, data: null, unavailable: true });
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setUnit(null);
        setError({
          unitId,
          message: requestError?.response?.data?.detail || "Unable to load inventory unit",
        });
      });
    return () => { active = false; };
  }, [unitId]);

  if (!unitId) return null;

  const hasReplacementHistory = Boolean(
    unit?.replacement?.service_case_id || unit?.replacement_origin?.service_case_id,
  );
  const canOpenServiceCase = unit?.status?.toLowerCase() === "warranty";
  const canOpenServiceHistory = canOpenServiceCase || hasReplacementHistory;
  const currentLineageResult = lineageResult?.unitId === unitId ? lineageResult : null;
  const customerWarranty = hasReplacementHistory
    ? currentLineageResult?.data?.effective_warranty
    : unit
      ? {
          warranty_start: unit.warranty_start,
          warranty_end: unit.warranty_end,
          under_warranty: unit.under_warranty,
          eligibility_reason: unit.eligibility_reason,
        }
      : null;
  const customerWarrantyUnavailable = hasReplacementHistory && (
    !customerWarranty || currentLineageResult?.unavailable === true
  );

  const rows = unit
    ? [
        ["Product", unit.product.name],
        ["Product Code", unit.product.code],
        ["Brand", unit.product.brand],
        ["Model", unit.product.model],
        ["Tracking Mode", unit.product.tracking_mode],
        ["IMEI1", unit.imei1],
        ["IMEI2", unit.imei2],
        ["Serial", unit.serial_number],
        ["Status", unit.status],
        ["Purchase", unit.purchase?.purchase_no],
        ["Supplier", unit.purchase?.supplier_name],
        ["Purchase Date", dateValue(unit.purchase?.purchase_date || unit.purchase_date)],
        ["Location", unit.location?.name],
        ["Customer Warranty Start", customerWarrantyUnavailable ? "Unavailable" : dateValue(customerWarranty?.warranty_start)],
        ["Customer Warranty End", customerWarrantyUnavailable ? "Unavailable" : dateValue(customerWarranty?.warranty_end)],
        ["Customer Warranty Eligibility", customerWarrantyUnavailable ? "Unavailable" : customerWarranty?.under_warranty ? "Under Warranty" : customerWarranty?.eligibility_reason?.replaceAll("_", " ")],
        ...(hasReplacementHistory ? [
          ["Purchase/Supplier Warranty Start", dateValue(unit.warranty_start)],
          ["Purchase/Supplier Warranty End", dateValue(unit.warranty_end)],
        ] : []),
        ["Sale", unit.sale ? `${unit.sale.invoice_no} · ${unit.sale.customer_name || "Customer not named"}` : "—"],
        ["Replacement Case", unit.replacement?.service_case_id || unit.replacement_origin?.service_case_id],
        ["Replacement Device", unit.replacement?.unit ? (unit.replacement.unit.imei1 || unit.replacement.unit.serial_number || `Unit #${unit.replacement.unit.id}`) : null],
        ["Original Device", unit.replacement_origin?.original_unit_id],
        ...(unit.supplier_return ? [
          ["Supplier Return", unit.supplier_return.return_no],
          ["Supplier Return Date", dateValue(unit.supplier_return.return_date)],
          ["Returned To Supplier", unit.supplier_return.supplier_name],
        ] : []),
        ["Historical Replacement Warranty Snapshot", unit.replacement || unit.replacement_origin ? `${dateValue(unit.replacement?.warranty_start || unit.replacement_origin?.warranty_start)} – ${dateValue(unit.replacement?.warranty_end || unit.replacement_origin?.warranty_end)}` : null],
      ]
    : [];

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex justify-end bg-black/30" role="dialog" aria-modal="true">
      <div className="h-full w-full max-w-lg overflow-y-auto bg-white shadow-xl">
        <div className="sticky top-0 flex items-center justify-between bg-[#0146AD] px-5 py-4 text-white">
          <div>
            <h2 className="font-semibold">Inventory Unit Details</h2>
            <p className="text-xs text-white/75">Read-only physical unit identity</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close unit details" className="rounded p-1 hover:bg-white/15">
            <X size={18} />
          </button>
        </div>

        <div className="p-5">
          {unit?.id !== unitId && error?.unitId !== unitId && <p className="text-sm text-slate-500">Loading unit details...</p>}
          {error?.unitId === unitId && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
          {unit?.id === unitId && (
            <>
            <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {rows.map(([label, rowValue]) => (
                <div key={label} className="grid grid-cols-[150px_1fr] gap-3 px-4 py-3 text-sm">
                  <dt className="font-medium text-slate-600">{label}</dt>
                  <dd className="break-words text-slate-900">{value(rowValue)}</dd>
                </div>
              ))}
            </dl>
            {canOpenServiceHistory && <button type="button" onClick={() => setServiceOpen(true)} className="mt-4 rounded bg-[#0146AD] px-4 py-2 text-sm font-medium text-white">{hasReplacementHistory ? "Service / Replacement History" : "Warranty / Service Case"}</button>}
            </>
          )}
        </div>
      </div>
      {serviceOpen && unit?.id === unitId && <InventoryUnitServiceCaseDrawer unit={unit} onClose={() => setServiceOpen(false)} />}
    </div>
  );
}
