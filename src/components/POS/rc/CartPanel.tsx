import { Minus, Plus, Trash2 } from "lucide-react";
import { useAuthStore } from "../../../store/authStore";
import type { CartLine, OrderType } from "../../../store/posOrderStore";
import { calcTaxLine, calcTaxTotals } from "../../../utils/taxCalculation";

type Props = {
  cart: CartLine[];
  orderTypes: OrderType[];
  activeOrderType: OrderType | null;
  onOrderTypeChange: (orderType: OrderType) => void;
  onUpdateQty: (lineKey: string, delta: number) => void;
  onRemoveLine: (lineKey: string) => void;
  discountAmount: number;
  onDiscountClick: () => void;
  // Live line_status per KOTItem id (KOT status polling, see
  // RestaurantCafePOS.tsx) -- keyed by CartLine.kot_item_id, only present
  // once a line has been sent (markCartSentToKot filled kot_item_id in).
  itemStatusById: Record<number, string>;
};

// Same 3-stage vocabulary as KDSPage.tsx / WaiterOrderScreen.tsx
// (KOTItem.line_status).
const STATUS_BADGE: Record<string, string> = {
  pending: "bg-slate-200 text-slate-600",
  in_progress: "bg-amber-200 text-amber-800",
  completed: "bg-emerald-200 text-emerald-800",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "PENDING",
  in_progress: "COOKING",
  completed: "READY",
};

// Reference design always shows these 4 order-type tabs with fixed colors,
// regardless of how many order types the tenant actually configured.
// Matched by keyword against the real OrderType rows from getOrderTypes();
// a slot with no real match renders disabled instead of being hidden, so
// the bar always looks like the mockup.
const ORDER_TYPE_SLOTS: { key: string; label: string; activeClass: string }[] = [
  { key: "dine", label: "DINE IN", activeClass: "bg-[#00695C]" },
  { key: "takeaway", label: "TAKEAWAY", activeClass: "bg-[#D97706]" },
  { key: "delivery", label: "DELIVERY", activeClass: "bg-[#2E7D32]" },
  { key: "online", label: "ONLINE", activeClass: "bg-[#0288D1]" },
];

export default function CartPanel({
  cart,
  orderTypes,
  activeOrderType,
  onOrderTypeChange,
  onUpdateQty,
  onRemoveLine,
  discountAmount,
  onDiscountClick,
  itemStatusById,
}: Props) {
  const isWaiter = useAuthStore((state) => state.staffRole === "waiter");
  const rows = cart.map((line) =>
    calcTaxLine(
      { qty: line.qty, rate: line.rate, discount_pct: line.discount_pct, tax_pct: line.tax_pct },
      "exclusive",
    ),
  );
  const totals = calcTaxTotals(rows, discountAmount);

  return (
    <aside className="flex min-h-0 w-[520px] flex-1 flex-col border-l border-[#E0E0E0] bg-white">
      <div className="flex gap-2 border-b border-slate-200 p-2">
        {ORDER_TYPE_SLOTS.map((slot) => {
          const match = orderTypes.find((ot) => ot.name.toLowerCase().includes(slot.key));
          const isActive = !!match && activeOrderType?.id === match.id;
          return (
            <button
              key={slot.key}
              type="button"
              disabled={!match}
              onClick={() => match && onOrderTypeChange(match)}
              className={`h-9 flex-1 rounded-md text-xs font-bold tracking-wide transition ${
                isActive
                  ? `${slot.activeClass} text-white`
                  : match
                    ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    : "cursor-not-allowed bg-slate-50 text-slate-300"
              }`}
            >
              {slot.label}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase text-slate-500">
              <th className="px-4 py-2">Item</th>
              <th className="px-2 py-2 text-center">Qty</th>
              <th className="px-4 py-2 text-right">Total</th>
              <th className="w-8 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {cart.map((line, i) => {
              const row = rows[i];
              return (
                <tr key={line.line_key} className="border-b border-slate-100">
                  <td className="px-4 py-2 text-[#081b3f]">
                    {line.product_name}
                    {line.sentToKot && (
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          (line.kot_item_id != null && STATUS_BADGE[itemStatusById[line.kot_item_id]]) ||
                          "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {(line.kot_item_id != null && STATUS_LABEL[itemStatusById[line.kot_item_id]]) || "SENT"}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.line_key, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 text-slate-600 hover:bg-slate-50"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-6 text-center font-semibold">{line.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.line_key, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 text-slate-600 hover:bg-slate-50"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right font-semibold text-[#081b3f]">
                    ₹{row.total.toFixed(2)}
                  </td>
                  <td className="px-2 py-2 text-center">
                    {/* Remove whole line -- only for items not yet fired to
                        the kitchen. A sentToKot line can't be silently
                        dropped from the cart view: it's already on a real
                        KOT server-side, so hiding it here would desync the
                        screen from what the kitchen actually has. Cancel
                        the KOT (KotListPage) to undo a sent item instead. */}
                    {!line.sentToKot && (
                      <button
                        type="button"
                        onClick={() => onRemoveLine(line.line_key)}
                        className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove item"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-1.5 border-t border-slate-200 px-4 py-3 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Subtotal</span>
          <span>₹{totals.sub_total.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span className="flex items-center gap-2">
            Discount
            {/* Manual discount is settlement-adjacent -- hidden for waiter
                (same "block discount" spec as Settle Bill/Payment Method
                in ActionControls.tsx). Backend has no separate discount
                endpoint to gate: it travels inside the Invoice payload,
                already blocked by no_waiter_kitchen on create_invoice_handler. */}
            {!isWaiter && (
              <button
                type="button"
                onClick={onDiscountClick}
                className="rounded border border-slate-300 px-1.5 text-xs font-semibold hover:bg-slate-50"
              >
                + ADD
              </button>
            )}
          </span>
          <span>₹{totals.discount_amount.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Tax</span>
          <span>₹{totals.tax_amount.toFixed(2)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-bold text-[#081b3f]">
          <span>Total</span>
          <span>₹{totals.grand_total.toFixed(2)}</span>
        </div>
      </div>
    </aside>
  );
}
