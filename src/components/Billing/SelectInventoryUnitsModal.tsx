import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { X, Search } from "lucide-react";
import {
  getAvailableInventoryUnits,
  getSoldInventoryUnitsForReturn,
  getInventoryUnit,
} from "../../services/inventory/inventoryUnitService";
import { backdropDismiss } from "../../utils/backdropDismiss";

export interface AvailableInventoryUnit {
  id: number;
  serial_number?: string | null;
  imei1?: string | null;
  imei2?: string | null;
  status: string;
  location_id?: number | null;
}

interface SelectInventoryUnitsModalProps {
  open: boolean;
  onClose: () => void;
  productId: number | null;
  productName: string;
  /** "serial" or "imei" -- display only (which identifier column to lead
   * with); the backend is the actual authority on which product is
   * unit-tracked at all, same convention as NewInventoryUnitsModal. */
  trackingMode: "serial" | "imei";
  /** Whatever this row already has selected (e.g. reopening a draft, or
   * editing a posted invoice's line) -- pre-checked in the list so the
   * picker reflects the row's current state rather than starting empty. */
  existingUnitIds?: number[];
  /**
   * Phase 3E.2 -- "sell" (default, unchanged Phase 3D behavior) lists
   * AVAILABLE units via GET /inventory-unit/available for a sale line.
   * "return" lists SOLD units via GET /inventory-unit/sold-for-return
   * for a Sales Return line (PART 4), optionally narrowed to
   * `invoiceItemId` when returning against a known source invoice line.
   * Every existing "sell" caller is unaffected -- this prop defaults to
   * "sell" so omitting it changes nothing.
   */
  mode?: "sell" | "return";
  /** "return" mode only -- narrows the sold-unit list to units sold on
   * this exact InvoiceItem (PART 4: "if returning from an invoice, the
   * selected unit must belong to that invoice item"). Ignored in "sell"
   * mode. */
  invoiceItemId?: number | null;
  /** Sale mode only. When enabled, list exact units from this physical
   * invoice location. A missing location fails closed and loads no units. */
  locationId?: number | null;
  requireLocationMatch?: boolean;
  onSave: (unitIds: number[]) => void;
}

/**
 * Phase 3D sale-time PICKER -- selects exact physical InventoryUnit rows
 * to sell, the mirror image of NewInventoryUnitsModal (which is an ENTRY
 * form for Purchase receiving, not a picker). This never creates a unit;
 * it only reads GET /inventory-unit/available and returns the chosen
 * ids. Quantity is DERIVED from the selection count here (select 2 units
 * -> qty becomes 2), the opposite direction from the purchase-side modal
 * (there, qty is fixed first and drives how many entry rows to show).
 *
 * This list is a UI convenience, not the authoritative availability
 * check -- a unit shown here can still be sold by someone else before
 * this invoice posts. The backend re-validates and locks
 * (repository/inventory/inventoryUnitRepository.py::lock_units_for_sale)
 * inside post_invoice() itself; a stale selection is rejected cleanly at
 * post time (HTTP 409), not silently allowed. See this codebase's
 * services/billing/invoicePostingService.py::sell_tracked_units_for_
 * invoice_items for the authoritative check.
 */
