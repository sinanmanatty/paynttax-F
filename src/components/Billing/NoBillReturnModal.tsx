import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { X, Search, Loader2 } from "lucide-react";
import {
  lookupSalesReturnUnitByIdentifier,
  createNoBillSalesReturn,
} from "../../services/billing/salesReturnService";
import { getEmployeeSelection } from "../../services/creations/employeeService";
import type { InventoryUnitDetail } from "../../services/inventory/inventoryUnitService";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { parseStoredLocal } from "../../utils/localDate";

interface NoBillReturnModalProps {
  open: boolean;
  onClose: () => void;
  refundMethod?: "CREDIT_NOTE";
  /** The page's employee and stock location, when already chosen there. */
  employeeId?: number | string | null;
  stockLocationId?: number | string | null;
  /** Called after a return is successfully created, with its return_no. */
  onCreated?: (returnNo: string) => void;
}

const apiErrorDetail = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || fallback;

/**
 * Phase 3E.2 PART 6 -- "Return by IMEI / Serial" entry point. A small,
 * dedicated, two-step UI: SEARCH an exact identifier (GET /sales-return/
 * lookup-by-unit, PART 2 -- lookup only, creates nothing), then, only on
 * a successful eligible lookup, "Create Return" (POST /sales-return/
 * no-bill, PART 3). Every eligibility check (unknown identifier, wrong
 * tenant, wrong status, no valid sale relationship) is enforced
 * server-side -- lookupSalesReturnUnitByIdentifier() either returns the
 * unit (eligible) or throws with a human-readable reason in
 * error.response.data.detail (ineligible), so this component never
 * decides eligibility itself; it only decides whether to show the unit
 * card or the reason text.
 *
 * Deliberately does not build warranty/service screens (PART 6: "Do not
 * build warranty/service screens in this phase") -- a successful return
 * here only transitions the unit SOLD -> RETURNED, exactly like the
 * with-bill flow; disposition (inspection) happens separately via the
 * Sales Return report's inspection action (PART 7).
 */
