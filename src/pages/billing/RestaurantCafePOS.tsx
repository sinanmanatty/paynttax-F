import { pickDefaultOrderType } from "./defaultOrderType";
import PriceApprovalPanel from "../../components/Billing/PriceApprovalPanel";
import { restaurantApprovalItems } from "../../components/Billing/minimumPriceLines";
import { eligibleFavoriteIds, eligibleSections, emptyMenuMessage } from "./restaurantMenuEligibility";
import { orderIdentity, settlementBankId, shouldResetPaymentSelection } from "./paymentModeReset";
import { linesToCarry, planTablePick, unsentItemCount } from "./tablePick";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";

import { useAuthStore } from "../../store/authStore";
import { usePosOrderStore, type OrderType, type CartLine } from "../../store/posOrderStore";

import TopNav from "../../components/POS/rc/TopNav";
import NewOrderModal, { type NewOrderPayload, type TableOption } from "../../components/POS/rc/NewOrderModal";
import MobilePaneTabs, { posPaneClass, type PosPane } from "../../components/POS/rc/MobilePaneTabs";
import type { LoadStatus } from "../../utils/loadStatus";
import { readWithRetry } from "../../utils/readRetry";
import { kotsForTable } from "../../components/POS/TableGridPicker";
import OpenItemModal, { type OpenItemInput } from "../../components/POS/rc/OpenItemModal";
import CategoryNav from "../../components/POS/rc/CategoryNav";
import KeypadBar from "../../components/POS/rc/KeypadBar";
import ProductCatalog from "../../components/POS/rc/ProductCatalog";
import AddonPickerModal from "../../components/POS/AddonPickerModal";
import { addonCartProduct, asksForAddons, offeredAddons, type AddonOffer } from "../../utils/addons";
import CartPanel from "../../components/POS/rc/CartPanel";
import ActionControls from "../../components/POS/rc/ActionControls";
import DiscountModal from "../../components/POS/rc/DiscountModal";
import SplitPaymentModal from "../../components/POS/rc/SplitPaymentModal";
import OrderModeModal, { type OrderMode, type OrderModePayload, type CustomerOption, type DriverOption } from "../../components/POS/rc/OrderModeModal";
import TableTransferModal from "../../components/POS/rc/TableTransferModal";

import {
  type PopularItem,
  type MenuSection,
} from "../../services/billing/restaurantMenuService";
import { getEmployeeSelection } from "../../services/creations/employeeService";
import { getTables, getKots, getOrderTypes, createKot, getKotById, cancelKot, updateKotDelivery, updateKotItemStatus } from "../../services/creations/kotMasterService";
import { useFloorAlerts } from "./useFloorAlerts";
import { markSoldOut } from "../../utils/soldOut";
import { addonsOf } from "../../utils/cartAddons";
import KotCancellationModal from "../../components/POS/rc/KotCancellationModal";
import { hasPermission } from "../../utils/permissionAliases";
import { shouldAutoPrintKot, type KitchenMode } from "../../utils/kitchenMode";
import { leftForBrowser } from "../../utils/kitchenPrint";
import KitchenPrintAlerts from "../../components/POS/rc/KitchenPrintAlerts";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { type Bundle } from "../../services/inventory/bundleService";
import {
  changePosOrderMode,
  createPosOrder,
  discardPosOrder,
  getPosOrder,
  type PosOrder,
  type PosOrderMode,
} from "../../services/billing/posOrderService";
import {
  createGuardedOrder,
  holdBlockedReason,
  createResponseGate,
  sentOrderLink,
  type KotLink,
  settlementBlockedReason,
  StaleOrderError,
  withKnownKot,
} from "./posChargesGuards";
import { chargesOnScreen, previewBill } from "./orderCharges";
import AdditionalCharges from "../../components/POS/rc/AdditionalCharges";
import { useChargeTypes } from "../../components/POS/rc/useChargeTypes";
import { usePrintModal } from "../../context/PrintModalContext";
import { getTenantCurrency } from "../../utils/printCompanyProfile";
import PrinterTypeDialog from "../../components/print/PrinterTypeDialog";
import InvoiceHistoryModal from "../../components/POS/InvoiceHistoryModal";
import type { PrintMode } from "../../context/PrintSettingsContext";
import {
  buildRestaurantBillPrintSnapshot,
  isRestaurantInvoice,
  type RestaurantInvoice,
  type RestaurantLiveMeta,
} from "../../utils/restaurantBillPrint";
import { useKotPrint } from "../../hooks/useKotPrint";
import { useKotReprint } from "../../hooks/useKotReprint";
import { useRefire } from "../../hooks/useRefire";
import { useRestaurantScreenData } from "./useRestaurantScreenData";
import { useRestaurantHeldOrders } from "./useRestaurantHeldOrders";
import { useKotItemStatusPolling } from "./useKotItemStatusPolling";
import { useTableTransfer } from "./useTableTransfer";
import { useSettleBill } from "./useSettleBill";
import { createCheckoutStore, isUncertainOutcome } from "../../components/payment/checkoutIdempotency";

import { buildKitchenTicketItems, buildKitchenTicketItemsFromKot, buildKotCancelItems, buildKotReprintItems } from "../../utils/kotTicketLines";
import { canRefire } from "../../utils/kotRefire";
import { PACKAGING_FEE_RATE, DELIVERY_FEE_RATE } from "../../config/posFees";
import { handleButtonTapSound } from "../../utils/clickSound";
import { CustomerModal, NarrationModal } from "../../components/POS/modals";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import { useOfferPreviews } from "../../components/hooks/useOfferPreviews";
import { useCartPromotionPreviews } from "../../components/hooks/useCartPromotionPreviews";
import { priceCartLines, setOfferApplied } from "../../services/billing/promotionSelection";
import { kotHasNoActiveItems, openOrderAmount } from "../../utils/kotOpenAmount";
import { groupKotsByOrder, roundsOfSameOrder } from "../../utils/kotOrderGroups";
import { roundOffFor, useSalesRounding } from "../../hooks/useTotalRoundingStep";
import { countUnsentKitchenLines, hasSendableUnsentLines } from "../../utils/kotEligibility";
import { getInventoryFeatures, resolvePrice } from "../../services/inventory/uomV3Service";
import {
  type SplitBankLeg,
} from "./restaurantSettle";
import { roundNearest } from "../../utils/money";
import { extractRows } from "../../utils/catalogRows";
import {
  linkedCustomerId,
  buildKotItems,
  buildKotModeTag as kotModeTagFor,
  buildOrderMetaJsonWithNarration as orderMetaJsonWithNarrationFor,
  buildPackagingNote as packagingNoteFor,
  isCodOrder,
  kotSendFailureMessage,
  orderModeForMode,
} from "./restaurantOrderMeta";



