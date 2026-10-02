// Serial/IMEI support for StockAdjustmentPage (2026-09-29).
//
// Backend contract (schemas/inventory/stockAdjustmentSchema.py,
// repository/inventory/stockAdjustmentRepository.py::_prepare_serial_lines):
// for a product whose tracking_mode is "serial" or "imei", a quantity-only
// line is rejected.
//   effect "in"  -> `units`: exactly |qty| NEW serial/IMEI entries
//                   ({serial_number} or {imei1, imei2?}, same shape as Purchase)
//   effect "out" -> `unit_ids`: exactly |qty| existing AVAILABLE unit ids
// Quantity products send neither field (payload unchanged).
//
// Pure helpers only -- kept out of the page component so they can be unit
// tested without rendering the whole screen.
import type { InventoryUnitLine } from "../../components/Billing/NewInventoryUnitsModal";

export type SerialFields = {
  tracking_mode: string;
  effect: "in" | "out";
  qty: string;
  units: InventoryUnitLine[];
  unit_ids: number[];
};

export const isUnitTracked = (mode: string | null | undefined) =>
  ["serial", "imei"].includes(String(mode || "").trim().toLowerCase());

/** Row patch for a newly selected product: adopt its tracking mode and drop
 * any unit state left over from the previous product. */
export const serialResetForProduct = (product: { tracking_mode?: string | null } | null | undefined) => ({
  tracking_mode: String(product?.tracking_mode || "quantity"),
  units: [] as InventoryUnitLine[],
  unit_ids: [] as number[],
});

/** Row patch for an adjustment-type (direction) change: units entered for
 * "in" are meaningless for "out" and vice versa, so clear the incompatible
 * side whenever the direction actually changes. */
export const serialResetForEffect = (row: Pick<SerialFields, "effect">, nextEffect: "in" | "out") =>
  row.effect === nextEffect ? {} : { units: [] as InventoryUnitLine[], unit_ids: [] as number[] };

/** Exact-unit selections belong to one physical location. Changing that
 * location invalidates entered IN units and selected OUT unit ids. */
export const serialResetForLocationChange = (row: Pick<SerialFields, "tracking_mode">) =>
  isUnitTracked(row.tracking_mode)
    ? { units: [] as InventoryUnitLine[], unit_ids: [] as number[] }
    : {};

const unitLabel = (mode: string) => (String(mode).toLowerCase() === "imei" ? "IMEI" : "serial number");

export const serialLocationError = (
  row: Pick<SerialFields, "tracking_mode">,
  locationId: number | string | null | undefined,
): string | null =>
  isUnitTracked(row.tracking_mode) && !locationId
    ? "Select a stock location before entering or selecting serial/IMEI units."
    : null;

/** UX-level check mirroring the backend count rule. Returns an error message
 * or null. The backend stays the authority (existence, status, duplicates,
 * location). */
export const serialLineError = (row: SerialFields & { product_name?: string }): string | null => {
  if (!isUnitTracked(row.tracking_mode)) return null;
  const qty = Math.abs(Number(row.qty) || 0);
  const name = row.product_name || "This item";
  if (!Number.isInteger(qty) || qty <= 0) {
    return `${name}: quantity must be a whole number for a ${unitLabel(row.tracking_mode)}-tracked product.`;
  }
  if (row.effect === "in") {
    const entered = (row.units || []).length;
    if (entered !== qty) {
      return `${name}: enter ${qty} ${unitLabel(row.tracking_mode)} unit(s) for quantity ${qty} (${entered} entered).`;
    }
  } else {
    const selected = (row.unit_ids || []).length;
    if (selected !== qty) {
      return `${name}: select ${qty} available unit(s) for quantity ${qty} (${selected} selected).`;
    }
  }
  return null;
};

/** Extra payload fields for one line: `units` for a tracked "in" line,
 * `unit_ids` for a tracked "out" line, nothing for quantity products. */
export const serialPayloadFields = (row: SerialFields): { units?: InventoryUnitLine[]; unit_ids?: number[] } => {
  if (!isUnitTracked(row.tracking_mode)) return {};
  if (row.effect === "in") {
    return {
      units: (row.units || []).map((u) => {
        const out: InventoryUnitLine = {};
        if (u.serial_number?.trim()) out.serial_number = u.serial_number.trim();
        if (u.imei1?.trim()) out.imei1 = u.imei1.trim();
        if (u.imei2?.trim()) out.imei2 = u.imei2.trim();
        return out;
      }),
    };
  }
  return { unit_ids: [...(row.unit_ids || [])] };
};

/** Message for a failed save -- backend 400/409 detail passed through as-is. */
export const saveErrorMessage = (error: unknown): string =>
  (error as { response?: { data?: { detail?: string } } } | null)?.response?.data?.detail ||
  "Failed to record adjustment";
