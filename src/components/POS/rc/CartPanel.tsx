import { addonsOf, nestCart } from "../../../utils/cartAddons";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Armchair, ChevronDown, ChevronUp, Flame, MessageSquarePlus, MessageSquareText, Minus, Plus, Trash2, User } from "lucide-react";
import { useAuthStore } from "../../../store/authStore";
import type { CartLine, OrderType } from "../../../store/posOrderStore";
import { calcPreviewSalesInvoice, calcPreviewSalesLine } from "../../../utils/marginPreview";
import type { OfferPreview, CartPromotionPreview } from "../../../services/billing/offerResolutionService";
import POSOfferPopover from "../POSOfferPopover";
import { offersForProduct } from "../../Billing/productOfferMatches";
import type { LoadStatus } from "../../../utils/loadStatus";
import { refireBadge, type KotRefire } from "../../../utils/kotRefire";
// @ts-expect-error POS UOM selector is JavaScript; callback is typed at this boundary.
import PosSalesUnitSelector from "./PosSalesUnitSelector";
// @ts-expect-error POS batch allocator is JavaScript; callback is typed here.
import PosBatchAllocator from "./PosBatchAllocator";
import { currencySign, formatMoney } from "../../../utils/currency";
import { v2ChargeLines } from "../../../pages/billing/posChargesGuards";

type Props = {
  cart: CartLine[];
  pricingCart?: Parameters<typeof calcPreviewSalesInvoice>[0];
  cartPromotionPreviews?: CartPromotionPreview[];
  declinedOfferCampaignIds?: number[];
  onToggleCartPromotion?: (id: number, apply: boolean) => void;
  orderTypes: OrderType[];
  // Order types load on their own request: while it is pending the tabs show a
  // loading state, and a failed request shows an error + Retry instead of
  // looking like "no order types configured".
  orderTypesStatus?: LoadStatus;
  onRetryOrderTypes?: () => void;
  activeOrderType: OrderType | null;
  onOrderTypeChange: (orderType: OrderType) => void;
  /** Dine-in table of this order. name null = not chosen yet; no onPick = already in the kitchen (use Transfer). */
  table?: { name: string | null; onPick?: () => void };
  onUpdateQty: (lineKey: string, delta: number) => void;
  onSaleUnitChange?: (lineKey: string, unitId: number, unitName: string, content: string, rate?: number, factor?: number) => void;
  onBatchAllocationsChange?: (lineKey: string, allocations: Array<{ batch_id: number; base_qty: string }>) => void;
  billQtyByKotItem?: Record<number, string>;
  onBillQtyChange?: (kotItemId: number, qty: string) => void;
  onRemoveLine: (lineKey: string) => void;
  /** Kitchen note for one unsent item ("Cold"). Omit to hide the note control. */
  onLineNoteChange?: (lineKey: string, note: string) => void;
  /** Optional paid add-ons support: check if a product offers add-ons and open the picker for an unsent line. */
  hasAddons?: (productId: number | null | undefined) => boolean;
  onOpenAddons?: (line: CartLine) => void;
  discountAmount: number;
  onDiscountClick: () => void;
  // Split-tender toggle now lives here (same row as Total, 2026-09-03) --
  // state itself is owned by RestaurantCafePOS.tsx and also read by
  // ActionControls.tsx to switch the payment section into per-method
  // amount rows.
  splitMode: boolean;
  onToggleSplit: () => void;
  // The Total and Split live in the payment footer instead (ActionControls): leave this row out.
  totalInFooter?: boolean;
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
  additionalChargesSlot?: React.ReactNode;
  v2Charges?: { id: number; name: string; amount: string; tax_exempt?: boolean; tax_rate?: string | null; tax_inclusive?: boolean | null; status: string; billed?: boolean }[];
  canVoidItem?: boolean;
  onVoidSentItem?: (line: CartLine) => void;
  /** Cook a sent dish again (managers only; leave out to hide it). */
  onRefireItem?: (line: CartLine) => void;
  refires?: KotRefire[];
  // Company Round Off for this bill (signed, 0 when the setting is off). The Total row shows the amount
  // actually payable (grand total + round off), the same figure the payment and split use.
  roundOff?: number;
};