export default function RestaurantCafePOS() {
  const businessCategory = useAuthStore((s) => s.businessCategory);

  const activeRole = usePosOrderStore((s) => s.activeRole);
  const setActiveRole = usePosOrderStore((s) => s.setActiveRole);
  const cart = usePosOrderStore((s) => s.cart);
  // Subtotal for the discount modal's percent<->amount binding -- same
  // calcTaxLine/calcTaxTotals pipeline CartPanel.tsx uses for its own
  // totals row, kept independent since CartPanel doesn't expose sub_total
  // as a prop.
  const orderMeta = usePosOrderStore((s) => s.orderMeta);
  // Grand total of the current cart -- same calcTaxLine/calcTaxTotals
  // pipeline as cartSubtotal above and handleSettleBill/handlePrintDeliverySlip
  // below, just also folding in the discount so split-tender has a real
  // number to balance against. The server recomputes this from `items` +
  // discount_amount independently on Settle Bill (never trusts a client
  // total), so this is a preview for the cashier, not the source of truth.
  const addItemToCart = usePosOrderStore((s) => s.addItem);
  const applyListPriceToCart = usePosOrderStore((s) => s.applyListPrice);
  // UOM v3 S7: customer / default price list for a line just added (tax-exclusive lists only; batch,
  // edited and non-base-unit lines keep their price; sent KOT lines never change).
  const [priceListsOn, setPriceListsOn] = useState(false);
  useEffect(() => {
    let alive = true;
    getInventoryFeatures()
      .then((res: any) => {
        const row = (res.data?.data || []).find((f: any) => f.feature === "PRICE_LISTS");
        if (alive) setPriceListsOn(Boolean(row?.effective));
      })
      .catch(() => { if (alive) setPriceListsOn(false); });
    return () => { alive = false; };
  }, []);
  // The normal price each product had when it was added: a customer change starts again from it.
  const normalRates = useRef(new Map<number, number>());
  const applyListPriceFor = (productId: number, addedRate: number) => {
    const customerId = Number(usePosOrderStore.getState().orderMeta?.customerId) || undefined;
    resolvePrice({ product_id: productId, tax_mode: "exclusive", customer_id: customerId, convert_tax: true })
      .then((res: any) => {
        // A late answer for a customer that has since changed is dropped.
        if ((Number(usePosOrderStore.getState().orderMeta?.customerId) || undefined) !== customerId) return;
        const found = res.data?.data;
        if (!found || (found.source !== "customer_price_list" && found.source !== "default_price_list" && found.source !== "scoped_price_list")) return;
        if ((!found.tax_converted && found.tax_inclusive) || !Number.isFinite(Number(found.price)) || Number(found.price) < 0) return;
        applyListPriceToCart(productId, addedRate, Number(found.price));
      })
      .catch(() => { /* no list price: the line keeps its normal price */ });
  };
  const addItem = (product: Parameters<typeof addItemToCart>[0]) => {
    addItemToCart(product);
    listPriceAfterAdding(product);
  };
  const listPriceAfterAdding = (product: Parameters<typeof addItemToCart>[0]) => {
    const productId = Number((product as any).id);
    if (!priceListsOn || !productId) return;
    const addedRate = Number((product as any).price) || 0;
    normalRates.current.set(productId, addedRate);
    applyListPriceFor(productId, addedRate);
  };
  // Paid add-ons: 1 tap adds the dish directly, unless one of its add-ons is required or asked for. Otherwise the
  // cashier opens the picker from the cart line's "+ Add-ons" button. Each ticked add-on is a line of its own (own
  // price, tax, stock, kitchen) under its dish. lineKey null = the dish is not in the cart yet.
  const addDishWithAddons = usePosOrderStore((s) => s.addDishWithAddons);
  const addAddonsToLine = usePosOrderStore((s) => s.addAddons);
  const [addonDish, setAddonDish] = useState<{ product: any; offers: AddonOffer[]; lineKey: string | null; qty: number } | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const addCatalogItem = (product: any) => {
    const offers = offeredAddons(product, products);
    if (asksForAddons(offers)) {
      setAddonDish({ product, offers, lineKey: null, qty: 1 });
      return;
    }
    addItem(product);
  };
  const hasAddonsForProduct = (productId: number | null | undefined) => {
    if (productId == null) return false;
    const p = products.find((item) => Number(item.id) === Number(productId));
    return p ? offeredAddons(p, products).length > 0 : false;
  };
  const openAddonsForLine = (line: { product_id?: number | null; line_key: string; qty: number }) => {
    if (line.product_id == null) return;
    const p = products.find((item) => Number(item.id) === Number(line.product_id));
    if (!p) return;
    const offers = offeredAddons(p, products);
    if (offers.length > 0) setAddonDish({ product: p, offers, lineKey: line.line_key, qty: line.qty });
  };
  const confirmAddons = (chosen: AddonOffer[], onOnePlate: boolean) => {
    if (!addonDish) return;
    setAddonDish(null);
    const extras = chosen.map((a) => addonCartProduct(a, products));
    if (addonDish.lineKey === null) addDishWithAddons(addonDish.product, extras);
    else addAddonsToLine(addonDish.lineKey, extras, onOnePlate);
    [...(addonDish.lineKey === null ? [addonDish.product] : []), ...extras].forEach(listPriceAfterAdding);
  };
  // Customer changed after items were added: lines still at their normal or list price take the new customer's list
  // price (or go back to the normal price). Edited, batch, pack-unit and sent lines are left alone.
  const pricedForCustomer = useRef<unknown>(undefined);
  const orderCustomerId = usePosOrderStore((s) => s.orderMeta?.customerId ?? null);
  useEffect(() => {
    if (pricedForCustomer.current === undefined) { pricedForCustomer.current = orderCustomerId; return; }
    if (pricedForCustomer.current === orderCustomerId || !priceListsOn) return;
    pricedForCustomer.current = orderCustomerId;
    const eligible = (line: any) => !line.sentToKot && !(line.batch_allocations || []).length
      && (line.sales_conversion_factor == null || Number(line.sales_conversion_factor) === 1)
      && normalRates.current.has(Number(line.product_id))
      && (line.price_source === "price_list" || Number(line.rate) === normalRates.current.get(Number(line.product_id)));
    const products = new Set<number>();
    usePosOrderStore.setState((state: any) => ({
      cart: state.cart.map((line: any) => {
        if (!eligible(line)) return line;
        const base = normalRates.current.get(Number(line.product_id)) as number;
        products.add(Number(line.product_id));
        return { ...line, rate: base, base_unit_rate: base, price_source: undefined };
      }),
    }));
    products.forEach((id) => applyListPriceFor(id, normalRates.current.get(id) as number));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCustomerId, priceListsOn]);
  const addCombo = usePosOrderStore((s) => s.addCombo);
  const updateQty = usePosOrderStore((s) => s.updateQty);
  const setLineNote = usePosOrderStore((s) => s.setLineNote);
  const setSaleUnit = usePosOrderStore((s) => s.setSaleUnit);
  const handleSaleUnitChange = (
    lineKey: string, unitId: number, unitName: string, content: string, rate?: number, factor?: number,
  ) => {
    setSaleUnit(lineKey, unitId, unitName, content, rate, factor);
    if (!priceListsOn || rate != null) return;
    const line = usePosOrderStore.getState().cart.find((l: any) => l.line_key === lineKey);
    if (!line || line.sentToKot || (line.batch_allocations || []).length || !line.product_id) return;
    const customerId = Number(usePosOrderStore.getState().orderMeta?.customerId) || undefined;
    resolvePrice({ product_id: Number(line.product_id), unit_id: unitId, tax_mode: "exclusive",
                   customer_id: customerId, convert_tax: true })
      .then((res: any) => {
        if ((Number(usePosOrderStore.getState().orderMeta?.customerId) || undefined) !== customerId) return;
        const found = res.data?.data;
        if (!found || (found.source !== "customer_price_list" && found.source !== "default_price_list" && found.source !== "scoped_price_list")) return;
        const price = Number(found.price);
        if (!Number.isFinite(price) || price < 0) return;
        usePosOrderStore.setState((state: any) => ({
          cart: state.cart.map((l: any) => (l.line_key === lineKey && !l.sentToKot && l.sales_unit_id === unitId
            ? { ...l, rate: price, price_source: "price_list" } : l)),
        }));
      })
      .catch(() => { /* keep derived unit rate */ });
  };
  const setBatchAllocations = usePosOrderStore((s) => s.setBatchAllocations);
  const applyKotBilling = usePosOrderStore((s) => s.applyKotBilling);
  const removeLine = usePosOrderStore((s) => s.removeLine);
  const addOpenItem = usePosOrderStore((s) => s.addOpenItem);
  const setOrderMeta = usePosOrderStore((s) => s.setOrderMeta);
  const setFeeLine = usePosOrderStore((s) => s.setFeeLine);
  const addManualCharge = usePosOrderStore((s) => s.addManualCharge);
  const updateManualCharge = usePosOrderStore((s) => s.updateManualCharge);
  const removeManualCharge = usePosOrderStore((s) => s.removeManualCharge);
  const markCartSentToKot = usePosOrderStore((s) => s.markCartSentToKot);
  const resetOrderBase = usePosOrderStore((s) => s.resetOrder);
  // POS-CHARGES-01: V2 order record (only ever set when charges_v2_enabled).
  const [chargesV2, setChargesV2] = useState(false);
  // Tenant kitchen mode (Settings > POS). "screen" until the settings load, so billing is never less careful
  // than before while the value is unknown.
  const [kitchenMode, setKitchenMode] = useState<KitchenMode>("screen");
  // Settle Bill asked "kitchen has not marked lines ready, bill anyway?" -- kept so Yes repeats the same action.
  const [notReadyPrompt, setNotReadyPrompt] = useState<{ message: string; printAfter: boolean; kind: "kitchen" | "cod" } | null>(null);
  const [posOrder, setPosOrder] = useState<PosOrder | null>(null);
  const [billQtyByKotItem, setBillQtyByKotItem] = useState<Record<number, string>>({});
  const staffRoleForCharges = useAuthStore((st) => st.staffRole);
  const canManageCharges = staffRoleForCharges !== "waiter" && staffRoleForCharges !== "kitchen_staff";
  // Bumped whenever the screen's V2 order is cleared/replaced, so a draft
  // creation still in flight cannot be adopted onto the new screen state.
  const orderEpoch = useRef(0);
  const discardingDraft = useRef(false);
  const clearPosOrder = useCallback(() => {
    orderEpoch.current += 1;
    setPosOrder(null);
  }, []);
  // Plain local reset. It never touches the server: an unsent V2 DRAFT is
  // abandoned only through discardDraftIfAny() below, which waits for server
  // confirmation first.
  const resetOrder = useCallback(() => {
    resetOrderBase();
    clearPosOrder();
    setBillQtyByKotItem({});
  }, [resetOrderBase, clearPosOrder]);
  // Abandon an unsent V2 draft: the server voids its charges. Resolves true
  // only when it is safe to clear the screen (no draft, or the server
  // confirmed). On a network failure or 409 the draft stays on screen and the
  // cashier is told; server-side expiry remains the backstop.
  const discardDraftIfAny = useCallback(async (): Promise<boolean> => {
    const draft = posOrder && posOrder.status === "draft" ? posOrder : null;
    if (!draft) return true;
    if (discardingDraft.current) return false;
    discardingDraft.current = true;
    try {
      await discardPosOrder(draft.id, draft.version);
      if (draft.charges.some((c) => c.status === "active")) toast("Unsent draft charges were discarded");
      return true;
    } catch (e: unknown) {
      const err = e as { response?: { status?: number; data?: { detail?: unknown } } };
      if (err?.response?.status === 409) {
        const detail = err.response.data?.detail;
        toast.error(typeof detail === "string" ? detail : "Order changed elsewhere; reloaded. Review it and try again");
        try {
          const fresh = await getPosOrder(draft.id);
          if (fresh.status === "cancelled") return true; // already discarded/expired server-side
          setPosOrder(fresh);
        } catch {
          /* keep the current view */
        }
      } else {
        toast.error("Could not discard the draft order (network/server error). The draft was kept; try again");
      }
      return false;
    } finally {
      discardingDraft.current = false;
    }
  }, [posOrder]);
  const posOrderInFlight = useRef<Promise<PosOrder> | null>(null);
  const [declinedOfferCampaignIds, setDeclinedOfferCampaignIds] = useState<number[]>([]);
  const [selectedBundleIds, setSelectedBundleIds] = useState<number[]>([]);
  const promotionLines = cart.filter((line) => !line.sentToKot && line.product_id != null)
    .map((line) => ({ product_id: line.product_id, qty: line.qty }));

  // Display-only Offer Campaigns preview -- see useOfferPreviews.ts. Backend
  // (offerResolutionService.apply_offer_pricing_to_items) remains the sole
  // authority; this only surfaces what create_kot/create_invoice will do.
  const offerPreviews = useOfferPreviews(
    promotionLines,
    orderMeta.customerId ?? null,
    declinedOfferCampaignIds,
    selectedBundleIds,
  );
  // Authorization check for KOT_MASTERS (cancellation and item voiding)
  const userRole = useAuthStore((s) => s.role);
  const userPermissions = useAuthStore((s) => s.permissions);
  const hasKotMasters =
    (userRole === "admin" || (userRole === "user" && staffRoleForCharges !== "cashier" && staffRoleForCharges !== "waiter" && staffRoleForCharges !== "kitchen_staff")) &&
    hasPermission(userPermissions, "KOT_MASTERS");

  // Cancellation modal state
  const [cancellationModalOpen, setCancellationModalOpen] = useState(false);
  const [cancellationTarget, setCancellationTarget] = useState<
    | { type: "kot"; kotIds: number[]; kotNos: string[] }
    | { type: "item"; kotId: number; itemId: number; itemName: string; qty: number }
    | null
  >(null);
  const [cancellationLoading, setCancellationLoading] = useState(false);

  const legacyCharges = useMemo(
    () =>
      cart
        .filter((l) => l.isFeeLine)
        .map((l) => ({ line_key: l.line_key, name: l.product_name, amount: l.rate })),
    [cart],
  );
  const cartPromotionPreviews = useCartPromotionPreviews(promotionLines, orderMeta.customerId,
    "exclusive", declinedOfferCampaignIds, selectedBundleIds);
  const toggleCartPromotion = (id: number, apply: boolean) => {
    setDeclinedOfferCampaignIds((ids) => setOfferApplied(ids, id, apply));
    if (id < 0) setSelectedBundleIds((ids) => apply ? [...new Set([...ids, -id])] : ids.filter((value) => value !== -id));
  };
  useEffect(() => {
    if (cart.length) return;
    const timer = setTimeout(() => { setDeclinedOfferCampaignIds([]); setSelectedBundleIds([]); }, 0);
    return () => clearTimeout(timer);
  }, [cart.length]);
  // Combo lines are priced only by the configured combo price; an individual
  // product offer is never previewed on them (backend applies the same rule).
  const pricedCart = useMemo(() => priceCartLines(cart, offerPreviews), [cart, offerPreviews]);
  const pricingCart = useMemo(() => [...pricedCart, ...cartPromotionPreviews.filter((offer) => offer.selected && !declinedOfferCampaignIds.includes(offer.campaign_id)).flatMap((offer) => offer.reward_lines || [])], [pricedCart, cartPromotionPreviews, declinedOfferCampaignIds]);
  const billingPricingCart = useMemo(() => chargesV2 && posOrder
    ? pricingCart.map((line) => !("kot_item_id" in line) || line.kot_item_id == null ? line : {
        ...line, qty: Number(billQtyByKotItem[line.kot_item_id] ?? line.qty),
      }).filter((line) => Number.isFinite(line.qty) && line.qty > 0)
    : pricingCart, [chargesV2, posOrder, pricingCart, billQtyByKotItem]);
  // POS V2 additional charges are billed on their own (own tax, no share of the
  // header discount -- same as backend settlement), so they are added after the
  // discounted product totals. They live on the server order, never in `cart`,
  // so they cannot be counted twice. Until the first KOT makes the order, the
  // charges the server will add to it by itself are shown.
  const chargeTypes = useChargeTypes(chargesV2);
  const posOrderMode = (orderModeForMode(orderMeta.orderType?.order_mode) ?? "DINE_IN").toLowerCase() as PosOrderMode;
  const nothingSentYet = cart.length > 0 && orderMeta.activeKotIds.length === 0;
  const bill = useMemo(
    () => previewBill(billingPricingCart, orderMeta.discountAmount, (goods) => (chargesV2
      ? chargesOnScreen(posOrder, nothingSentYet ? { types: chargeTypes.types, mode: posOrderMode } : null, goods) : [])),
    [billingPricingCart, orderMeta.discountAmount, chargesV2, posOrder, nothingSentYet, chargeTypes.types, posOrderMode],
  );
  // What a discount in percent is taken of: the food, never the charges.
  const cartSubtotal = bill.food.sub_total;
  const cartGrandTotal = bill.totals.grand_total;
  // Company Round Off (Settings > Accounting). The server applies the same step when auto_round_off is sent, so
  // the amount the cashier collects and the split below equal the invoice's final grand total.
  const { step: roundingStep, mode: roundingMode } = useSalesRounding();
  const cartRoundOff = roundOffFor(roundNearest(cartGrandTotal), roundingStep, roundingMode);
  const cartPayable = roundNearest(cartGrandTotal + cartRoundOff);


  // Customer offer-limit notification (informational only -- backend stays
  // the sole enforcement path). Dedup by product_id + reason, same pattern
  // as pos.tsx / billingPage.tsx.
  const offerLimitToastRef = useRef<Record<number, string>>({});
  useEffect(() => {
    const seen = offerLimitToastRef.current;
    const activeIds = new Set<number>();
    for (const [pidStr, preview] of Object.entries(offerPreviews)) {
      const pid = Number(pidStr);
      if (preview.reason !== "limit_exhausted" && preview.reason !== "partial_limit") continue;
      activeIds.add(pid);
      if (seen[pid] === preview.reason) continue;
      seen[pid] = preview.reason;
      const message =
        preview.message ||
        (preview.reason === "limit_exhausted"
          ? "Offer limit reached for this customer."
          : "Offer limit: remaining quantity will be charged at normal price.");
      toast(message, { icon: preview.reason === "limit_exhausted" ? "⚠️" : "ℹ️" });
    }
    for (const pid of Object.keys(seen)) {
      if (!activeIds.has(Number(pid))) delete seen[Number(pid)];
    }
  }, [offerPreviews]);

  const [catalogProducts, setProducts] = useState<any[]>([]);
  const [soldOut, setSoldOut] = useState<ReadonlySet<number>>(() => new Set());
  const products = useMemo(() => markSoldOut(catalogProducts, soldOut), [catalogProducts, soldOut]);
  // Direct-service products (requires_kitchen === false) never go on a
  // kitchen ticket; they are still ordered, stock-posted and billed.
  const directProductIds = useMemo(
    () => new Set(products.filter((p) => p?.requires_kitchen === false).map((p) => Number(p.id))),
    [products],
  );
  const [categories, setCategories] = useState<any[]>([]);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [tables, setTables] = useState<TableOption[]>([]);
  // Today's running KOTs, every mode -- feeds two things: (a) OrderModeModal's
  // Dine In table grid (red/green + running total, table_id-keyed -- same
  // data WaiterTableGrid.tsx fetches for the /waiter grid), and (b) the
  // header's Active Orders panel (table_id-less rows = Takeaway/Delivery/
  // Online). Refetched on mount, on a light poll, and again whenever the
  // modal is opened for DINE_IN -- see the effects below.
  const [todayKots, setTodayKots] = useState<any[]>([]);
  const [todayKotsLoaded, setTodayKotsLoaded] = useState(false);
  // Multi-KOT table transfer: offered ONLY when the backend capability probe
  // says the branch-table feature is on and this user may move tables. Fails closed
  // (disabled) on any error; no frontend env flag is consulted.
  // V2 settlement is Batch B. With the flag on, every new order is a V2
  // order (Send to KOT links it), so Save/Print would only fail -- or, for
  // cafe pay-first, fire a kitchen ticket and THEN hit the server's 409.
  // Legacy settlement stays only for orders whose every KOT is CONFIRMED
  // pre-V2 (see settlementBlockedReason); unresolved ownership stays blocked.
  // The server 409 stays the hard guard.
  const v2SettlementBlockedReason = settlementBlockedReason({
    chargesV2,
    hasPosOrder: Boolean(posOrder),
    activeKotIds: orderMeta.activeKotIds ?? [],
    hasUnsentLines: cart.some((l) => !l.sentToKot),
    kots: todayKots as Array<{ id: number; pos_order_id?: number | null }>,
    kotsLoaded: todayKotsLoaded,
    v2SettlementSupported: true,
  });
  const v2HoldBlockedReason = holdBlockedReason(chargesV2, posOrder);
  const v2SettlementBlockedRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    v2SettlementBlockedRef.current = v2SettlementBlockedReason;
  }, [v2SettlementBlockedReason]);
  const [orderTypes, setOrderTypes] = useState<OrderType[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  // Every Employee -- re-added 2026-09-04 for OrderModeModal's Delivery
  // "Assign Delivery Staff" dropdown only (see DriverOption doc comment).
  // Was removed entirely the same day for NewOrderModal's now-gone Waiter
  // select -- that removal stands, this is a separate, narrower use.
  const [employees, setEmployees] = useState<DriverOption[]>([]);
  // The employee this account bills as by default: a bill needs one even when no waiter is picked.
  const [defaultEmployeeId, setDefaultEmployeeId] = useState<number | null>(null);
  useEffect(() => {
    getEmployeeSelection()
      .then((res) => setDefaultEmployeeId(Number(res.data?.data?.employee_id) || null))
      .catch(() => setDefaultEmployeeId(null));
  }, []);
  // Packaging/Delivery fee rates -- fetched from /pos-settings
  // (Option 3, 2026-09-02); config/posFees.ts constants are now only
  // the fallback used before this fetch resolves / if it fails.
  const [posFeeRates, setPosFeeRates] = useState({
    packaging_fee: PACKAGING_FEE_RATE,
    delivery_fee: DELIVERY_FEE_RATE,
  });

  const [activeCategoryId, setActiveCategoryId] = useState<number | string>("all");
  const [menuSections, setMenuSections] = useState<MenuSection[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [menuCuration, setMenuCuration] = useState({ enabled: false, catalogFailed: false });
  // Catalog has its own lifecycle: it renders as soon as ITS request settles,
  // not after tables/employees/customers/etc. have all answered.
  const [catalogStatus, setCatalogStatus] = useState<LoadStatus>("loading");
  const [tablesStatus, setTablesStatus] = useState<LoadStatus>("loading");
  const [orderTypesStatus, setOrderTypesStatus] = useState<LoadStatus>("loading");
  // Compact (<lg) layout shows one pane at a time; ignored at lg and above.
  const [mobileView, setMobileView] = useState<PosPane>("menu");
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);


  const [topSearch, setTopSearch] = useState("");
  const [showImages, setShowImages] = useState(true);
  // Bottom keypad bar (far-left category sidebar / center product grid
  // layout, see reference design): scratch qty typed on the numeric pad,
  // applied to the most-recently-added cart line by ADD/LESS.
  const [qtyDraft, setQtyDraft] = useState("");
  const handleQtyDigit = useCallback((d: string) => {
    setQtyDraft((v) => (v.length >= 3 ? v : v + d));
  }, []);
  const handleQtyBack = useCallback(() => {
    setQtyDraft((v) => v.slice(0, -1));
  }, []);
  const handleQtyClear = useCallback(() => setQtyDraft(""), []);
  const handleApplyQty = useCallback(
    (sign: 1 | -1) => {
      if (cart.length === 0) return;
      const amount = Number(qtyDraft) || 1;
      // The last dish, not an add-on under it: the add-ons follow its quantity.
      const lastLine = [...cart].reverse().find((l) => !l.parent_key) ?? cart[cart.length - 1];
      updateQty(lastLine.line_key, sign * amount);
      setQtyDraft("");
    },
    [cart, qtyDraft, updateQty],
  );
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  // The table grid was opened from the cart, for the order on screen (not to start a new one).
  const [pickingForCurrent, setPickingForCurrent] = useState(false);
  // A table was picked for a new order while unsent items are on screen: asked before they are cleared.
  const [clearUnsentPrompt, setClearUnsentPrompt] = useState<{ payload: NewOrderPayload; count: number } | null>(null);

  // Lightweight payment-method picker for Settle Bill -- Cash / Bank /
  // Due(Credit). No split-payment UI, no cash-tendered validation; just
  // enough for the cashier to record how this bill was paid.
  const [paymentMode, setPaymentMode] = useState<"CASH" | "BANK" | "CREDIT">("CASH");
  // The company's active Payment Modes with a bank (Card, GPay, PhonePe...): each is a button in the payment row and
  // settles into its own bank, so no bank dropdown. The invoice still carries BANK + that bank.
  const [payModes, setPayModes] = useState<{ id: number; name: string; bank_id: number }[]>([]);
  const [payModeId, setPayModeId] = useState<number | null>(null);
  const [banks, setBanks] = useState<{ id: number; name: string; is_primary: boolean; is_default: boolean }[]>([]);
  // The cashier's own pick, if any. Without one the bill settles to the primary bank, so the bank never depends on
  // the order in which the resets between two bills run.
  const [pickedBankId, setBankId] = useState<number | null>(null);
  const bankId = settlementBankId(pickedBankId, banks);
  // Split-tender (2026-09-03): Cash + Card + Due combined on one bill.
  // Backend already supports this end-to-end via InvoiceCreate.payments
  // (see InvoicePaymentSplit / salesInvoiceRule.py) -- this just wires the
  // POS screen up to it. Off by default; paymentMode/bankId above still
  // drive the single-method path.
  const [splitMode, setSplitMode] = useState(false);
  const [splitAmounts, setSplitAmounts] = useState<Record<"CASH" | "BANK" | "CREDIT", string>>({
    CASH: "",
    BANK: "",
    CREDIT: "",
  });
  // SplitPaymentModal.tsx (2026-09-04) -- CartPanel's Split pill opens it
  // when not already split; a second tap on that same pill while split
  // just turns split off again (no modal, matches the old toggle). The
  // "Tap to edit" chip in ActionControls.tsx reopens it to adjust amounts
  // already entered.
  const [splitBankLegs, setSplitBankLegs] = useState<SplitBankLeg[]>([]);
  const [splitModalOpen, setSplitModalOpen] = useState(false);

  const handleToggleSplit = useCallback(() => {
    if (splitMode) {
      setSplitMode(false);
      setSplitAmounts({ CASH: "", BANK: "", CREDIT: "" });
      setSplitBankLegs([]);
    } else {
      setSplitModalOpen(true);
    }
  }, [splitMode]);
  const handleEditSplit = useCallback(() => setSplitModalOpen(true), []);
  const handleConfirmSplit = useCallback(() => {
    setSplitMode(true);
    setSplitModalOpen(false);
  }, []);
  const handleSplitAmountChange = useCallback((mode: "CASH" | "BANK" | "CREDIT", value: string) => {
    setSplitAmounts((prev) => ({ ...prev, [mode]: value }));
  }, []);
  // Customer picker (2026-09-03): avatar+name tap target lives in
  // CartPanel, the actual picker/create-new UI here -- same
  // CustomerModal/CustomerCreationDrawer pair pos.tsx already uses, so the
  // ledger-creation form (account_group, opening balance, etc) isn't
  // reimplemented for this screen.
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showNewCustomerDrawer, setShowNewCustomerDrawer] = useState(false);
  const handleCustomerSelect = useCallback(
    (customer: { id: number; name: string }) => {
      setOrderMeta({ customerId: customer.id, customerName: customer.name });
      setShowCustomerModal(false);
    },
    [setOrderMeta],
  );
  const handleCustomerCreated = useCallback(
    (customer: { id: number; name: string }) => {
      setCustomers((prev) => [...prev, customer]);
      setOrderMeta({ customerId: customer.id, customerName: customer.name });
      setShowNewCustomerDrawer(false);
    },
    [setOrderMeta],
  );

  const [sending, setSending] = useState(false);
  // Synchronous double-click guards (state updates are async) + KOT idempotency store.
  const sendLockRef = useRef(false);
  const settleLockRef = useRef(false);
  const kotStoreRef = useRef(createCheckoutStore<any>());
  // UOM v3 S6: settle key store, same lifecycle as retail POS. A key exists only after the minimum-price
  // approval panel reserved one (enforcement effective); until then Settle Bill sends no key, exactly as before.
  const settleStoreRef = useRef(createCheckoutStore<any>());
  const [settling, setSettling] = useState(false);
  const [lastKot, setLastKot] = useState<any>(null);
  const clearLastKot = useCallback(() => setLastKot(null), []);
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [narrationModalOpen, setNarrationModalOpen] = useState(false);
  // Which mode's OrderModeModal is open, if any -- opened from the
  // CartPanel order-type tab click (see handleOrderTypeChange below),
  // one modal reused across all 4 modes rather than 4 near-duplicate ones.
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [modeModalKind, setModeModalKind] = useState<OrderMode | null>(null);
  const [openItemModalOpen, setOpenItemModalOpen] = useState(false);
  const [kitchens, setKitchens] = useState<{ id: number; name: string }[]>([]);
  // KOT tickets print with the tenant's kitchen-ticket settings, one ticket per kitchen station.
  const kotStations = useMemo(() => Object.fromEntries(kitchens.map((k) => [k.id, k.name])), [kitchens]);
  const { printKot, printCancellation, printRefire, printDelivery, config: kotConfig } = useKotPrint(kotStations);
  // Live kitchen status per sent KOTItem, keyed by KOTItem.id (see
  // CartLine.kot_item_id) -- lets CartPanel show Pending/Cooking/Ready per
  // line instead of a static "SENT" tag. Polled, not pushed -- matches
  // KDSPage.tsx / WaiterOrderScreen.tsx's own 15s poll rather than adding
  // a new websocket/SSE channel for one badge.
  const [itemStatusById, setItemStatusById, kotRefires, reloadKotStatus] = useKotItemStatusPolling(orderMeta.activeKotIds);
  const { dialog: refireDialog, openRefireById } = useRefire(printRefire, reloadKotStatus);

  // Business category (from the logged-in Admin, see [[project_role_categorization_pos_kot_rebuild]])
  // drives Restaurant vs Cafe. Anything other than RESTAURANT (no category
  // set yet, or a non-food category like Grocery/Pharmacy) defaults to the
  // simpler no-table Cafe/counter flow rather than blocking the screen.
  useEffect(() => {
    setActiveRole(businessCategory === "RESTAURANT" ? "RESTAURANT" : "CAFE");
  }, [businessCategory, setActiveRole]);

  // Today's local-midnight -> tomorrow window, same helper WaiterTableGrid.tsx
  // uses -- keeps the two grids' "which KOTs count as running" definition
  // identical (include_active so a still-open ticket from an earlier
  // shift never silently drops off, see GET /kot's include_active
  // semantics, KotRepository.py).
  const todayKotsGate = useRef(createResponseGate());
  const loadTodayKots = useCallback(async () => {
    const isCurrent = todayKotsGate.current.start();
    try {
      const now = new Date();
      const from_date = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const to_date = new Date(new Date(from_date).getTime() + 24 * 60 * 60 * 1000).toISOString();
      // The most the server gives: its default of 50 lost the tables opened first on a busy day.
      const res = await getKots({ from_date, to_date, include_active: true, limit: 200 });
      if (!isCurrent()) return;
      setTodayKots(extractRows(res));
      setTodayKotsLoaded(true);
    } catch (err) {
      console.error(err);
      // Non-fatal -- the table grid falls back to every table Available,
      // the Active Orders panel just shows empty, same as before either
      // feature existed.
    }
  }, []);


  useEffect(() => {
    loadTodayKots();
    // Light poll so a table/ticket opened or settled on another terminal
    // shows up here without the cashier having to do anything -- same
    // idea as the 15s KDS/item-status polls elsewhere on this screen,
    // just a little slower since neither surface is safety-critical.
    const interval = setInterval(loadTodayKots, 20000);
    return () => clearInterval(interval);
  }, [loadTodayKots]);

  // Something changed on the floor (a round, a Ready, a bill request, a sold-out dish): ask at once, not in 20 s.
  const { print: kitchenPrint, reloadFloor } = useFloorAlerts({
    onSoldOut: setSoldOut,
    onFloorChanged: useCallback(() => {
      void loadTodayKots();
      reloadKotStatus();
    }, [loadTodayKots, reloadKotStatus]),
  });

  // Refresh right when the cashier opens the Dine In tab so a table
  // that just got occupied/freed on another terminal shows correctly,
  // not whatever was true at page load or the last refresh.
  useEffect(() => {
    if (modeModalOpen && modeModalKind === "DINE_IN") {
      loadTodayKots();
    }
  }, [modeModalOpen, modeModalKind, loadTodayKots]);

  // Table-less (Takeaway/Delivery/Online) active tickets -- the surface
  // Part 2 asked for, so the cashier can jump back into one straight from
  // this screen instead of navigating to KotListPage.tsx.
  //
  // 2026-09-04: was filtering on table_id == null alone -- that's a proxy,
  // not the real rule, and let a Dine In KOT through if its table_id ever
  // ended up null (table deleted/unassigned after the KOT was created,
  // table_id not required by the schema). Kot itself has no order_mode
  // field (see KotRepository._serialize -- only order_type_id/
  // order_type_name), so resolve each KOT's real mode through orderTypes
  // the same way orderModeForMode() does, and gate on that explicitly.
  // Dine In is excluded outright (already visible/pickable via the table
  // grid); Takeaway/Delivery/Online are the only modes let through, so an
  // order type with no mode configured (order_mode null) doesn't leak in
  // either.
  const activeOrders = useMemo(() => {
    const modeById = new Map(orderTypes.map((o: any) => [o.id, o.order_mode as string | null]));
    const open = todayKots.filter((k: any) => {
      if (k.is_cancelled || k.billing_state === "fully_billed" || k.merged_into_kot_id != null || kotHasNoActiveItems(k)) return false;
      const mode = modeById.get(k.order_type_id) ?? null;
      return mode === "Takeaway" || mode === "Delivery" || mode === "Online";
    });
    // One row per order, not per kitchen round: tapping it loads every open round.
    return groupKotsByOrder(open as any[]).map((rounds: any[]) => {
      const first = rounds[0];
      return {
        id: first.id as number,
        kot_no: rounds.map((k) => k.kot_no).filter(Boolean).join(", "),
        order_type_name: (first.order_type_name as string | null) ?? null,
        customer_name: (first.customer_name as string | null) ?? null,
        token_number: (first.order_meta_json?.token_number as string | undefined) ?? null,
        is_cod: modeById.get(first.order_type_id) === "Delivery" && first.order_meta_json?.is_cod !== false,
        driver_name: (first.order_meta_json?.driver_name as string | undefined) ?? null,
        grand_total: openOrderAmount(rounds),
        billing_state: (rounds.some((k) => k.billing_state === "partially_billed")
          ? "partially_billed"
          : first.billing_state) as "not_billed" | "partially_billed" | "fully_billed",
      };
    });
  }, [todayKots, orderTypes]);

  const resumeKot = usePosOrderStore((s) => s.resumeKot);
  // Tapping an Occupied table on NewOrderModal.tsx's full-screen grid
  // (2026-09-04) -- merges ALL of that table's currently-running KOTs
  // into the cart (see posOrderStore.resumeTableKots), not just resumeKot's
  // single one, since a table can have a second open KOT from a later
  // round of items sent before the first was billed.
  const resumeTableKots = usePosOrderStore((s) => s.resumeTableKots);

  // Loads a previously-punched Takeaway/Delivery/Online ticket back into
  // this screen as the live order (see posOrderStore.resumeKot) -- refuses
  // when the cashier already has something in progress here so a stray
  // tap can't silently discard an unsent/unsettled order.
  const { canTransferTables, handleOpenTransfer, transferModalOpen, setTransferModalOpen } = useTableTransfer({
    activeRole, cart, activeKotIds: orderMeta.activeKotIds, discardDraftIfAny, resetOrder, clearLastKot, loadTodayKots,
  });

  const handleResumeOrder = useCallback(
    (id: number) => {
      if (cart.length > 0 || orderMeta.activeKotIds.length > 0) {
        toast.error("Finish or hold the current order before opening another one");
        return;
      }
      const kot = todayKots.find((k: any) => k.id === id);
      if (!kot) {
        toast.error("That order isn't available anymore -- refreshing");
        loadTodayKots();
        return;
      }
      const orderType = orderTypes.find((o) => o.id === kot.order_type_id) ?? null;
      clearPosOrder();
      const rounds = roundsOfSameOrder(todayKots as any[], id);
      if (rounds.length > 1) resumeTableKots(rounds, orderType);
      else resumeKot(kot, orderType);
      toast.success(`Loaded ${rounds.length > 1 ? rounds.map((k: any) => k.kot_no).join(", ") : kot.kot_no || "order"}`);
    },
    [cart, orderMeta.activeKotIds, todayKots, orderTypes, resumeKot, resumeTableKots, loadTodayKots, clearPosOrder],
  );

  // Search box: matches today's OPEN KOTs already loaded for this screen
  // (kot no / table / customer / token). The backend has no KOT-number or bill
  // search endpoint, so this deliberately does not claim to search bills.
  const kotSearchResults = useMemo(() => {
    const needle = topSearch.trim().toLowerCase();
    if (!needle) return [];
    return todayKots
      .filter((k: any) => !k.is_cancelled && k.billing_state !== "fully_billed" && k.merged_into_kot_id == null && !kotHasNoActiveItems(k))
      .filter((k: any) =>
        [k.kot_no, k.table_name, k.customer_name, k.order_meta_json?.token_number]
          .some((v) => v != null && String(v).toLowerCase().includes(needle)),
      )
      .slice(0, 8)
      .map((k: any) => ({
        id: k.id as number,
        kot_no: String(k.kot_no ?? `#${k.id}`),
        detail: [k.table_name, k.customer_name, k.order_meta_json?.token_number].filter(Boolean).join(" · "),
      }));
  }, [topSearch, todayKots]);

  const handleSelectSearchResult = useCallback(
    (id: number) => {
      handleResumeOrder(id);
      setTopSearch("");
    },
    [handleResumeOrder],
  );

  const loadTables = useCallback(async () => {
    setTablesStatus("loading");
    try {
      const res = await readWithRetry(() => getTables({ forPos: true }));
      setTables(
        extractRows(res).map((t: any) => ({
          id: t.id,
          name: t.name,
          floor_name: t.floor_name ?? null,
          section_name: t.section_name ?? null,
          number_of_chairs: t.number_of_chairs ?? null,
          branch_id: t.branch_id ?? null,
        })),
      );
      setTablesStatus("ready");
    } catch (err) {
      console.error(err);
      setTablesStatus("error");
    }
  }, []);

  const loadOrderTypes = useCallback(async () => {
    setOrderTypesStatus("loading");
    try {
      const res = await readWithRetry(() => getOrderTypes());
      setOrderTypes(
        extractRows(res).map((o: any) => ({
          id: o.id,
          name: o.name,
          order_mode: o.order_mode,
        })),
      );
      setOrderTypesStatus("ready");
    } catch (err) {
      console.error(err);
      setOrderTypesStatus("error");
    }
  }, []);

  useRestaurantScreenData({
    loadTables, loadOrderTypes, setMenuCuration, setProducts, setCatalogStatus, setMenuSections, setFavorites,
    setPopularItems, setBundles, setCategories, setKitchens, setChargesV2, setKitchenMode, setPosFeeRates,
    setEmployees, setCustomers, setBanks, setPayModes,
  });

  // Switching to another order starts from Cash: a Card/Due/split pick made on
  // the previous order must not carry over (stale Due is a mis-bill risk).
  const prevOrderIdentity = useRef(orderIdentity(orderMeta.activeKotIds, orderMeta.tableId));
  useEffect(() => {
    const next = orderIdentity(orderMeta.activeKotIds, orderMeta.tableId);
    const prev = prevOrderIdentity.current;
    prevOrderIdentity.current = next;
    if (!shouldResetPaymentSelection(prev, next)) return;
    setPaymentMode("CASH");
    setBankId(null);
    setPayModeId(null);
    setSplitMode(false);
    setSplitAmounts({ CASH: "", BANK: "", CREDIT: "" });
      setSplitBankLegs([]);
  }, [orderMeta.activeKotIds, orderMeta.tableId]);

  // Default order type once the tenant's real order types are loaded --
  // Restaurant defaults to Dine In, Cafe to Takeaway; never
  // substituted by the first type; resumed orders keep their own type.
  useEffect(() => {
    const match = pickDefaultOrderType({
      current: orderMeta.orderType,
      orderTypes,
      activeRole,
      activeKotCount: orderMeta.activeKotIds.length,
    });
    if (match) setOrderMeta({ orderType: match });
  }, [orderTypes, activeRole, orderMeta.orderType, orderMeta.activeKotIds.length, setOrderMeta]);

  // Table is only mandatory for Restaurant + Dine In -- Takeaway/Delivery/
  // Online orders raised from a Restaurant tenant don't need a table, and
  // Cafe never requires one (counter token instead).
  const isDineIn = orderMeta.orderType?.order_mode === "Dine In";
  const tableSatisfied = !isDineIn || orderMeta.tableId != null;
  const canSendToKot =
    activeRole === "RESTAURANT" &&
    tableSatisfied &&
    hasSendableUnsentLines(cart);
  const canSettleBill = cart.length > 0;

  // Order-mode payload builders live in restaurantOrderMeta.ts; these keep the
  // zero-argument shape the handlers below already use.
  const buildOrderMetaJsonWithNarration = useCallback(
    () => orderMetaJsonWithNarrationFor(orderMeta),
    [orderMeta],
  );
  const buildKotModeTag = useCallback(() => kotModeTagFor(orderMeta), [orderMeta]);
  const buildPackagingNote = useCallback(() => packagingNoteFor(orderMeta), [orderMeta]);

  // Tab click on CartPanel's Dine In/Takeaway/Delivery/Online strip --
  // commits the OrderType switch immediately (so the tab highlight is
  // responsive) and, when that mode has details to collect, opens
  // OrderModeModal for them right after. Cancelling the modal leaves the
  // OrderType switched but the mode-specific fields/fee lines untouched
  // from whatever they were before.
  //
  // Dine In is the one exception: table assignment only happens through
  // NewOrderModal's full-screen grid, which also knows how to resume an
  // Occupied table's running KOTs (posOrderStore.resumeTableKots). Tapping
  // DINE IN without a table opens that grid for the order on screen; what
  // happens to its items is decided in tablePick.ts.
  // POS-CHARGES-01: create the V2 order on first need, otherwise sync its mode.
  const ensurePosOrder = useCallback(
    async (kind: string | null | undefined): Promise<PosOrder | null> => {
      if (!chargesV2) return null;
      const mode = ((kind ?? "DINE_IN").toLowerCase()) as PosOrderMode;
      try {
        if (!posOrder) {
          // KOTs already sent keep their own order. A second one would hold the charges and could never be settled.
          const link = sentOrderLink(orderMeta.activeKotIds ?? [], todayKots as KotLink[]);
          if (link.kind === "linked") {
            const existing = await getPosOrder(link.orderId);
            setPosOrder(existing);
            return existing;
          }
          if (link.kind === "unlinked") return null;
          if (link.kind === "unknown") throw new Error("This order is still loading. Try again in a moment");
          // Single-flight: a double click / KOT send racing "+ Add Charge"
          // must not create two draft orders.
          if (!posOrderInFlight.current) {
            const startEpoch = orderEpoch.current;
            posOrderInFlight.current = createGuardedOrder({
              create: () =>
                createPosOrder({
                  order_mode: mode,
                  table_id: orderMeta.tableId ?? null,
                  table_no: orderMeta.tableName ?? orderMeta.tokenNumber ?? null,
                }),
              isCurrent: () => orderEpoch.current === startEpoch,
              adopt: setPosOrder,
              // Screen was reset/replaced while the draft was being created:
              // do not resurrect it; void the orphan and say so if that fails.
              discardStale: (o) =>
                discardPosOrder(o.id, o.version).catch(() =>
                  toast.error("An unused draft order could not be discarded; it will expire on its own"),
                ),
            }).finally(() => {
              posOrderInFlight.current = null;
            });
          }
          return await posOrderInFlight.current;
        }
        if (posOrder.order_mode !== mode) {
          const o = await changePosOrderMode(posOrder.id, mode, posOrder.version);
          setPosOrder(o);
          return o;
        }
        return posOrder;
      } catch (e: unknown) {
        if (e instanceof StaleOrderError) throw e; // screen was cleared meanwhile; nothing to tell the cashier
        const answer = (e as { response?: { status?: number; data?: { detail?: unknown } } })?.response;
        const detail = answer?.data?.detail;
        if (answer?.status === 409 && posOrder) void getPosOrder(posOrder.id).then(setPosOrder).catch(() => undefined);
        toast.error(
          typeof detail === "string" ? detail
            : e instanceof Error && !("response" in e) && !("isAxiosError" in e) ? e.message
              : "Could not update order charges",
        );
        throw e;
      }
    },
    [chargesV2, posOrder, orderMeta.tableId, orderMeta.tableName, orderMeta.tokenNumber, orderMeta.activeKotIds, todayKots],
  );

  // POS-CHARGES-01: after a resume / recall / reload, reattach the V2 order
  // (and its saved charges) from the active KOTs' server-side pos_order_id.
  useEffect(() => {
    if (!chargesV2 || posOrder) return;
    const ids = orderMeta.activeKotIds ?? [];
    if (ids.length === 0) return;
    const linked = (todayKots as Array<{ id: number; pos_order_id?: number | null }>).find(
      (k) => ids.includes(k.id) && k.pos_order_id,
    );
    if (!linked) return;
    let cancelled = false;
    getPosOrder(linked.pos_order_id as number)
      .then((o) => {
        if (!cancelled && o.status === "open") setPosOrder(o);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [chargesV2, posOrder, orderMeta.activeKotIds, todayKots]);

  // Order type before a tab click opened the details dialog; Cancel puts it back (a Delivery tab with no customer
  // or address behind it is not a usable state). modeConfirmed tells Confirm's own close apart from Cancel.
  const typeBeforeModal = useRef<typeof orderMeta.orderType>(null);
  const modeConfirmed = useRef(false);
  const canPickTable = activeRole === "RESTAURANT" && orderMeta.activeKotIds.length === 0;
  const handlePickTable = useCallback(() => {
    setPickingForCurrent(true);
    setOrderModalOpen(true);
  }, []);
  const handleOrderTypeChange = useCallback(
    (ot: (typeof orderTypes)[number]) => {
      const kind = orderModeForMode(ot.order_mode);
      const needsDetails = !!kind && kind !== "DINE_IN";
      if (needsDetails && kind) {
        // Keep current order type until user confirms the modal (so Cancel never leaves Delivery/Takeaway flashing).
        typeBeforeModal.current = ot;
        modeConfirmed.current = false;
        setModeModalKind(kind);
        setModeModalOpen(true);
      } else {
        setOrderMeta({ orderType: ot });
        if (kind === "DINE_IN" && canPickTable) {
          // A takeaway or delivery order that turned into dine-in keeps no automatic fee.
          if (!chargesV2) {
            setFeeLine("packaging", "Packaging Charge", null);
            setFeeLine("delivery", "Delivery Charge", null);
          }
          if (orderMeta.tableId == null) handlePickTable();
        }
        // The automatic charges of an order that has begun go with its mode.
        if (chargesV2 && posOrder && kind) void ensurePosOrder(kind).catch(() => undefined);
      }
    },
    [setOrderMeta, setFeeLine, chargesV2, posOrder, ensurePosOrder, orderMeta.tableId, canPickTable, handlePickTable],
  );
  const handleCancelOrderMode = useCallback(() => {
    setModeModalOpen(false);
    typeBeforeModal.current = null;
  }, []);

  const orderModeInitial: OrderModePayload = {
    tableId: orderMeta.tableId,
    tableName: orderMeta.tableName,
    coverCount: orderMeta.coverCount,
    customerName: orderMeta.customerName,
    customerPhone: orderMeta.customerPhone,
    tokenNumber: orderMeta.tokenNumber,
    deliveryAddress: orderMeta.deliveryAddress,
    isCod: orderMeta.isCod,
    driverId: orderMeta.driverId,
    driverName: orderMeta.driverName,
    aggregatorPlatform: orderMeta.aggregatorPlatform,
    platformOrderId: orderMeta.platformOrderId,
    riderPickupPin: orderMeta.riderPickupPin,
  };

  // OrderModeModal confirm -- merges the mode-specific fields into
  // orderMeta and auto-adds/removes the Packaging/Delivery charge lines
  // per spec (Packaging: Takeaway + Delivery, Delivery Fee: Delivery
  // only). A customer picked here also becomes the order's linked
  // customer (matches NewOrderModal's own customerId/customerName pair)
  // when the phone typed matched an existing one.
  const handleConfirmOrderMode = useCallback(
    (payload: OrderModePayload, extras?: { deliveryFee: number }) => {
      const matchedCustomer =
        payload.customerPhone
          ? customers.find((c) => c.phone && c.phone === payload.customerPhone)
          : undefined;

      // A takeaway or delivery order must not hold the table picked while it was still dine-in.
      const dropTable = modeModalKind !== "DINE_IN" && orderMeta.activeKotIds.length === 0;
      const confirmedType = typeBeforeModal.current;
      typeBeforeModal.current = null;
      setOrderMeta({
        ...(confirmedType ? { orderType: confirmedType } : {}),
        tableId: dropTable ? null : payload.tableId,
        tableName: dropTable ? null : payload.tableName,
        coverCount: payload.coverCount,
        customerName: payload.customerName || orderMeta.customerName,
        customerId: linkedCustomerId(orderMeta, payload.customerName, matchedCustomer?.id),
        customerPhone: payload.customerPhone,
        tokenNumber: payload.tokenNumber || orderMeta.tokenNumber,
        deliveryAddress: payload.deliveryAddress,
        isCod: payload.isCod,
        driverId: payload.driverId,
        driverName: payload.driverName,
        aggregatorPlatform: payload.aggregatorPlatform,
        platformOrderId: payload.platformOrderId,
        riderPickupPin: payload.riderPickupPin,
      });

      if (chargesV2) {
        // V2: no fee lines. An EXISTING order gets the new mode, and with it
        // the server swaps its automatic charges (the order itself is created
        // with the first KOT round).
        if (posOrder) void ensurePosOrder(modeModalKind).catch(() => undefined);
      } else {
        setFeeLine(
          "packaging",
          "Packaging Charge",
          modeModalKind === "TAKEAWAY" || modeModalKind === "DELIVERY" ? posFeeRates.packaging_fee : null,
        );
        setFeeLine(
          "delivery",
          "Delivery Charge",
          modeModalKind === "DELIVERY" ? (extras?.deliveryFee ?? posFeeRates.delivery_fee) : null,
        );
      }

      // Already in the kitchen: the KOT holds its own copy, so save the change there too. Otherwise a rider
      // picked now is gone when the order is reopened, here or on another terminal.
      const sentKotIds = orderMeta.activeKotIds;
      if (modeModalKind === "DELIVERY" && sentKotIds.length > 0) {
        void (async () => {
          try {
            for (const id of sentKotIds) {
              await updateKotDelivery(id, {
                driver_id: payload.driverId,
                is_cod: payload.isCod !== false,
                delivery_address: payload.deliveryAddress,
                customer_phone: payload.customerPhone,
              });
            }
          } catch (err: unknown) {
            const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
            toast.error(typeof detail === "string" ? detail : "Delivery details not saved. Open Delivery and confirm again.");
          }
          void loadTodayKots();
        })();
      }

      modeConfirmed.current = true;
      setModeModalOpen(false);
    },
    [customers, orderMeta.activeKotIds, orderMeta.customerId, orderMeta.customerName, orderMeta.tokenNumber, loadTodayKots, modeModalKind, posFeeRates, setOrderMeta, setFeeLine, chargesV2, ensurePosOrder, posOrder],
  );

  // Rider-facing slip -- Delivery/Online orders only (see ActionControls'
  // showDeliverySlip prop below). Uses whatever's already been sent to the
  // kitchen (lastKot) for KOT No/date; grand_total comes from cart totals
  // live rather than waiting on a settled Invoice, since the cashier may
  // want to hand the slip to the rider before Settle Bill runs.
  const handlePrintDeliverySlip = useCallback(() => {
    void printDelivery({
      // A reopened order has no "last KOT" on this screen, but it knows its own KOT numbers.
      kot_no: orderMeta.activeKotNos.join(", ") || lastKot?.kot_no,
      order_date: lastKot?.kot_date || new Date().toISOString(),
      mode_tag: buildKotModeTag(),
      customer_name: orderMeta.customerName,
      customer_phone: orderMeta.customerPhone,
      delivery_address: orderMeta.deliveryAddress,
      aggregator_platform: orderMeta.aggregatorPlatform,
      platform_order_id: orderMeta.platformOrderId,
      rider_pickup_pin: orderMeta.riderPickupPin,
      // Delivery only: the slip says "collect" unless the cashier marked the order already paid.
      // Online orders are paid to the platform, so nothing is collected.
      is_cod: isCodOrder(orderMeta),
      // What the rider collects is the rounded payable amount, the same figure as the bill's grand total.
      grand_total: cartPayable,
      item_count: cart.filter((l) => !l.isFeeLine).length,
    });
  }, [cart, orderMeta, lastKot, buildKotModeTag, printDelivery, cartPayable]);

  // `browserPrints`: the caller prints this KOT here afterwards (printSentKot), so the server names what is left to print.
  const sendToKot = useCallback(
    async (silent = false, browserPrints = false) => {
      const unsent = cart.filter((l) => !l.sentToKot);
      // Charge-only (packaging / delivery / manual charge) is not a KOT.
      if (!hasSendableUnsentLines(unsent)) return null;

      // V2: make sure the order record exists and link this KOT round to it.
      // An earlier send with an unknown outcome is resumed (same key + exact payload)
      // while the unsent lines are unchanged; if the order changed, warn once instead
      // of silently creating a second KOT.
      const kotContent = {
        items: buildKotItems(unsent),
        combos: unsent.filter((l) => l.isComboParent && l.bundle_id != null).map((l) => [l.bundle_id, l.qty]),
        order_type_id: orderMeta.orderType?.id,
        table_id: orderMeta.tableId,
        token: orderMeta.tokenNumber,
        customer_id: orderMeta.customerId,
        waiter_id: orderMeta.waiterId,
        narration: orderMeta.narration,
      };
      const resumed = kotStoreRef.current.resume(kotContent);
      if (resumed.kind === "conflict") {
        throw Object.assign(
          new Error(
            "The order changed after a KOT send that was not confirmed. Check the KOT list for the earlier KOT, then press Send again to send the changed order.",
          ),
          { kotWarning: true },
        );
      }

      let kotKey: string;
      let payload: any;
      let v2Order: { id: number } | null = null;
      if (resumed.kind === "resume") {
        kotKey = resumed.key;
        payload = resumed.payload;
        if (payload.pos_order_id) v2Order = { id: payload.pos_order_id };
      } else {
        v2Order = chargesV2
          ? await ensurePosOrder(orderModeForMode(orderMeta.orderType?.order_mode) ?? "DINE_IN")
          : null;

        const unsentCombos = unsent
          .filter((l) => l.isComboParent && l.bundle_id != null)
          .map((l) => ({
            bundle_id: l.bundle_id as number,
            qty: l.qty,
          }));

        payload = {
        pos_order_id: v2Order?.id,
        declined_offer_campaign_ids: declinedOfferCampaignIds,
        selected_bundle_ids: selectedBundleIds,
        customer_id: orderMeta.customerId ?? undefined,
        customer_name: orderMeta.customerName ?? undefined,
        phone: orderMeta.customerPhone || undefined,
        employee_id: orderMeta.waiterId ?? undefined,
        order_type_id: orderMeta.orderType?.id,
        order_type_name: orderMeta.orderType?.name,
        table_id: activeRole === "RESTAURANT" ? orderMeta.tableId ?? undefined : undefined,
        table_name: activeRole === "RESTAURANT" ? orderMeta.tableName ?? undefined : undefined,
        table_no: activeRole === "CAFE" ? orderMeta.tokenNumber || undefined : undefined,
        // Was hardcoded "INR" for every tenant -- now the tenant's own
        // resolved currency (backend still derives/validates it too, see
        // utils.countryConfig.resolve_tenant_currency, as the safety net).
        currency: await getTenantCurrency(),
        tax_mode: "exclusive",
        order_meta_json: buildOrderMetaJsonWithNarration(),
        items: buildKotItems(unsent),
        combos: unsentCombos,
        };
        kotKey = kotStoreRef.current.start(kotContent, payload).key;
      }

      let res: any;
      try {
        res = await createKot({ ...payload, idempotency_key: kotKey }, undefined, browserPrints);
      } catch (err: any) {
        const uncertain = isUncertainOutcome(err);
        kotStoreRef.current.settle(uncertain ? "uncertain" : "rejected");
        if (uncertain) err.kotUncertain = true;
        throw err;
      }
      kotStoreRef.current.settle("success");
      const kot = res?.data?.data ?? res?.data;
      // Pass the server response's items[] straight through -- see
      // markCartSentToKot in posOrderStore.ts. Never recompute an offer
      // rate here; the backend already resolved and persisted it.
      markCartSentToKot(kot.id, kot.kot_no, kot?.items ?? []);
      // Ownership of the new KOT is known from the response -- add it to the
      // loaded list now so the V2 settlement guard does not report
      // "ownership unresolved" until the next poll (see withKnownKot).
      // A poll already in flight predates this KOT; drop it and fetch a fresh list.
      todayKotsGate.current.barrier();
      setTodayKots((prev) => withKnownKot(prev, kot));
      void loadTodayKots();
      // First KOT round promotes a V2 draft to open (new version) -- refresh.
      if (v2Order) void getPosOrder(v2Order.id).then(setPosOrder).catch(() => undefined);
      setLastKot(kot);
      if (!silent) toast.success(`Sent to kitchen — KOT ${kot.kot_no}`);
      return kot;
    },
    [cart, orderMeta, activeRole, buildKotItems, buildOrderMetaJsonWithNarration,
      markCartSentToKot, chargesV2, ensurePosOrder, declinedOfferCampaignIds, selectedBundleIds, loadTodayKots],
  );

  // The kitchen tickets of a KOT just sent, off its own data (not the lastKot state var, which is not updated yet in
  // this same tick) so they can't show a stale KOT no. Stations of the outlet's print PC are not printed here.
  const printSentKot = useCallback((kot: any, silent = false) => {
    const kitchenItems = kot.items ? buildKitchenTicketItemsFromKot(kot.items) : null;
    if (kitchenItems && kitchenItems.length === 0) {
      if (!silent) toast.success(`Direct-service items only — no kitchen ticket (KOT ${kot.kot_no})`);
      return;
    }
    const items = leftForBrowser(kitchenItems ?? buildKitchenTicketItems(cart, directProductIds), kot);
    if (items.length === 0) return;
    printKot({
      kot_no: kot.kot_no,
      kot_date: kot.kot_date,
      order_type_name: orderMeta.orderType?.name,
      table_name: orderMeta.tableName,
      table_no: orderMeta.tokenNumber,
      customer_name: orderMeta.customerName,
      waiter_name: orderMeta.waiterName,
      mode_tag: buildKotModeTag(),
      packaging_note: buildPackagingNote(),
      narration: orderMeta.narration || undefined,
      items,
    });
  }, [orderMeta, cart, buildKotModeTag, buildPackagingNote, directProductIds, printKot]);

  // KOT + immediate ticket print -- same send-to-kitchen action as above.
  const sendKotAndPrint = useCallback(async () => {
    if (!canSendToKot || sending || sendLockRef.current) return;
    sendLockRef.current = true;
    setSending(true);
    try {
      const kot = await sendToKot(false, true);
      if (kot) printSentKot(kot);
    } catch (err) {
      console.error(err);
      toast.error(kotSendFailureMessage(err));
    } finally {
      sendLockRef.current = false;
      setSending(false);
    }
  }, [canSendToKot, sending, sendToKot, printSentKot]);

  const sendKotOnly = useCallback(async () => {
    if (!canSendToKot || sending || sendLockRef.current) return;
    sendLockRef.current = true;
    setSending(true);
    try {
      await sendToKot(false);
    } catch (err) {
      console.error(err);
      toast.error(kotSendFailureMessage(err));
    } finally {
      sendLockRef.current = false;
      setSending(false);
    }
  }, [canSendToKot, sending, sendToKot]);

  // Printer-only kitchen: the slip is the kitchen's only signal, so plain "Send to KOT" prints it too.
  // Counter-only never prints; screen kitchens keep the separate KOT + PRINT button.
  const handleSendToKot = shouldAutoPrintKot(kitchenMode) ? sendKotAndPrint : sendKotOnly;
  const handleSendToKotAndPrint = sendKotAndPrint;

  const { openPrintForm } = usePrintModal();

  // Customer bill print (Batch 4B). Settle & Print parks the PERSISTED invoice
  // here until the cashier picks a printer type (PrinterTypeDialog honours the
  // tenant's "ask printer type" setting). Printing is read-only: it never
  // calls an invoice/payment/stock/KOT write.
  const [billToPrint, setBillToPrint] = useState<{ invoice: RestaurantInvoice; live: RestaurantLiveMeta } | null>(null);
  const [billHistoryOpen, setBillHistoryOpen] = useState(false);

  // Bank id -> Payment Mode name, so a bank bill prints GPay / PhonePe / Bank instead of a bare "BANK".
  const payModeNames = useMemo(
    () => Object.fromEntries(payModes.map((m) => [m.bank_id, m.name])) as Record<number, string>,
    [payModes],
  );
  const handlePrintBill = useCallback(
    async (mode: PrintMode) => {
      const target = billToPrint;
      setBillToPrint(null);
      if (!target) return;
      try {
        openPrintForm("invoice", {
          ...(await buildRestaurantBillPrintSnapshot(target.invoice, banks, target.live, payModeNames)),
          _printMode: mode,
        });
      } catch (err) {
        console.error(err);
        toast.error("Invoice saved, but the print preview failed to load");
      }
    },
    [billToPrint, banks, openPrintForm, payModeNames],
  );

  const handleSettleBill = useSettleBill({
    canSettleBill, settling, setSettling, settleLockRef, v2SettlementBlockedRef, setNotReadyPrompt, kitchenMode, cart, itemStatusById, splitMode, splitAmounts, splitBankLegs, paymentMode, orderMeta, bankId, cartPayable, posOrder, setPosOrder, settleStoreRef, sendToKot, printSentKot, chargesV2, todayKots, billQtyByKotItem, setBillQtyByKotItem, defaultEmployeeId, buildOrderMetaJsonWithNarration, setBillToPrint, applyKotBilling, setOrderMeta, loadTodayKots, resetOrder, clearLastKot, setPaymentMode, setBankId, setPayModeId, setSplitMode, setSplitAmounts, setSplitBankLegs, cartSubtotal, banks, cartGrandTotal, screenCharges: bill.charges,
  });

  const { heldOrders, handleHold, handleResumeHeld, handleDeleteHeld } = useRestaurantHeldOrders({
    cart, orderMeta, activeRole, holdBlockedReason: v2HoldBlockedReason, resetOrder, clearPosOrder, onOrderParked: clearLastKot,
  });


  const handleAddOpenItem = useCallback(
    (input: OpenItemInput) => {
      addOpenItem(input);
      setOpenItemModalOpen(false);
    },
    [addOpenItem],
  );

  // "Discard" clears the LOCAL, unsent draft only -- it must never touch
  // a KOT that's already been sent to the kitchen (2026-09-04 critical fix:
  // this used to call cancelKot() on every id in orderMeta.activeKotIds
  // first, which actually cancelled/voided already-sent KOTs on the
  // backend and restored their stock -- tapping Discard on an occupied
  // Dine-In table was silently deleting real kitchen tickets, not just
  // clearing the screen). resetOrder() is purely local React state
  // (cart/orderMeta) -- there is no backend draft/invoice to delete at
  // this stage regardless of activeKotIds, since an invoice only gets
  // created at Settle Bill and a KOT only gets created by Send to KOT.
  // Any already-sent KOTs for this table are untouched on the backend and
  // stay reachable later (tap the table again -- NewOrderModal's Occupied
  // path, posOrderStore.resumeTableKots, reloads them). Voiding an actual
  // sent KOT is a deliberately separate, restricted action that lives on
  // the KOT List/Detail screens, not here.
  const handleDiscard = useCallback(async () => {
    // V2 draft: clear the screen only after the server confirmed the discard.
    if (!(await discardDraftIfAny())) return;
    resetOrder();
    setLastKot(null);
    // Clear also drops the payment choice: a split left over from the cleared bill would show stale amounts
    // (and a negative "remaining") against the next, empty order.
    setPaymentMode("CASH");
    setBankId(null);
    setPayModeId(null);
    setSplitMode(false);
    setSplitAmounts({ CASH: "", BANK: "", CREDIT: "" });
    setSplitBankLegs([]);
  }, [resetOrder, discardDraftIfAny]);

  const handleCancelActiveKot = useCallback(() => {
    if (orderMeta.activeKotIds.length === 0) return;
    setCancellationTarget({
      type: "kot",
      kotIds: orderMeta.activeKotIds,
      kotNos: orderMeta.activeKotNos || orderMeta.activeKotIds.map((id) => `#${id}`),
    });
    setCancellationModalOpen(true);
  }, [orderMeta.activeKotIds, orderMeta.activeKotNos]);

  const owningKotId = useCallback(
    (line: CartLine): number | null => {
      let kotId: number | null = null;
      if (line.line_key?.startsWith("kot::")) {
        const parts = line.line_key.split("::");
        const parsed = Number(parts[1]);
        if (!isNaN(parsed) && parsed > 0) kotId = parsed;
      }
      if (!kotId) {
        const found = todayKots.find((k: any) =>
          k.items?.some((i: any) => i.id === line.kot_item_id),
        );
        if (found) kotId = found.id;
      }
      if (!kotId && orderMeta.activeKotIds.length > 0) {
        kotId = orderMeta.activeKotIds[0];
      }
      if (!kotId) toast.error("Could not identify owning KOT for this item");
      return kotId;
    },
    [todayKots, orderMeta.activeKotIds],
  );

  const handleVoidSentItem = useCallback(
    (line: CartLine) => {
      if (!line.sentToKot || !line.kot_item_id) return;
      const kotId = owningKotId(line);
      if (!kotId) return;
      setCancellationTarget({
        type: "item",
        kotId,
        itemId: line.kot_item_id,
        itemName: [line.product_name, ...addonsOf(cart, line.line_key).map((l) => l.product_name)].join(" + "),
        qty: line.qty,
      });
      setCancellationModalOpen(true);
    },
    [owningKotId, cart],
  );

  const handleRefireItem = useCallback(
    (line: CartLine) => {
      const kotId = owningKotId(line);
      if (kotId && line.kot_item_id) void openRefireById(kotId, line.kot_item_id);
    },
    [owningKotId, openRefireById],
  );

  const handleConfirmCancellation = useCallback(
    async (reason: string) => {
      if (!cancellationTarget) return;
      setCancellationLoading(true);
      const printsHere = shouldAutoPrintKot(kitchenMode);
      try {
        if (cancellationTarget.type === "kot") {
          const slips: { kot: any; items: ReturnType<typeof buildKotCancelItems> }[] = [];
          try {
            for (const id of cancellationTarget.kotIds) {
              const kot = (await cancelKot(id, { reason }, printsHere)).data?.data;
              slips.push({ kot, items: leftForBrowser(buildKotCancelItems(kot), kot) });
            }
          } finally {
            // Also when a later round is refused: the kitchen must hear of the ones that are cancelled.
            if (printsHere) printCancellation(slips, reason);
          }
          toast.success(
            cancellationTarget.kotIds.length > 1
              ? "All active KOT rounds cancelled"
              : `KOT ${cancellationTarget.kotNos.join(", ")} cancelled`,
          );
          resetOrder();
          setLastKot(null);
          await loadTodayKots();
        } else if (cancellationTarget.type === "item") {
          const { data: voided } = await updateKotItemStatus(
            cancellationTarget.kotId,
            cancellationTarget.itemId,
            "cancelled",
            { reason },
            printsHere,
          );
          if (printsHere) {
            const items = leftForBrowser(buildKotCancelItems(voided?.data, cancellationTarget.itemId), voided?.data);
            printCancellation([{ kot: voided?.data, items }], reason);
          }
          toast.success(`Item "${cancellationTarget.itemName}" voided`);
          await loadTodayKots();
          // The server voids the dish with its open add-ons; one already cooked or billed stays on the order.
          const lines: any[] = voided?.data?.items ?? [];
          const gone = new Set([cancellationTarget.itemId, ...lines
            .filter((i) => i.parent_line_id === cancellationTarget.itemId && i.line_status === "cancelled").map((i) => i.id)]);
          const kept = lines.filter((i) => i.parent_line_id === cancellationTarget.itemId && i.line_status !== "cancelled");
          if (kept.length > 0) toast(`Still on the order: ${kept.map((i) => i.product_name).join(", ")}`, { duration: 8000 });
          setItemStatusById((prev) => ({ ...prev, ...Object.fromEntries([...gone].map((id) => [id, "cancelled"])) }));
          usePosOrderStore.setState((state) => ({ cart: state.cart.filter((l) => l.kot_item_id == null || !gone.has(l.kot_item_id)) }));
          if (orderMeta.tableId) {
            const refreshed = await getKots({ customer_id: undefined, include_active: true });
            const rows = extractRows(refreshed);
            const running = kotsForTable(rows, orderMeta.tableId);
            if (running.length > 0) {
              resumeTableKots(running, orderMeta.orderType);
            } else {
              resetOrder();
            }
          }
        }
        setCancellationModalOpen(false);
        setCancellationTarget(null);
      } catch (err: any) {
        const msg =
          err?.response?.data?.detail || err?.message || "Failed to cancel";
        toast.error(msg);
      } finally {
        setCancellationLoading(false);
      }
    },
    [
      cancellationTarget,
      resetOrder,
      loadTodayKots,
      cart,
      removeLine,
      orderMeta.tableId,
      orderMeta.orderType,
      resumeTableKots,
      kitchenMode,
      printCancellation,
    ],
  );

  const handleNewOrder = useCallback(() => {
    setPickingForCurrent(false);
    setOrderModalOpen(true);
  }, []);

  // NewOrderModal.tsx's tap-a-table-card confirm (2026-09-04 split):
  // Available table (no running KOTs) -- clear cart, start a fresh empty
  // order pinned to that table, same as before. Occupied table (has
  // running KOTs, table_id set, not cancelled/fully billed -- same
  // kotsForTable() filter TableGridPicker.tsx uses to paint it red) --
  // instead of starting a second order on top of it, fetch that table's
  // KOT(s) and hydrate the cart/activeKotIds from them
  // (posOrderStore.resumeTableKots) so the next item added and next Send
  // to KOT lands on the SAME tab, not a duplicate. Cafe's Token#/Buzzer#
  // path always has tableId null, so it only ever takes the fresh-order
  // branch below.
  const startOrder = useCallback(
    async (payload: NewOrderPayload) => {
      // Starting/resuming another order abandons an unsent V2 draft: confirm
      // with the server first, and keep the draft if that fails.
      if (!(await discardDraftIfAny())) return;
      if (payload.tableId != null) {
        const runningKots = kotsForTable(todayKots as any, payload.tableId);
        if (runningKots.length > 0) {
          const orderType = orderTypes.find((o) => o.id === (runningKots[0] as any).order_type_id) ?? null;
          clearPosOrder();
          resumeTableKots(runningKots, orderType);
          setLastKot(null);
          setOrderModalOpen(false);
          toast.success(`Loaded ${payload.tableName || "table"}'s running order`);
          return;
        }
      }
      resetOrder();
      setLastKot(null);
      setOrderMeta(payload);
      setOrderModalOpen(false);
    },
    [resetOrder, setOrderMeta, todayKots, orderTypes, resumeTableKots, discardDraftIfAny, clearPosOrder],
  );

  // A table card was tapped. Items typed before the table was chosen go to that table; items of another order are
  // never cleared without asking.
  const handleConfirmNewOrder = useCallback(
    async (payload: NewOrderPayload) => {
      const runningKots = payload.tableId != null ? kotsForTable(todayKots as any, payload.tableId) : [];
      const plan = planTablePick({
        forCurrentOrder: pickingForCurrent,
        isDineIn,
        currentTableId: orderMeta.tableId,
        activeKotIds: orderMeta.activeKotIds,
        cart,
        tableId: payload.tableId,
        tableIsRunning: runningKots.length > 0,
      });
      if (plan === "open") return startOrder(payload);
      if (plan === "ask") {
        setClearUnsentPrompt({ payload, count: unsentItemCount(cart) });
        return;
      }
      if (plan === "attach" || plan === "join") {
        // A V2 draft belongs to the table it was opened for; the KOT opens the right one for the new table.
        if (posOrder && (plan === "join" || posOrder.table_id !== payload.tableId)) {
          if (!(await discardDraftIfAny())) return;
          clearPosOrder();
        }
        if (plan === "join") {
          const orderType = orderTypes.find((o) => o.id === (runningKots[0] as any).order_type_id) ?? null;
          const carry = linesToCarry(cart);
          resumeTableKots(runningKots, orderType, carry);
          setLastKot(null);
          toast.success(
            carry.length > 0
              ? `Items added to ${payload.tableName || "table"}'s running order. Press KOT to send them`
              : `Loaded ${payload.tableName || "table"}'s running order`,
          );
        } else {
          setOrderMeta({ tableId: payload.tableId, tableName: payload.tableName, tokenNumber: "" });
        }
      }
      setOrderModalOpen(false);
    },
    [pickingForCurrent, isDineIn, orderMeta.tableId, orderMeta.activeKotIds, cart, todayKots, orderTypes, posOrder,
      startOrder, discardDraftIfAny, clearPosOrder, resumeTableKots, setOrderMeta],
  );

  // Reprints the last KOT sent on this screen -- that ONE KOT's own lines
  // (fresh from the server when reachable, else the create response), never
  // the whole cart / other rounds. Kitchen lines only, by the per-line
  // requires_kitchen snapshot. Read-only: no invoice or stock call.
  const reprint = useKotReprint(printKot, kitchenPrint?.live);
  const handleReprintKot = useCallback(async () => {
    if (!lastKot) {
      toast.error("No KOT sent yet on this screen");
      return;
    }
    let source: any = lastKot;
    try {
      const res = await getKotById(lastKot.id);
      source = res?.data?.data ?? res?.data ?? lastKot;
    } catch {
      /* fall back to the create response, same lines */
    }
    await reprint(lastKot.id, {
      kot_no: lastKot.kot_no,
      kot_date: lastKot.kot_date,
      order_type_name: orderMeta.orderType?.name,
      table_name: orderMeta.tableName,
      table_no: orderMeta.tokenNumber,
      customer_name: orderMeta.customerName,
      waiter_name: orderMeta.waiterName,
      mode_tag: ["REPRINT", buildKotModeTag()].filter(Boolean).join(" - "),
      packaging_note: buildPackagingNote(),
      narration: orderMeta.narration || undefined,
      items: buildKotReprintItems(source),
    });
  }, [lastKot, orderMeta, buildKotModeTag, buildPackagingNote, reprint]);


  // ── Hotkeys: F1 New Order, F3 Reprint KOT, F10 Send to KOT, F12 Settle
  // Bill, Escape Cancel ──
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        // Cafe has no New Order step (the item screen is the order).
        if (activeRole !== "CAFE") handleNewOrder();
      } else if (e.key === "F3") {
        e.preventDefault();
        handleReprintKot();
      } else if (e.key === "F10") {
        e.preventDefault();
        handleSendToKot();
      } else if (e.key === "F12") {
        e.preventDefault();
        handleSettleBill();
      } else if (e.key === "Escape") {
        // Never wipe an active table or cart on an accidental Escape press;
        // modals handle their own Escape/close, and clearing an order requires
        // the explicit Clear/Discard button.
        if (
          e.defaultPrevented ||
          cart.length > 0 ||
          orderMeta.tableId != null ||
          orderMeta.activeKotIds.length > 0
        ) {
          return;
        }
        e.preventDefault();
        handleDiscard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeRole, cart.length, orderMeta.tableId, orderMeta.activeKotIds.length, handleNewOrder, handleReprintKot, handleSendToKot, handleSettleBill, handleDiscard]);

  const visibleFavorites = useMemo(() => eligibleFavoriteIds(favorites, products), [favorites, products]);
  const visibleSections = useMemo(() => eligibleSections(menuSections, products), [menuSections, products]);
  const catalogEmptyMessage = useMemo(
    () =>
      emptyMenuMessage({ curationEnabled: menuCuration.enabled, catalogFailed: menuCuration.catalogFailed, productCount: products.length }) ??
      (catalogStatus === "error" && products.length === 0
        ? "Could not load menu items. Check the connection and reload the page."
        : null),
    [menuCuration, products.length, catalogStatus],
  );

  const categoryTabs = useMemo(() => {
    const activeCategoryIds = new Set(products.map((p) => p.category_id).filter(Boolean));
    return categories
      .filter((c) => activeCategoryIds.has(c.id))
      .map((c) => ({ id: c.id, name: c.name }));
  }, [categories, products]);

  const pendingKotCount = countUnsentKitchenLines(cart);

  return (
    <div
      className="flex h-dvh flex-col overflow-hidden bg-[#F1F3F6]"
      onClickCapture={handleButtonTapSound}
    >
      <TopNav
        search={topSearch}
        onSearchChange={setTopSearch}
        searchResults={kotSearchResults}
        onSelectSearchResult={handleSelectSearchResult}
        onNewOrder={activeRole === "CAFE" ? undefined : handleNewOrder}
        onTransferTable={canTransferTables ? handleOpenTransfer : undefined}
        onReprintKot={handleReprintKot}
        onOpenBillHistory={() => setBillHistoryOpen(true)}
        onOpenItem={() => setOpenItemModalOpen(true)}
        showImages={showImages}
        onToggleShowImages={() => setShowImages((v) => !v)}
        activeOrders={activeOrders}
        onResumeOrder={handleResumeOrder}
        heldOrders={heldOrders}
        onResumeHeld={handleResumeHeld}
        onDeleteHeld={handleDeleteHeld}
      />

      <KitchenPrintAlerts state={kitchenPrint} onChanged={reloadFloor} tillPaperMm={kotConfig.printable_mm} />

      {canTransferTables && (
        <TableTransferModal
          open={transferModalOpen}
          tables={tables}
          activeKots={todayKots}
          onClose={() => setTransferModalOpen(false)}
          // Source/destination status, active KOTs and resumable rounds all
          // come from the server's KOT list; nothing is patched locally, so a
          // later resume loads each round exactly once at its new table.
          onTransferred={async () => {
            await loadTodayKots();
          }}
          onRefresh={loadTodayKots}
        />
      )}

      <NewOrderModal
        open={orderModalOpen}
        activeRole={activeRole}
        tables={tables}
        tablesStatus={tablesStatus}
        onRetryTables={() => void loadTables()}
        activeKots={todayKots}
        title={pickingForCurrent ? "Pick a table" : undefined}
        onConfirm={handleConfirmNewOrder}
        onClose={() => setOrderModalOpen(false)}
      />

      <ConfirmDialog
        open={clearUnsentPrompt != null}
        title="Items not sent"
        message={`${clearUnsentPrompt?.count ?? 0} item(s) on this order were not sent to the kitchen. Clear them and open ${clearUnsentPrompt?.payload.tableName || "a new order"}?`}
        confirmLabel="Clear items"
        cancelLabel="Keep"
        onCancel={() => {
          setClearUnsentPrompt(null);
          setOrderModalOpen(false);
        }}
        onConfirm={() => {
          const payload = clearUnsentPrompt?.payload;
          setClearUnsentPrompt(null);
          if (payload) void startOrder(payload);
        }}
      />

      <DiscountModal
        open={discountModalOpen}
        subtotal={cartSubtotal}
        discountAmount={orderMeta.discountAmount}
        onConfirm={(amount) => {
          setOrderMeta({ discountAmount: amount });
          setDiscountModalOpen(false);
        }}
        onClose={() => setDiscountModalOpen(false)}
      />

      <AddonPickerModal
        open={addonDish !== null}
        dishName={addonDish?.product?.name ?? ""}
        offers={addonDish?.offers ?? []}
        catalog={products}
        addonsOnly={addonDish?.lineKey != null}
        dishQty={addonDish?.qty}
        onConfirm={confirmAddons}
        onClose={() => setAddonDish(null)}
      />
      <SplitPaymentModal
        open={splitModalOpen}
        total={cartPayable}
        splitAmounts={splitAmounts}
        payModes={payModes}
        bankLegs={splitBankLegs}
        onBankLegsChange={setSplitBankLegs}
        onAmountChange={handleSplitAmountChange}
        onClose={() => setSplitModalOpen(false)}
        onConfirm={handleConfirmSplit}
      />

      <NarrationModal
        open={narrationModalOpen}
        initialValue={orderMeta.narration}
        onDone={(text) => setOrderMeta({ narration: text })}
        onClose={() => setNarrationModalOpen(false)}
      />

      <OrderModeModal
        open={modeModalOpen}
        mode={modeModalKind}
        tables={tables}
        tablesStatus={tablesStatus}
        onRetryTables={() => void loadTables()}
        customers={customers}
        orderTypes={orderTypes}
        activeKots={todayKots}
        drivers={employees}
        initial={orderModeInitial}
        deliveryFeeDefault={
          chargesV2 ? null : (cart.find((l) => l.line_key === "fee::delivery")?.rate ?? posFeeRates.delivery_fee)
        }
        onConfirm={handleConfirmOrderMode}
        onClose={handleCancelOrderMode}
        // (2026-09-04: no longer passing onSwitchMode -- OrderModeModal's
        // in-modal tab strip was removed. Switching order type now only
        // happens via CartPanel's own tabs below, which already call
        // handleOrderTypeChange directly through onOrderTypeChange -- the
        // cashier closes this modal first, same as before that strip was
        // added.)
        // Persists a Takeaway token into orderMeta the instant it's drawn
        // (not only on Confirm) -- so reopening this modal for the same
        // draft reuses the same token instead of drawing a new one off
        // the server counter every time (2026-09-04 fix). resetOrder()
        // (after Save/Hold/payment) clears
        // orderMeta.tokenNumber back to "", so the next Takeaway select on
        // a genuinely new order draws fresh.
        onTokenNumberChange={(token) => setOrderMeta({ tokenNumber: token })}
      />

      <OpenItemModal
        open={openItemModalOpen}
        kitchens={kitchens}
        submitting={false}
        onConfirm={handleAddOpenItem}
        onClose={() => setOpenItemModalOpen(false)}
      />

      <CustomerModal
        open={showCustomerModal}
        onClose={() => setShowCustomerModal(false)}
        onSelect={handleCustomerSelect}
        customers={customers}
        onNewCustomer={() => {
          setShowCustomerModal(false);
          setShowNewCustomerDrawer(true);
        }}
      />

      <CustomerCreationDrawer
        open={showNewCustomerDrawer}
        onClose={() => setShowNewCustomerDrawer(false)}
        onCreated={handleCustomerCreated}
      />

      <MobilePaneTabs
        view={mobileView}
        onChange={setMobileView}
        cartCount={cart.filter((l) => !l.isFeeLine).length}
        pendingCount={pendingKotCount}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <div className={posPaneClass(mobileView, "menu")}>
        {/* Far-left: category navigation only (reference design). */}
        <div className="flex shrink-0 flex-col border-b border-[#E0E0E0] bg-white sm:h-full sm:min-h-0 sm:w-28 sm:border-b-0 sm:border-r lg:w-32">
          <CategoryNav
            categories={categoryTabs}
            activeCategoryId={activeCategoryId}
            onSelect={setActiveCategoryId}
            hasCombos={bundles.length > 0}
            favoritesCount={visibleFavorites.length}
            sections={visibleSections}
          />
        </div>

        {/* Center: product grid, keypad bar pinned below it. */}
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-r border-[#E0E0E0] bg-white">
          <ProductCatalog
            products={products}
            categoryId={activeCategoryId}
            onAddItem={addCatalogItem}
            combos={bundles}
            onAddCombo={addCombo}
            showImages={showImages}
            favorites={visibleFavorites}
            popularItems={popularItems}
            sections={visibleSections}
            emptyMenuMessage={catalogEmptyMessage}
            loading={catalogStatus === "loading"}
          />
          <KeypadBar
            pendingCount={pendingKotCount}
            value={qtyDraft}
            onDigit={handleQtyDigit}
            onAdd={() => handleApplyQty(1)}
            onLess={() => handleApplyQty(-1)}
            onBack={handleQtyBack}
            onClearDraft={handleQtyClear}
            disabled={cart.length === 0}
          />
        </div>
        </div>

        <div className={posPaneClass(mobileView, "cart")}>
          <CartPanel
            cart={pricedCart}
            pricingCart={billingPricingCart}
            cartPromotionPreviews={cartPromotionPreviews}
            declinedOfferCampaignIds={declinedOfferCampaignIds}
            onToggleCartPromotion={toggleCartPromotion}
            orderTypes={orderTypes}
            orderTypesStatus={orderTypesStatus}
            onRetryOrderTypes={() => void loadOrderTypes()}
            activeOrderType={orderMeta.orderType}
            onOrderTypeChange={handleOrderTypeChange}
            table={
              activeRole === "RESTAURANT" && isDineIn
                ? { name: orderMeta.tableId != null ? orderMeta.tableName : null, onPick: canPickTable ? handlePickTable : undefined }
                : undefined
            }
            onUpdateQty={updateQty}
            onLineNoteChange={setLineNote}
            onSaleUnitChange={handleSaleUnitChange}
            onBatchAllocationsChange={setBatchAllocations}
            billQtyByKotItem={chargesV2 && posOrder ? billQtyByKotItem : undefined}
            onBillQtyChange={chargesV2 && posOrder ? (id, qty) =>
              setBillQtyByKotItem((current) => ({ ...current, [id]: qty })) : undefined}
            onRemoveLine={(key) => {
              const extras = addonsOf(cart, key).map((l) => l.product_name);
              removeLine(key);
              if (extras.length > 0) toast(`Removed with its add-ons: ${extras.join(", ")}`);
            }}
            hasAddons={hasAddonsForProduct}
            onOpenAddons={openAddonsForLine}
            itemStatusById={itemStatusById}
            discountAmount={orderMeta.discountAmount}
            onDiscountClick={() => setDiscountModalOpen(true)}
            splitMode={splitMode}
            onToggleSplit={handleToggleSplit}
            totalInFooter
            customerName={orderMeta.customerName}
            onCustomerClick={() => setShowCustomerModal(true)}
            offerPreviews={offerPreviews}
            v2Charges={bill.charges}
            roundOff={cartRoundOff}
            additionalChargesSlot={
              chargesV2 ? (
                <AdditionalCharges
                  order={posOrder}
                  charges={bill.charges}
                  chargeTypes={chargeTypes}
                  orderMode={posOrderMode}
                  canManage={canManageCharges}
                  onChange={setPosOrder}
                  ensureOrder={() =>
                    ensurePosOrder(orderModeForMode(orderMeta.orderType?.order_mode) ?? "DINE_IN")
                  }
                />
              ) : (
                <AdditionalCharges
                  legacyMode
                  legacyCharges={legacyCharges}
                  onAddLegacyCharge={addManualCharge}
                  onUpdateLegacyCharge={updateManualCharge}
                  onRemoveLegacyCharge={removeManualCharge}
                  canManage={canManageCharges}
                />
              )
            }
            canVoidItem={hasKotMasters}
            onVoidSentItem={handleVoidSentItem}
            onRefireItem={canRefire(userRole, staffRoleForCharges, hasKotMasters) ? handleRefireItem : undefined}
            refires={kotRefires}
          />
          <ActionControls
            activeRole={activeRole}
            canSendToKot={canSendToKot}
            kotBlockedReason={
              canSendToKot ? undefined
                : !tableSatisfied ? "Pick a table to send to the kitchen"
                  : !hasSendableUnsentLines(cart) ? "No new items to send" : undefined
            }
            canSettleBill={canSettleBill}
            sending={sending}
            settling={settling}
            paymentMode={paymentMode}
            onPaymentModeChange={setPaymentMode}
            banks={banks}
            bankId={bankId}
            onBankChange={setBankId}
            payModes={payModes}
            payModeId={payModeId}
            onPayModeSelect={(id) => {
              const mode = payModes.find((m) => m.id === id);
              if (!mode) return;
              setPayModeId(id);
              setBankId(mode.bank_id);
              setPaymentMode("BANK");
            }}
            splitMode={splitMode}
            splitAmounts={splitAmounts}
            splitBankLegs={splitBankLegs}
            onEditSplit={handleEditSplit}
            onToggleSplit={handleToggleSplit}
            total={cartPayable}
            onSendToKot={handleSendToKot}
            onSendToKotAndPrint={handleSendToKotAndPrint}
            onSettleBill={() => handleSettleBill(false)}
            onSettleBillAndPrint={() => handleSettleBill(true)}
            onHold={handleHold}
            onDiscard={() => {
              if (cart.length === 0 && orderMeta.activeKotIds.length === 0) {
                void handleDiscard();
                return;
              }
              setClearConfirmOpen(true);
            }}
            canCancelKot={hasKotMasters && orderMeta.activeKotIds.length > 0}
            onCancelKot={handleCancelActiveKot}
            showDeliverySlip={
              pricedCart.some((l) => !l.isFeeLine) &&
              (orderMeta.orderType?.order_mode === "Delivery" || orderMeta.orderType?.order_mode === "Online")
            }
            onPrintDeliverySlip={handlePrintDeliverySlip}
            settlementUnavailableReason={v2SettlementBlockedReason}
            holdUnavailableReason={v2HoldBlockedReason}
          />
          {/* UOM v3 S6: below-minimum approvals for this bill. Renders nothing while enforcement is off. Approvals
              bind to the reserved settle key that Settle Bill then sends; posting re-checks and consumes them. */}
          <PriceApprovalPanel
            // The bill's lines in cart order (the KOT lines when the order has any, as Settle bills them; charge
            // and fee lines never share the bill discount) with qty and line discount, plus the bill discount, so
            // each line's net unit price matches posting. Combo lines take their share but are not checked (F2).
            getItems={() => restaurantApprovalItems(usePosOrderStore.getState().cart)}
            getHeaderDiscount={() => usePosOrderStore.getState().orderMeta.discountAmount || 0}
            customerId={orderMeta.customerId ?? null}
            getDocumentKey={() => settleStoreRef.current.reserveKey()}
          />
        </div>
      </div>

      <ConfirmDialog
        open={clearConfirmOpen}
        title={orderMeta.activeKotIds.length > 0 ? "Clear the screen?" : "Clear order?"}
        message={
          orderMeta.activeKotIds.length > 0
            ? "The order stays open and the kitchen keeps cooking. Items not sent yet are removed. To stop the kitchen, use Cancel KOT."
            : "Remove all items from this order?"
        }
        confirmLabel="Clear"
        cancelLabel="Cancel"
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          setClearConfirmOpen(false);
          void handleDiscard();
        }}
      />

      <ConfirmDialog
        open={notReadyPrompt !== null}
        title={notReadyPrompt?.kind === "cod" ? "Cash on delivery" : "Kitchen not ready"}
        message={notReadyPrompt?.kind === "cod" ? notReadyPrompt.message : `${notReadyPrompt?.message ?? ""}. Bill anyway?`}
        confirmLabel={notReadyPrompt?.kind === "cod" ? "Cash received" : "Bill anyway"}
        cancelLabel={notReadyPrompt?.kind === "cod" ? "Not yet" : "Wait"}
        onCancel={() => setNotReadyPrompt(null)}
        onConfirm={() => {
          const printAfter = notReadyPrompt?.printAfter ?? false;
          const cashReceived = notReadyPrompt?.kind === "cod";
          setNotReadyPrompt(null);
          // The cash question comes after the kitchen one, so the kitchen is already settled by then.
          void handleSettleBill(printAfter, true, cashReceived);
        }}
      />

      <PrinterTypeDialog
        open={Boolean(billToPrint)}
        onClose={() => setBillToPrint(null)}
        onSelect={handlePrintBill}
        forceMode="thermal"
      />

      <InvoiceHistoryModal
        open={billHistoryOpen}
        onClose={() => setBillHistoryOpen(false)}
        buildSnapshot={(invoice, banks) => buildRestaurantBillPrintSnapshot(invoice, banks, undefined, payModeNames)}
        invoiceFilter={isRestaurantInvoice}
      />

      <KotCancellationModal
        open={cancellationModalOpen}
        onClose={() => {
          setCancellationModalOpen(false);
          setCancellationTarget(null);
        }}
        title={cancellationTarget?.type === "item" ? "Void Kitchen Item" : "Cancel Kitchen Order Ticket"}
        targetDescription={
          cancellationTarget?.type === "item"
            ? `${cancellationTarget.qty}x ${cancellationTarget.itemName}`
            : cancellationTarget?.kotNos?.join(", ") || "KOT"
        }
        isItemVoid={cancellationTarget?.type === "item"}
        onConfirm={handleConfirmCancellation}
        confirmLoading={cancellationLoading}
      />
      {refireDialog}
    </div>
  );
}
