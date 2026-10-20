import { Minus, Plus, Trash2, User } from "lucide-react";
import { useAuthStore } from "../../../store/authStore";
import type { CartLine, OrderType } from "../../../store/posOrderStore";
import { calcPreviewSalesInvoice, calcPreviewSalesLine } from "../../../utils/marginPreview";
import type { OfferPreview, CartPromotionPreview } from "../../../services/billing/offerResolutionService";
import POSOfferPopover from "../POSOfferPopover";
import { offersForProduct } from "../../Billing/productOfferMatches";

type Props = {
  cart: CartLine[];
  pricingCart?: Parameters<typeof calcPreviewSalesInvoice>[0];
  cartPromotionPreviews?: CartPromotionPreview[];
  declinedOfferCampaignIds?: number[];
  onToggleCartPromotion?: (id: number, apply: boolean) => void;
  orderTypes: OrderType[];
  activeOrderType: OrderType | null;
  onOrderTypeChange: (orderType: OrderType) => void;
  onUpdateQty: (lineKey: string, delta: number) => void;
  onRemoveLine: (lineKey: string) => void;
  discountAmount: number;
  onDiscountClick: () => void;
  // Split-tender toggle now lives here (same row as Total, 2026-09-03) --
  // state itself is owned by RestaurantCafePOS.tsx and also read by
  // ActionControls.tsx to switch the payment section into per-method
  // amount rows.
  splitMode: boolean;
  onToggleSplit: () => void;
  // Customer picker (2026-09-03) -- previously only settable via the New
  // Order modal at order start, with no visible/changeable trace on the
  // cart itself afterward. orderMeta.customerId/customerName already
  // existed (Due/Credit validation in RestaurantCafePOS depends on it);
  // this surfaces it as a tap target (avatar + name), matching the
  // Customer button pattern from pos.tsx/POSSidebar.tsx -- the actual
  // picker (search existing + "+ New Customer") is CustomerModal, opened
  // by the parent, same as that screen.
  customerName: string | null;
  onCustomerClick: () => void;
  // Live line_status per KOTItem id (KOT status polling, see
  // RestaurantCafePOS.tsx) -- keyed by CartLine.kot_item_id, only present
  // once a line has been sent (markCartSentToKot filled kot_item_id in).
  itemStatusById: Record<number, string>;
  // Display-only Offer Campaigns preview, keyed by product_id -- see
  // useOfferPreviews.ts. Backend remains sole authority at
  // create_kot/create_invoice time.
  offerPreviews?: Record<number, OfferPreview>;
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
  pricingCart,
  cartPromotionPreviews = [],
  declinedOfferCampaignIds = [],
  onToggleCartPromotion,
  orderTypes,
  activeOrderType,
  onOrderTypeChange,
  onUpdateQty,
  onRemoveLine,
  discountAmount,
  onDiscountClick,
  splitMode,
  onToggleSplit,
  customerName,
  onCustomerClick,
  itemStatusById,
  offerPreviews,
}: Props) {
  const isWaiter = useAuthStore((state) => state.staffRole === "waiter");
  const rows = cart.map((line) =>
    calcPreviewSalesLine(line, "exclusive"),
  );
  // Invoice discount is allocated to the lines before tax (shared rule).
  const totals = calcPreviewSalesInvoice(pricingCart ?? cart, "exclusive", discountAmount).totals;

  return (
    <aside className="flex min-h-0 w-[640px] flex-1 flex-col border-l border-[#E0E0E0] bg-white">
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
              className={`h-11 flex-1 rounded-md text-xs font-bold tracking-wide transition active:scale-95 ${
                isActive
                  ? `${slot.activeClass} text-white`
                  : match
                    ? "bg-slate-100 text-slate-600 hover:bg-slate-200 active:bg-slate-300"
                    : "cursor-not-allowed bg-slate-50 text-slate-300"
              }`}
            >
              {slot.label}
            </button>
          );
        })}
      </div>

      {/* Customer -- avatar + name, tap to open the picker (search
          existing + "+ New Customer", CustomerModal/CustomerCreationDrawer
          owned by RestaurantCafePOS.tsx, same components pos.tsx already
          uses). No selection shows a plain "Add Customer" prompt -- the
          invoice/KOT payload still defaults to "Cash Sale" server-side
          (see CustomerSelect.tsx/pos.tsx), this is purely the on-screen
          label so the cashier isn't shown a fake customer name they never
          picked. */}
      {!isWaiter && (
        <button
          type="button"
          onClick={onCustomerClick}
          className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 text-left transition hover:bg-slate-50"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
            <User size={14} />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[#081b3f]">
            {customerName || "Add Customer"}
          </span>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            Change
          </span>
        </button>
      )}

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
              const relevantOffers = offersForProduct(cartPromotionPreviews, Number(line.product_id), line.product_name, Number(line.qty || 0));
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
                    {(() => {
                      const preview = line.product_id != null ? offerPreviews?.[line.product_id] : undefined;
                      if (!preview?.applies) return null;
                      const detailParts = [preview.campaign_name || "Offer"];
                      if (preview.offer_rate != null) {
                        detailParts.push(
                          `Normal ${preview.normal_rate.toFixed(2)} to Offer ${preview.offer_rate.toFixed(2)}`,
                          `Save ${(preview.normal_rate - preview.offer_rate).toFixed(2)}/unit`,
                        );
                      }
                      if (preview.normal_qty > 0) {
                        detailParts.push(`${preview.eligible_qty} qty offer / ${preview.normal_qty} qty normal`);
                      }
                      return (
                        <span
                          title={detailParts.join(" — ")}
                          className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800"
                        >
                          OFFER{preview.normal_qty > 0 ? ` ${preview.eligible_qty}/${line.qty}` : ""}
                        </span>
                      );
                    })()}
                    {!line.sentToKot && relevantOffers.length > 0 && (
                      <span className="ml-1 inline-block align-middle">
                        <POSOfferPopover
                          previews={relevantOffers}
                          declinedCampaignIds={declinedOfferCampaignIds}
                          onToggle={onToggleCartPromotion || (() => {})}
                          disabled={isWaiter || !onToggleCartPromotion}
                        />
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.line_key, -1)}
                        className="flex h-11 w-11 items-center justify-center rounded border border-slate-300 text-slate-600 transition hover:bg-slate-50 active:bg-slate-100"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-6 text-center font-semibold">{line.qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(line.line_key, 1)}
                        className="flex h-11 w-11 items-center justify-center rounded border border-slate-300 text-slate-600 transition hover:bg-slate-50 active:bg-slate-100"
                      >
                        <Plus size={14} />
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
                        className="flex h-11 w-11 items-center justify-center rounded text-slate-400 transition hover:bg-red-50 hover:text-red-600 active:bg-red-100"
                        title="Remove item"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-1 border-t border-slate-200 px-4 py-2 text-sm">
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
                className="min-h-[36px] rounded border border-slate-300 px-2.5 py-2 text-xs font-semibold transition hover:bg-slate-50 active:bg-slate-100"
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
        <div className="flex items-center justify-between border-t border-slate-200 pt-1.5">
          {!isWaiter ? (
            <button
              type="button"
              onClick={onToggleSplit}
              className={`min-h-[36px] rounded-full px-3.5 text-[10px] font-bold uppercase tracking-wide transition ${
                splitMode
                  ? "bg-[#6D28D9] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 active:bg-slate-300"
              }`}
            >
              Split
            </button>
          ) : (
            <span />
          )}
          <span className="flex items-baseline gap-2 text-base font-bold text-[#081b3f]">
            <span className="text-sm font-semibold text-slate-500">Total</span>
            <span>₹{totals.grand_total.toFixed(2)}</span>
          </span>
        </div>
      </div>
    </aside>
  );
}
