import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  getInventoryUnit,
  getInventoryUnitReplacementLineage,
  type InventoryUnitDetail,
  type InventoryUnitReplacementLineage,
} from "../../services/inventory/inventoryUnitService";
import InventoryUnitServiceCaseDrawer from "./InventoryUnitServiceCaseDrawer";
import { readWithRetry } from "../../utils/readRetry";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Props = {
  unitId: number | null;
  onClose: () => void;
  repairJobs?: boolean;
  /** A job is still open on this unit: it must stay reachable whatever the unit's status is now. */
  hasOpenJob?: boolean;
  /** The unit changed (moved back to stock): the list behind should reload. */
  onChanged?: () => void;
};

const value = (input: unknown) => (input === null || input === undefined || input === "" ? "—" : String(input));
const dateValue = (input: unknown) => (input ? String(input).slice(0, 10) : "—");

export default function InventoryUnitDetailsDrawer({ unitId, onClose, repairJobs = false, hasOpenJob = false, onChanged }: Props) {
  const [unit, setUnit] = useState<InventoryUnitDetail | null>(null);
  const [lineageResult, setLineageResult] = useState<{
    unitId: number;
    data: InventoryUnitReplacementLineage | null;
    unavailable: boolean;
  } | null>(null);
  const [error, setError] = useState<{ unitId: number; message: string } | null>(null);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const requestRef = useRef(0);
  const navigate = useNavigate();

  const loadUnit = useCallback(async () => {
    if (!unitId) return;
    const requestId = ++requestRef.current;
    setUnit(null);
    setLineageResult(null);
    setError(null);
    setLoading(true);
    try {
      const response = await readWithRetry(() => getInventoryUnit(unitId));
      if (requestRef.current !== requestId) return;
        const loadedUnit = response.data?.data ?? null;
        setUnit(loadedUnit);
        const hasReplacementLineage = Boolean(
          loadedUnit?.replacement?.service_case_id || loadedUnit?.replacement_origin?.service_case_id,
        );
        if (!hasReplacementLineage) {
          setLineageResult({ unitId, data: null, unavailable: false });
          return;
        }
        try {
          const lineageResponse = await readWithRetry(() => getInventoryUnitReplacementLineage(unitId));
          if (requestRef.current === requestId) setLineageResult({ unitId, data: lineageResponse.data?.data ?? null, unavailable: false });
        } catch {
          if (requestRef.current === requestId) setLineageResult({ unitId, data: null, unavailable: true });
        }
    } catch (requestError: unknown) {
      if (requestRef.current === requestId) {
        const responseError = requestError as { response?: { data?: { detail?: string } } };
        setError({
          unitId,
          message: responseError.response?.data?.detail || "Unable to load inventory unit",
        });
      }
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, [unitId]);

  useEffect(() => {
    void loadUnit();
    return () => { requestRef.current += 1; };
  }, [loadUnit]);

  useEffect(() => {
    setServiceOpen(false);
  }, [unitId]);

  if (!unitId) return null;

  const hasReplacementHistory = Boolean(
    unit?.replacement?.service_case_id || unit?.replacement_origin?.service_case_id,
  );
  const repairable = repairJobs && unit?.status?.toLowerCase() === "sold";
  const canOpenServiceCase = repairable || ["warranty", "damaged"].includes(
    unit?.status?.toLowerCase() || "",
  );
  const canOpenServiceHistory = canOpenServiceCase || hasReplacementHistory || hasOpenJob;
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
        ["Custody", unit.custody?.replaceAll("_", " ")],
        ["Sellability", unit.sellable ? "SELLABLE" : "NOT SELLABLE"],
        ["Purchase", unit.purchase?.purchase_no],
        ["Supplier", unit.purchase?.supplier_name],
        ["Purchase Date", dateValue(unit.purchase?.purchase_date || unit.purchase_date)],
        ["Inbound Source", unit.opening_stock ? `Opening Stock #${unit.opening_stock.id}` : unit.purchase ? "Purchase" : "—"],
        ["Opening Stock Date", unit.opening_stock ? dateValue(unit.opening_stock.created_at) : null],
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
        ["Post-Replacement Disposition", unit.post_replacement_disposition?.disposition_type?.replaceAll("_", " ")],
        ["Disposition / QC Status", unit.post_replacement_disposition?.state?.replaceAll("_", " ")],
        ["Resale Classification", unit.post_replacement_disposition?.resale_classification?.replaceAll("_", " ")],
        ["Supplier Warranty Outcome", unit.post_replacement_disposition?.supplier_outcome?.replaceAll("_", " ")],
        ["Final Resale Eligibility", unit.post_replacement_disposition ? (unit.post_replacement_disposition.resale_eligible ? "ELIGIBLE" : "NOT ELIGIBLE") : null],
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
          {loading && <p className="text-sm text-slate-500">Loading unit details...</p>}
          {error?.unitId === unitId && <div className="flex items-center justify-between gap-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700"><span>{error.message}</span><button type="button" onClick={() => void loadUnit()} className="font-medium underline">Retry</button></div>}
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
            {unit.purchase && !unit.supplier_return && ["available", "damaged", "warranty"].includes(unit.status) && <button type="button" onClick={() => navigate("/inventory/purchase-return", { state: { source: "purchase-report-return", purchaseId: unit.purchase?.id, unitId: unit.id } })} className="mr-2 mt-4 rounded border border-[#0146AD] px-4 py-2 text-sm font-medium text-[#0146AD]">Return to Supplier</button>}
            {canOpenServiceHistory && <button type="button" onClick={() => setServiceOpen(true)} className="mt-4 rounded bg-[#0146AD] px-4 py-2 text-sm font-medium text-white">{hasReplacementHistory ? "Service / Replacement History" : repairable ? "Repair Job" : "Warranty / Service Case"}</button>}
            </>
          )}
        </div>
      </div>
      {serviceOpen && unit?.id === unitId && <InventoryUnitServiceCaseDrawer unit={unit} repairJobs={repairJobs} onClose={() => setServiceOpen(false)} onRestocked={() => { setServiceOpen(false); void loadUnit(); onChanged?.(); }} />}
    </div>
  );
}