export default function SelectInventoryUnitsModal({
  open,
  onClose,
  productId,
  productName,
  trackingMode,
  existingUnitIds,
  mode = "sell",
  invoiceItemId,
  locationId,
  requireLocationMatch = false,
  onSave,
}: SelectInventoryUnitsModalProps) {
  const [units, setUnits] = useState<AvailableInventoryUnit[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open || !productId) return;
    const priorIds = existingUnitIds || [];
    setQuery("");
    if (mode === "sell" && requireLocationMatch && !locationId) {
      setSelected(new Set());
      setUnits([]);
      toast.error("Select a stock location before choosing serial/IMEI units");
      return;
    }
    setSelected(new Set(priorIds));
    setLoading(true);

    const fetchUnits =
      mode === "return"
        ? getSoldInventoryUnitsForReturn({
            product_id: productId,
            ...(invoiceItemId ? { invoice_item_id: invoiceItemId } : {}),
          })
        : getAvailableInventoryUnits({
            product_id: productId,
            ...(locationId ? { location_id: locationId } : {}),
          });

    fetchUnits
      .then(async (res) => {
        const available: AvailableInventoryUnit[] = res?.data?.data || [];
        const availableIds = new Set(available.map((u) => u.id));
        // A unit already selected on THIS line (existingUnitIds, e.g.
        // reopening a posted invoice for edit, or a return line whose
        // unit briefly fell outside the "sold"/"available" list this
        // picker just fetched) doesn't necessarily appear in that plain
        // list at read time -- fetch those specifically so the picker
        // still shows (and keeps pre-checked) whatever this line already
        // owns. update_invoice's server-side release-then-resell (see
        // repository/billing/invoiceRepository.py) is what actually
        // makes reselecting the SAME unit id work on submit for "sell";
        // for "return" the equivalent authoritative re-check happens at
        // return post time.
        const missingIds = priorIds.filter((id) => !availableIds.has(id));
        let owned: AvailableInventoryUnit[] = [];
        if (missingIds.length > 0) {
          const fetched = await Promise.all(
            missingIds.map((id) =>
              getInventoryUnit(id)
                .then((r) => r?.data?.data as AvailableInventoryUnit | undefined)
                .catch(() => undefined),
            ),
          );
          owned = fetched.filter((u): u is AvailableInventoryUnit => !!u);
        }
        const locationCompatible = (unit: AvailableInventoryUnit) =>
          mode !== "sell" ||
          !requireLocationMatch ||
          (locationId != null && unit.location_id === locationId);
        const compatibleUnits = [...owned, ...available].filter(locationCompatible);
        const compatibleIds = new Set(compatibleUnits.map((unit) => unit.id));
        setUnits(compatibleUnits);
        setSelected(new Set(priorIds.filter((id) => compatibleIds.has(id))));
      })
      .catch(() => toast.error("Failed to load available inventory units"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, productId, mode, invoiceItemId, locationId, requireLocationMatch]);

  if (!open) return null;

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered = units.filter((u) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      (u.serial_number || "").toLowerCase().includes(q) ||
      (u.imei1 || "").toLowerCase().includes(q) ||
      (u.imei2 || "").toLowerCase().includes(q)
    );
  });

  const handleSave = () => {
    if (selected.size === 0) {
      toast.error(`Select at least one unit to ${mode === "return" ? "return" : "sell"}`);
      return;
    }
    onSave(Array.from(selected));
    onClose();
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-2xl mx-4 rounded-lg bg-white shadow-xl overflow-hidden max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-5 py-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
              {mode === "return" ? "Select Units to Return" : "Select Units"}
              {productName ? ` — ${productName}` : ""}
            </h2>
            <p className="text-xs text-white/80 mt-0.5">
              Tracking: {trackingMode === "imei" ? "IMEI" : "Serial Number"} · Selected: {selected.size}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X size={14} />
          </button>
        </div>

        <div className="px-5 pt-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
            <input
              className="w-full rounded-md border border-slate-300 pl-8 pr-3 py-2 text-sm outline-none focus:border-[#0146AD]"
              placeholder="Search serial / IMEI…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-2 text-sm">
          {loading && <p className="text-gray-400 text-sm">Loading available units…</p>}
          {!loading && filtered.length === 0 && (
            <p className="text-gray-400 text-sm">
              {units.length === 0
                ? mode === "return"
                  ? "No sold units available to return for this product."
                  : "No available units for this product."
                : "No units match your search."}
            </p>
          )}
          {!loading &&
            filtered.map((u) => {
              const isChecked = selected.has(u.id);
              return (
                <label
                  key={u.id}
                  className={`flex items-center gap-3 rounded-md border p-3 cursor-pointer transition-colors ${
                    isChecked ? "border-[#0146AD] bg-blue-50" : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggle(u.id)}
                    className="h-4 w-4 accent-[#0146AD]"
                  />
                  <div className="flex-1">
                    {trackingMode === "serial" ? (
                      <div className="font-medium text-gray-800">SN: {u.serial_number || "—"}</div>
                    ) : (
                      <div className="font-medium text-gray-800">
                        IMEI1: {u.imei1 || "—"}
                        {u.imei2 ? <span className="ml-3 text-gray-500">IMEI2: {u.imei2}</span> : null}
                      </div>
                    )}
                  </div>
                  <span className="text-xs uppercase tracking-wide text-emerald-600 font-medium">
                    {u.status}
                  </span>
                </label>
              );
            })}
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
            disabled={selected.size === 0}
            className="rounded-md bg-[#0146AD] px-5 py-2 text-sm font-medium text-white hover:bg-[#003f98] disabled:opacity-60"
          >
            Select {selected.size > 0 ? `(${selected.size})` : ""}
          </button>
        </div>
      </div>
    </div>
  );
}