export default function NoBillReturnModal({ open, onClose, refundMethod = "CREDIT_NOTE", onCreated, employeeId, stockLocationId }: NoBillReturnModalProps) {
  const [identifier, setIdentifier] = useState("");
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [unit, setUnit] = useState<InventoryUnitDetail | null>(null);
  const [errorReason, setErrorReason] = useState<string | null>(null);

  const [employees, setEmployees] = useState<{ id: number; name: string }[]>([]);
  const [employee, setEmployee] = useState("");

  // A return needs the employee who takes it: only those this login may act as.
  useEffect(() => {
    if (!open) return;
    let live = true;
    Promise.resolve(getEmployeeSelection())
      .then((res) => {
        if (!live) return;
        const data = res?.data?.data ?? {};
        const rows: { id: number; name: string }[] = Array.isArray(data.employees) ? data.employees : [];
        setEmployees(rows);
        const preferred = Number(employeeId) || Number(data.employee_id) || (rows.length === 1 ? rows[0].id : 0);
        setEmployee(rows.some((row) => row.id === preferred) ? String(preferred) : "");
      })
      .catch(() => { if (live) setEmployees([]); });
    return () => { live = false; };
  }, [open, employeeId]);

  const sale = unit?.sale;
  const eligible = !!unit && unit.sale_availability === "linked";
  const walkIn = !!sale && !sale.customer_id;

  const reset = () => {
    setIdentifier("");
    setUnit(null);
    setErrorReason(null);
    setSearching(false);
    setCreating(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSearch = async () => {
    const value = identifier.trim();
    if (!value) {
      toast.error("Enter an IMEI or serial number");
      return;
    }
    setSearching(true);
    setUnit(null);
    setErrorReason(null);
    try {
      const res = await lookupSalesReturnUnitByIdentifier(value);
      setUnit((res?.data?.data as InventoryUnitDetail) ?? null);
    } catch (error: unknown) {
      setErrorReason(apiErrorDetail(error, "Unit not found or not eligible for return."));
    } finally {
      setSearching(false);
    }
  };

  const handleCreate = async () => {
    if (!unit) return;
    if (employees.length > 0 && !employee) {
      toast.error("Select the employee taking the return");
      return;
    }
    setCreating(true);
    try {
      const res = await createNoBillSalesReturn({
        identifier: identifier.trim(),
        // A walk-in buyer has no account to credit, so the money goes back in cash.
        refund_method: walkIn ? "CASH" : refundMethod,
        ...(employee ? { employee_id: Number(employee) } : {}),
        ...(Number(stockLocationId) ? { stock_location_id: Number(stockLocationId) } : {}),
      });
      const returnNo: string | undefined = res?.data?.data?.return_no;
      toast.success(returnNo ? `Sales Return ${returnNo} created` : "Sales Return created");
      onCreated?.(returnNo || "");
      handleClose();
    } catch (error: unknown) {
      toast.error(apiErrorDetail(error, "Failed to create return"));
    } finally {
      setCreating(false);
    }
  };

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-xl mx-4 rounded-lg bg-white shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-5 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
            Return by IMEI / Serial
          </h2>
          <button
            onClick={handleClose}
            className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X size={14} />
          </button>
        </div>

        <div className="px-5 pt-4">
          {employees.length > 0 && (
            <label className="mb-3 block text-xs font-medium text-gray-500">
              Employee
              <select aria-label="Employee" value={employee} onChange={(e) => setEmployee(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#0146AD]">
                <option value="">Select employee</option>
                {employees.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </select>
            </label>
          )}
          <label className="text-xs font-medium text-gray-500">IMEI1 / IMEI2 / Serial Number</label>
          <div className="mt-1 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
              <input
                className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-2 text-sm outline-none focus:border-[#0146AD]"
                placeholder="Scan or type the exact IMEI / serial number"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setUnit(null);
                  setErrorReason(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSearch();
                }}
                autoFocus
              />
            </div>
            <button
              type="button"
              onClick={handleSearch}
              disabled={searching || !identifier.trim()}
              className="flex items-center gap-1.5 rounded-md bg-[#0146AD] px-4 py-2 text-sm font-medium text-white hover:bg-[#003f98] disabled:opacity-60"
            >
              {searching && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Search
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-sm">
          {errorReason && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-red-700">
              {errorReason}
            </div>
          )}

          {unit && (
            <div className="rounded-md border border-[#0146AD]/30 bg-blue-50/60 p-4 space-y-3">
              <div>
                <div className="text-xs uppercase tracking-wide text-gray-500">Product</div>
                <div className="font-medium text-gray-800">
                  {unit.product.name}
                  {unit.product.code ? ` (${unit.product.code})` : ""}
                </div>
                {(unit.product.brand || unit.product.model || unit.product.model_number) && (
                  <div className="text-xs text-gray-500 mt-0.5">
                    {[unit.product.brand, unit.product.model, unit.product.model_number]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {unit.serial_number && (
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">Serial Number</div>
                    <div className="text-gray-800">{unit.serial_number}</div>
                  </div>
                )}
                {unit.imei1 && (
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">IMEI1</div>
                    <div className="text-gray-800">{unit.imei1}</div>
                  </div>
                )}
                {unit.imei2 && (
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">IMEI2</div>
                    <div className="text-gray-800">{unit.imei2}</div>
                  </div>
                )}
                <div>
                  <div className="text-xs uppercase tracking-wide text-gray-500">Status</div>
                  <div className="text-gray-800 uppercase">{unit.status}</div>
                </div>
                {(unit.warranty_start || unit.warranty_end) && (
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">Warranty</div>
                    <div className="text-gray-800">
                      {unit.warranty_start || "—"} to {unit.warranty_end || "—"}
                    </div>
                  </div>
                )}
              </div>

              {sale && (
                <div className="border-t border-[#0146AD]/20 pt-3 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">Customer</div>
                    <div className="text-gray-800">{sale.customer_name || "—"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">Original Invoice</div>
                    <div className="text-gray-800">{sale.invoice_no}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">Sale Date</div>
                    <div className="text-gray-800">
                      {parseStoredLocal(sale.invoice_date)?.toLocaleDateString() ?? "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs uppercase tracking-wide text-gray-500">Sale Rate</div>
                    <div className="text-gray-800">{sale.rate}</div>
                  </div>
                </div>
              )}

              {eligible && walkIn && (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                  Cash Sale: the refund is paid back in cash.
                </div>
              )}

              {!eligible && (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                  This unit has no valid original sale record and cannot be returned without a bill.
                </div>
              )}
            </div>
          )}

          {!unit && !errorReason && !searching && (
            <p className="text-gray-400 text-sm">
              Enter the exact IMEI or serial number printed on the unit, then Search.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={!eligible || creating}
            className="flex items-center gap-1.5 rounded-md bg-[#0146AD] px-5 py-2 text-sm font-medium text-white hover:bg-[#003f98] disabled:opacity-60"
          >
            {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Create Return
          </button>
        </div>
      </div>
    </div>
  );
}
