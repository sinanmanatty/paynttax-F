import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";

export interface InventoryUnitLine {
  serial_number?: string;
  imei1?: string;
  imei2?: string;
}

interface NewInventoryUnitsModalProps {
  open: boolean;
  onClose: () => void;
  productName: string;
  /** "serial" or "imei" -- callers only open this modal for those two,
   * same is_unit_tracked() gate the backend uses (Product.tracking_mode,
   * never inferred from category/name -- see
   * services/inventory/electronicsUnitPolicyService.py). */
  trackingMode: "serial" | "imei";
  /** Purchase line qty -- exactly this many rows are shown, matching
   * the backend's enforce_units_required check (unit count must equal
   * qty, not more, not fewer). */
  requiredQty: number;
  /** Whatever this row already has saved (e.g. reopening the modal to
   * edit before submitting the Purchase) -- pre-fills up to requiredQty
   * rows, extra rows start blank. */
  existingUnits?: InventoryUnitLine[];
  onSave: (units: InventoryUnitLine[]) => void;
}

/**
 * Purely client-side collector for Phase 3B -- unlike NewBatchModal,
 * this never calls a backend service. Units are only ever submitted
 * embedded in the Purchase payload (ProductTable's onGetItems -> the
 * row's `units` field), so InventoryUnit creation stays in the exact
 * same transaction as the Purchase/PurchaseItem/StockLedger writes on
 * the backend -- see repository/inventory/purchaseRepository.py's
 * _validate_and_prepare_units / _create_units_for_purchase_item. The
 * backend re-validates count/fields/duplicates independently before
 * writing anything; this modal's own checks are a UX head start, not
 * the authority.
 */
export default function NewInventoryUnitsModal({
  open,
  onClose,
  productName,
  trackingMode,
  requiredQty,
  existingUnits,
  onSave,
}: NewInventoryUnitsModalProps) {
  const [units, setUnits] = useState<InventoryUnitLine[]>([]);
  const hasValidQuantity = Number.isInteger(requiredQty) && requiredQty > 0;

  // Reset/re-seed on open -- always exactly `requiredQty` rows, prefilled
  // from whatever was already entered for this row (if the user reopens
  // the modal before submitting), extra/short rows padded blank.
  useEffect(() => {
    if (!open) return;
    const qty = hasValidQuantity ? requiredQty : 0;
    const seed = existingUnits || [];
    setUnits(
      Array.from({ length: qty }, (_, i) => ({
        serial_number: seed[i]?.serial_number || "",
        imei1: seed[i]?.imei1 || "",
        imei2: seed[i]?.imei2 || "",
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, requiredQty, hasValidQuantity]);

  if (!open) return null;

  const updateUnit = (idx: number, field: keyof InventoryUnitLine, value: string) => {
    setUnits((prev) => prev.map((u, i) => (i === idx ? { ...u, [field]: value } : u)));
  };

  const enteredCount = units.filter((u) =>
    trackingMode === "serial" ? (u.serial_number || "").trim() : (u.imei1 || "").trim(),
  ).length;

  const handleSave = () => {
    if (!hasValidQuantity) {
      toast.error("Quantity must be a positive whole number before entering units");
      return;
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (trackingMode === "serial" && !(u.serial_number || "").trim()) {
        toast.error(`Unit ${i + 1}: Serial Number is required`);
        return;
      }
      if (trackingMode === "imei" && !(u.imei1 || "").trim()) {
        toast.error(`Unit ${i + 1}: IMEI1 is required`);
        return;
      }
      if (trackingMode === "imei" && [u.imei1, u.imei2].some((imei) => imei?.trim() && !/^\d{15}$/.test(imei.trim()))) {
        toast.error(`Unit ${i + 1}: an IMEI is exactly 15 digits`);
        return;
      }
    }

    // Within-this-entry duplicate check -- the backend re-checks across
    // the WHOLE purchase (every line, not just this one) plus against
    // existing inventory_units rows before anything is written; this is
    // only the same-row head start.
    const dupe = (values: string[]) => {
      const seen = new Set<string>();
      for (const v of values) {
        const trimmed = v.trim();
        if (!trimmed) continue;
        if (seen.has(trimmed)) return trimmed;
        seen.add(trimmed);
      }
      return null;
    };
    if (trackingMode === "serial") {
      const d = dupe(units.map((u) => u.serial_number || ""));
      if (d) return toast.error(`Duplicate Serial Number within this entry: ${d}`);
    } else {
      const duplicateImei = dupe(units.flatMap((u) => [u.imei1 || "", u.imei2 || ""]));
      if (duplicateImei) return toast.error(`Duplicate IMEI within this entry: ${duplicateImei}`);
    }

    onSave(
      units.map((u) =>
        trackingMode === "serial"
          ? { serial_number: u.serial_number?.trim() }
          : { imei1: u.imei1?.trim(), imei2: (u.imei2 || "").trim() || undefined },
      ),
    );
    onClose();
  };

  const fieldCls = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0146AD]";
  const labelCls = "mb-1 block text-xs font-medium text-gray-600";

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-2xl mx-4 rounded-lg bg-white shadow-xl overflow-hidden max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-5 py-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
              Enter Units{productName ? ` — ${productName}` : ""}
            </h2>
            <p className="text-xs text-white/80 mt-0.5">
              Tracking: {trackingMode === "imei" ? "IMEI" : "Serial Number"} · Required: {requiredQty} · Entered: {enteredCount} · Remaining: {Math.max(0, requiredQty - enteredCount)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 text-sm">
          {units.length === 0 && (
            <p className="text-gray-400 text-sm">Set quantity to a positive whole number to enter units.</p>
          )}
          {units.map((u, idx) => (
            <div key={idx} className="rounded-md border border-gray-200 p-3">
              <div className="text-xs font-semibold text-gray-500 mb-2">Unit {idx + 1}</div>
              {trackingMode === "serial" ? (
                <div>
                  <label className={labelCls}>Serial Number</label>
                  <input
                    className={fieldCls}
                    value={u.serial_number || ""}
                    onChange={(e) => updateUnit(idx, "serial_number", e.target.value)}
                    autoFocus={idx === 0}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>IMEI1</label>
                    <input
                      className={fieldCls}
                      value={u.imei1 || ""}
                      onChange={(e) => updateUnit(idx, "imei1", e.target.value)}
                      autoFocus={idx === 0}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>IMEI2 (optional)</label>
                    <input
                      className={fieldCls}
                      value={u.imei2 || ""}
                      onChange={(e) => updateUnit(idx, "imei2", e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!hasValidQuantity || units.length === 0}
            className="rounded-md bg-[#0146AD] px-5 py-2 text-sm font-medium text-white hover:bg-[#003f98] disabled:opacity-60"
          >
            Save Units
          </button>
        </div>
      </div>
    </div>
  );
}