// Same 3-stage vocabulary as KDSPage.tsx / WaiterOrderScreen.tsx
// (KOTItem.line_status), plus cancelled/void state.
const STATUS_BADGE: Record<string, string> = {
  pending: "bg-slate-200 text-slate-600",
  in_progress: "bg-amber-200 text-amber-800",
  completed: "bg-emerald-200 text-emerald-800",
  cancelled: "bg-red-100 text-red-700",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "PENDING",
  in_progress: "COOKING",
  completed: "READY",
  cancelled: "VOID",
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
  orderTypesStatus = "ready",
  onRetryOrderTypes,
  activeOrderType,
  onOrderTypeChange,
  table,
  onUpdateQty,
  onSaleUnitChange,
  onBatchAllocationsChange,
  billQtyByKotItem,
  onBillQtyChange,
  onRemoveLine,
  onLineNoteChange,
  hasAddons,
  onOpenAddons,
  discountAmount,
  onDiscountClick,
  splitMode,
  onToggleSplit,
  totalInFooter = false,
  customerName,
  onCustomerClick,
  itemStatusById,
  offerPreviews,
  additionalChargesSlot,
  v2Charges,
  canVoidItem = false,
  onVoidSentItem,
  onRefireItem,
  refires,
  roundOff = 0,
}: Props) {
  const isWaiter = useAuthStore((state) => state.staffRole === "waiter");

  const rows = cart.map((line) => calcPreviewSalesLine(line, "exclusive"));
  // Manual/legacy fee lines (isFeeLine) are shown by the charges slot, not as item rows.
  // Add-ons right under their dish, whatever order they were added in.
  const nested = nestCart(cart.filter((line) => !line.isFeeLine), (line) => line.line_key);
  const productLines = nested.map((n) => n.line);
  const addonKeys = new Set(nested.filter((n) => n.isAddon).map((n) => n.line.line_key));

  // POS V2 additional charges: server records on the active order. They are
  // billed on their own (tax per charge, no share of the header discount --
  // same rule as the backend settlement), so they are added AFTER the invoice
  // discount was allocated over the product lines. Never part of `cart`, so
  // they cannot be counted twice.
  const chargeLines = useMemo(() => v2ChargeLines(v2Charges ?? []), [v2Charges]);
  // Invoice discount is allocated to the lines before tax (shared rule).
  // With the Total in the footer, the Subtotal / Discount / Charges / Tax breakdown sits under an arrow, closed until opened.
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Sent line whose "Bill now" box the cashier opened by tapping its quantity.
  const [billQtyOpen, setBillQtyOpen] = useState<number | null>(null);
  const showDetails = !totalInFooter || detailsOpen;
  const productTotals = calcPreviewSalesInvoice(pricingCart ?? cart, "exclusive", discountAmount).totals;
  // Charges have a row of their own below: the Subtotal is the goods alone, so the rows add up to the Total.
  const goodsSubTotal = productTotals.sub_total - cart.reduce((sum, line) => sum + (line.isFeeLine ? line.qty * line.rate : 0), 0);
  const totals = useMemo(() => {
    if (chargeLines.length === 0) return productTotals;
    const ch = calcPreviewSalesInvoice(chargeLines, "exclusive", 0).totals;
    return {
      ...productTotals,
      tax_amount: productTotals.tax_amount + ch.tax_amount,
      grand_total: productTotals.grand_total + ch.grand_total,
    };
  }, [productTotals, chargeLines]);

  return (
    <aside className="flex min-h-0 w-full flex-1 flex-col border-l border-[#E0E0E0] bg-white lg:w-[440px] xl:w-[500px] 2xl:w-[560px]">
      <div
        className="flex gap-2 border-b border-slate-200 p-2"
        aria-busy={orderTypesStatus === "loading"}
        data-testid="order-type-tabs"
      >
        {ORDER_TYPE_SLOTS.map((slot) => {
          const match = orderTypes.find((ot) => ot.name.toLowerCase().includes(slot.key));
          const isActive = !!match && activeOrderType?.id === match.id;
          return (
            <button
              key={slot.key}
              type="button"
              disabled={!match}
              onClick={() => match && onOrderTypeChange(match)}
              className={`h-11 min-w-0 flex-1 rounded-md px-1 text-[11px] font-bold tracking-wide transition active:scale-95 sm:text-xs ${
                orderTypesStatus === "loading" ? "animate-pulse " : ""}${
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
      {orderTypesStatus === "loading" && (
        <p role="status" className="border-b border-slate-200 px-3 py-1 text-[11px] text-slate-400">
          Loading order types...
        </p>
      )}
      {orderTypesStatus === "error" && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-3 py-1.5 text-[11px] text-red-700"
        >
          <span>Could not load order types.</span>
          {onRetryOrderTypes && (
            <button type="button" onClick={onRetryOrderTypes} className="font-bold underline">
              Retry
            </button>
          )}
        </div>
      )}

      {table &&
        (table.name || !table.onPick ? (
          <div className="flex items-center gap-2 border-b border-slate-200 bg-emerald-50 px-3 py-1.5" data-testid="order-table">
            <Armchair size={16} className="shrink-0 text-[#00695C]" />
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#00695C]">Table {table.name ?? "-"}</span>
            {table.onPick && (
              <button type="button" onClick={table.onPick} className="h-8 shrink-0 px-2 text-xs font-bold text-[#1565C0]">
                Change table
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={table.onPick}
            data-testid="order-table"
            className="flex h-10 items-center gap-2 border-b border-amber-300 bg-amber-100 px-3 text-left text-sm font-bold text-amber-900 hover:bg-amber-200"
          >
            <Armchair size={16} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">Pick a table</span>
            <span className="shrink-0 text-[11px] font-semibold">Needed before KOT</span>
          </button>
        ))}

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

      <div className="min-h-[112px] flex-1 overflow-y-auto">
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
            {productLines.map((line, idx) => {
              const origIdx = cart.findIndex((l) => l.line_key === line.line_key);
              const row = rows[origIdx >= 0 ? origIdx : idx];
              const isAddon = addonKeys.has(line.line_key);
              const isComboParent = Boolean(line.isComboParent);
              const isComboComponent = Boolean(!line.isComboParent && (line.isComboComponent || line.bundle_id != null));
              const isFirstOfComboGroup =
                isComboComponent &&
                Boolean(line.bundle_instance_id) &&
                productLines.findIndex((l) => l.bundle_instance_id === line.bundle_instance_id) === idx;
              const comboGroupTotal = isFirstOfComboGroup
                ? productLines
                    .filter((l) => l.bundle_instance_id === line.bundle_instance_id)
                    .reduce((sum, l) => sum + (Number(l.rate || 0) * Number(l.qty || 0)), 0)
                : 0;
              // Combo lines are priced by their bundle; product offers never apply to them.
              const relevantOffers = isComboParent || isComboComponent
                ? []
                : offersForProduct(cartPromotionPreviews, Number(line.product_id), line.product_name, Number(line.qty || 0));
              const preview = !isComboParent && !isComboComponent && line.product_id != null
                ? offerPreviews?.[line.product_id]
                : undefined;
              return (
                <Fragment key={line.line_key}>
                  {isFirstOfComboGroup && (
                    <tr className="bg-orange-50/60 border-b border-orange-100">
                      <td colSpan={4} className="px-4 py-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-orange-700">
                              Combo
                            </span>
                            <span className="font-bold text-[#081b3f]">{line.bundle_name || "Combo"}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                              SENT
                            </span>
                          </div>
                          <span className="font-bold text-slate-700">
                            Total: {currencySign()}{formatMoney(comboGroupTotal)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}

                  <tr className="border-b border-slate-100">
                    <td className="px-4 py-2 text-[#081b3f]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isComboComponent && (
                          <span className="text-slate-400 font-mono text-xs pl-2">↳</span>
                        )}
                        {isAddon && <span className="pl-4 text-sm font-bold text-[#0146AD]" aria-label="Add-on">+</span>}
                        <span className={`font-medium ${isComboParent ? "font-bold text-[#081b3f]" : isComboComponent ? "text-slate-700 text-xs" : isAddon ? "text-slate-700 text-[13px]" : ""}`}>
                          {line.product_name}
                        </span>
                      {!isComboComponent && !line.isFeeLine && (
                        <LineNote
                          name={line.product_name}
                          note={line.specification ?? ""}
                          editable={!line.sentToKot && Boolean(onLineNoteChange)}
                          onChange={(text) => onLineNoteChange?.(line.line_key, text)}
                        />
                      )}
                      {!line.sentToKot && !isComboParent && !isComboComponent && !isAddon && !line.isFeeLine && onOpenAddons && hasAddons?.(line.product_id) && (
                        <button
                          type="button"
                          onClick={() => onOpenAddons(line)}
                          title={`Add-ons for ${line.product_name}`}
                          aria-label={`Add-ons for ${line.product_name}`}
                          className="inline-flex h-7 items-center gap-0.5 rounded border border-blue-200 bg-blue-50 px-1.5 text-[11px] font-semibold text-[#0146AD] hover:bg-blue-100"
                        >
                          <Plus size={12} /> Add-ons
                        </button>
                      )}
                        {line.isComboParent && (
                          <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-orange-700">
                            Combo
                          </span>
                        )}
                        {line.sentToKot && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              (line.kot_item_id != null && STATUS_BADGE[itemStatusById[line.kot_item_id]]) ||
                              "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {(line.kot_item_id != null && STATUS_LABEL[itemStatusById[line.kot_item_id]]) || "SENT"}
                          </span>
                        )}
                        {(() => {
                          const badge = line.kot_item_id != null ? refireBadge(refires, line.kot_item_id) : null;
                          return badge && (
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badge.ready ? "bg-emerald-200 text-emerald-800" : "bg-orange-200 text-orange-900"}`}>
                              {badge.label}
                            </span>
                          );
                        })()}
                        {onRefireItem && line.sentToKot && line.kot_item_id != null && !line.isComboParent &&
                          itemStatusById[line.kot_item_id] !== "cancelled" && (
                          <button
                            type="button"
                            onClick={() => onRefireItem(line)}
                            title="Cook this dish again at the restaurant's cost"
                            aria-label={`Refire ${line.product_name}`}
                            className="inline-flex h-7 items-center gap-0.5 rounded border border-orange-200 bg-orange-50 px-1.5 text-[11px] font-semibold text-orange-700 hover:bg-orange-100"
                          >
                            <Flame size={12} /> Refire
                          </button>
                        )}
                        {(() => {
                          if (!preview?.applies) return null;
                          const detailParts = [preview.campaign_name || "Offer"];
                          if (preview.offer_rate != null) {
                            detailParts.push(
                              `Normal ${formatMoney(preview.normal_rate)} to Offer ${formatMoney(preview.offer_rate)}`,
                              `Save ${formatMoney(preview.normal_rate - preview.offer_rate)}/unit`,
                            );
                          }
                          if (preview.normal_qty > 0) {
                            detailParts.push(`${preview.eligible_qty} qty offer / ${preview.normal_qty} qty normal`);
                          }
                          return (
                            <span
                              title={detailParts.join(" — ")}
                              className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800"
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
                      </div>

                      {!line.sentToKot && !isComboParent && !isComboComponent && line.product_id && onSaleUnitChange &&
                        <PosSalesUnitSelector productId={line.product_id}
                          selectedId={line.sales_unit_id} qty={line.qty} content={line.package_content_qty}
                          onChange={(unitId: number, unitName: string, content: string, rate?: number, factor?: number) =>
                            onSaleUnitChange(line.line_key, unitId, unitName, content, rate, factor)} />}
                      {!line.sentToKot && line.requires_batch && line.product_id && onBatchAllocationsChange &&
                        <PosBatchAllocator productId={line.product_id} qty={line.qty}
                          factor={line.sales_conversion_factor}
                          allocations={line.batch_allocations || []}
                          onChange={(allocations: Array<{ batch_id: number; base_qty: string }>) =>
                            onBatchAllocationsChange(line.line_key, allocations)} />}
                      {line.sentToKot && Boolean(line.batch_allocations?.length) &&
                        <div className="mt-1 text-[10px] text-slate-600">
                          Batches: {line.batch_allocations?.map((allocation) =>
                            `${allocation.batch_id} (${allocation.base_qty} base)`).join(", ")}
                        </div>}
                      {line.sentToKot && line.kot_item_id != null && onBillQtyChange && !isComboComponent &&
                        (billQtyOpen === line.kot_item_id ||
                          Number(billQtyByKotItem?.[line.kot_item_id] ?? line.qty) !== line.qty ||
                          billQtyByKotItem?.[line.kot_item_id] === "") &&
                        <label className="mt-1 flex items-center gap-1 text-[10px] text-slate-600">
                          Bill now
                          <input aria-label={`Bill now ${line.product_name}`} type="number" min="0" max={line.qty}
                            step="any" value={billQtyByKotItem?.[line.kot_item_id] ?? String(line.qty)}
                            className="w-20 rounded border border-slate-200 px-1 py-0.5"
                            onChange={(event) => onBillQtyChange(line.kot_item_id as number, event.target.value)} />
                          / {line.qty}
                        </label>}

                      {/* Unsent Combo Included Components Display */}
                      {line.isComboParent && line.comboComponents && line.comboComponents.length > 0 && (
                        <div className="mt-1.5 pl-2.5 border-l-2 border-orange-200 space-y-0.5 text-xs text-slate-500">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Included:</div>
                          {line.comboComponents.map((comp, cidx) => (
                            <div key={cidx} className="flex items-center gap-1.5">
                              <span className="text-orange-600 font-bold">{comp.qty * line.qty}×</span>
                              <span>{comp.product_name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {!line.sentToKot ? (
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
                      ) : (
                        (() => {
                          const unit = line.unit && !["Base unit", "Nos", "Number"].includes(line.unit) ? ` ${line.unit}` : "";
                          const canSplit = line.kot_item_id != null && onBillQtyChange && !isComboComponent;
                          return canSplit ? (
                            <button
                              type="button"
                              title="Bill only part of this quantity"
                              aria-label={`Change bill quantity ${line.product_name}`}
                              onClick={() => setBillQtyOpen((v) => (v === line.kot_item_id ? null : line.kot_item_id!))}
                              className="mx-auto block min-h-11 min-w-11 rounded text-center font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              {line.qty}{unit}
                            </button>
                          ) : (
                            <div className="text-center font-semibold text-slate-600">{line.qty}{unit}</div>
                          );
                        })()
                      )}
                    </td>
                    <td className="px-4 py-2 text-right font-semibold text-[#081b3f]">
                      <div>{currencySign()}{formatMoney(row.total)}</div>
                      {line.isComboParent && line.qty > 1 && (
                        <div className="text-[10px] text-slate-400 font-normal">@ {currencySign()}{formatMoney(line.rate)}</div>
                      )}
                    </td>
                    <td className="px-2 py-2 text-center">
                      {/* Remove whole line -- only for items not yet fired to the kitchen.
                          A sent line can only be voided through the KOT cancellation control
                          (canVoidItem), never silently dropped from the cart view. */}
                      {!line.sentToKot ? (
                        <button
                          type="button"
                          onClick={() => onRemoveLine(line.line_key)}
                          className="flex h-11 w-11 items-center justify-center rounded text-slate-400 transition hover:bg-red-50 hover:text-red-600 active:bg-red-100"
                          title={addonsOf(cart, line.line_key).length > 0 ? "Remove item and its add-ons" : "Remove item"}
                        >
                          <Trash2 size={16} />
                        </button>
                      ) : (
                        canVoidItem &&
                        onVoidSentItem &&
                        line.kot_item_id != null &&
                        itemStatusById[line.kot_item_id] !== "cancelled" && (
                          <button
                            type="button"
                            onClick={() => onVoidSentItem(line)}
                            className="flex h-11 w-11 items-center justify-center rounded text-red-500 transition hover:bg-red-50 hover:text-red-700 active:bg-red-100"
                            title="Void / Cancel this kitchen item"
                          >
                            <Trash2 size={16} />
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalInFooter && (
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          aria-expanded={detailsOpen}
          aria-label={detailsOpen ? "Hide bill details" : "Show bill details"}
          className="mx-auto flex h-6 w-16 items-center justify-center rounded-t-md border border-b-0 border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200"
        >
          {detailsOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      )}
      {showDetails && (
      <div className="max-h-[30vh] space-y-1 overflow-y-auto border-t border-slate-200 px-4 py-2 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Subtotal</span>
          <span>{currencySign()}{formatMoney(goodsSubTotal)}</span>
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
                className="rounded border border-blue-600 px-2 py-0.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 active:bg-blue-100"
              >
                + Add
              </button>
            )}
          </span>
          <span>{currencySign()}{formatMoney(totals.discount_amount)}</span>
        </div>
        {additionalChargesSlot}
        <div className="flex justify-between text-slate-600">
          <span>Tax</span>
          <span>{currencySign()}{formatMoney(totals.tax_amount)}</span>
        </div>
        {roundOff !== 0 && (
          <div className="flex justify-between text-slate-600" data-testid="cart-round-off">
            <span>Round off</span>
            <span>
              {roundOff > 0 ? "+" : "-"}{currencySign()}{formatMoney(Math.abs(roundOff))}
            </span>
          </div>
        )}
        {!totalInFooter && <div className="flex items-center justify-between border-t border-slate-200 pt-1.5">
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
            <span>{currencySign()}{formatMoney(totals.grand_total + roundOff)}</span>
          </span>
        </div>}
      </div>
      )}
    </aside>
  );
}


const NOTE_CHIPS = ["Cold", "Hot", "No ice", "No sugar", "Less spicy", "Extra spicy", "Takeaway pack"];

/**
 * One item's kitchen note, kept out of the way: a small note icon beside the name. Tap it for a pop-up bar with
 * quick chips and a text box. Once a note is typed the bar closes and only the filled amber icon stays (hover shows
 * the text). A sent line shows the icon read-only.
 */
function LineNote({ name, note, editable, onChange }: { name: string; note: string; editable: boolean; onChange: (text: string) => void }) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const close = () => setPos(null);
  useEffect(() => {
    if (!pos) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pos]);
  if (!editable && !note) return null;
  const has = Boolean(note);
  const icon = (
    <button
      ref={btn}
      type="button"
      disabled={!editable}
      title={has ? `Note: ${note}` : "Add kitchen note"}
      aria-label={`${has ? "Edit note" : "Add note"} ${name}`}
      data-testid="line-note"
      onClick={() => {
        const r = btn.current?.getBoundingClientRect();
        setPos(r ? { left: Math.max(8, Math.min(r.left, window.innerWidth - 400)), top: r.bottom + 4 } : { left: 8, top: 8 });
      }}
      className={`flex h-8 w-8 items-center justify-center rounded ${has ? "bg-amber-100 text-amber-700" : "text-slate-400 hover:bg-slate-100 hover:text-[#0146AD]"}`}
    >
      {has ? <MessageSquareText size={18} /> : <MessageSquarePlus size={18} />}
    </button>
  );
  return (
    <>
      {icon}
      {pos && (
        <>
          <div className="fixed inset-0 z-40" onClick={close} />
          <div
            data-testid="line-note-editor"
            style={{ left: pos.left, top: pos.top }}
            className="fixed z-50 w-96 max-w-[calc(100vw-16px)] space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
          >
            <div className="flex flex-wrap gap-2">
              {NOTE_CHIPS.map((chip) => {
                const on = note.split(", ").includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onChange(on ? note.split(", ").filter((c) => c !== chip).join(", ") : [note, chip].filter(Boolean).join(", "))}
                    className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#0146AD] bg-[#0146AD] text-white" : "border-slate-300 text-slate-600 hover:bg-slate-50"}`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              <input
                autoFocus
                aria-label={`Note for ${name}`}
                value={note}
                maxLength={120}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") close(); }}
                placeholder="Kitchen note"
                className="h-11 flex-1 rounded border border-slate-300 px-3 text-sm"
              />
              <button type="button" onClick={close} className="h-11 rounded bg-[#0146AD] px-5 text-sm font-medium text-white">Done</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
