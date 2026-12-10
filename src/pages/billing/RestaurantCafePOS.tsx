import { pickDefaultOrderType } from "./defaultOrderType";
import { eligibleFavoriteIds, eligibleSections, emptyMenuMessage, loadRestaurantCatalogSafe } from "./restaurantMenuEligibility";
import { orderIdentity, shouldResetPaymentSelection } from "./paymentModeReset";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";

import { useAuthStore } from "../../store/authStore";
import { usePosOrderStore, type OrderType, type CartLine } from "../../store/posOrderStore";

import TopNav from "../../components/POS/rc/TopNav";
import NewOrderModal, { type TableOption } from "../../components/POS/rc/NewOrderModal";
import MobilePaneTabs, { posPaneClass, type PosPane } from "../../components/POS/rc/MobilePaneTabs";
import type { LoadStatus } from "../../utils/loadStatus";
import { readWithRetry } from "../../utils/readRetry";
import { kotsForTable } from "../../components/POS/TableGridPicker";
import OpenItemModal, { type OpenItemInput } from "../../components/POS/rc/OpenItemModal";
import CategoryNav from "../../components/POS/rc/CategoryNav";
import KeypadBar from "../../components/POS/rc/KeypadBar";
import ProductCatalog from "../../components/POS/rc/ProductCatalog";
import CartPanel from "../../components/POS/rc/CartPanel";
import ActionControls from "../../components/POS/rc/ActionControls";
import DiscountModal from "../../components/POS/rc/DiscountModal";
import SplitPaymentModal from "../../components/POS/rc/SplitPaymentModal";
import OrderModeModal, { type OrderMode, type OrderModePayload, type CustomerOption, type DriverOption } from "../../components/POS/rc/OrderModeModal";
import ShiftModal from "../../components/POS/rc/ShiftModal";
import TableTransferModal from "../../components/POS/rc/TableTransferModal";
import { getTableTransferCapability, TRANSFER_DISABLED, type TransferCapability } from "../../services/billing/tableTransferService";

import { getProducts } from "../../services/creations/productService";
import {
  getRestaurantCatalog,
  getRestaurantMenuConfig,
  getRestaurantFavorites,
  getRestaurantPopular,
  getMenuSections,
  type PopularItem,
  type MenuSection,
} from "../../services/billing/restaurantMenuService";
import { getCategories } from "../../services/creations/categoryService";
import { getAllCustomers } from "../../services/creations/customerService";
import { getEmployees } from "../../services/creations/employeeService";
import { getTables, getKots, getOrderTypes, getKitchens, createKot, updateKotStatus, getKotById, cancelKot, updateKotItemStatus } from "../../services/creations/kotMasterService";
import KotCancellationModal from "../../components/POS/rc/KotCancellationModal";
import { hasPermission } from "../../utils/permissionAliases";
import { getBanks } from "../../services/creations/bankService";
import { getPosSettings } from "../../services/creations/posSettingsService";
import { getAllBundles, type Bundle } from "../../services/inventory/bundleService";
import {
  changePosOrderMode,
  createPosOrder,
  discardPosOrder,
  getPosOrder,
  settlePosOrder,
  type PosOrder,
  type PosOrderMode,
  type PosOrderSettle,
} from "../../services/billing/posOrderService";
import {
  createGuardedOrder,
  holdBlockedReason,
  settlementBlockedReason,
  StaleOrderError,
  withKnownKot,
} from "./posChargesGuards";
import AdditionalCharges from "../../components/POS/rc/AdditionalCharges";
import { createInvoice, getInvoiceById, type InvoiceCreate, type InvoiceItemCreate } from "../../services/billing/invoiceService";
import { getCurrentShift, type ShiftDetail } from "../../services/billing/shiftService";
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
import { printKotTicket, printDeliverySlip } from "../../utils/kotPrint";
import { kotErrorMessage } from "../../utils/kotErrorMessage";
import { createCheckoutStore, isUncertainOutcome, sendWithReservedKey } from "../../components/payment/checkoutIdempotency";

// BILL-02: a KOT send whose outcome is unknown keeps its key + payload so a retry
// is replayed (not duplicated) by the backend.
const KOT_UNCERTAIN_MSG =
  "KOT send not confirmed. Check the KOT list, then press Send again - the retry is safe and will not create a duplicate KOT.";
function kotSendFailureMessage(err: any): string {
  if (err?.kotWarning) return err.message;
  if (err?.kotUncertain) return KOT_UNCERTAIN_MSG;
  return kotErrorMessage(err);
}
import { buildKitchenTicketItems, buildKitchenTicketItemsFromKot, buildKotReprintItems } from "../../utils/kotTicketLines";
import { calcPreviewSalesInvoice, calcPreviewSalesLine, registerMarginProducts } from "../../utils/marginPreview";
import { calcTaxTotals } from "../../utils/taxCalculation";
import { PACKAGING_FEE_RATE, DELIVERY_FEE_RATE } from "../../config/posFees";
import { handleButtonTapSound } from "../../utils/clickSound";
import { CustomerModal, NarrationModal } from "../../components/POS/modals";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import { useOfferPreviews } from "../../components/hooks/useOfferPreviews";
import { useCartPromotionPreviews } from "../../components/hooks/useCartPromotionPreviews";
import { priceCartLines, setOfferApplied } from "../../services/billing/promotionSelection";
import { kotHasNoActiveItems, kotOpenAmount } from "../../utils/kotOpenAmount";
import { roundOffFor, useSalesRounding } from "../../hooks/useTotalRoundingStep";
import { countUnsentKitchenLines, hasSendableUnsentLines } from "../../utils/kotEligibility";
import { getInventoryFeatures, resolvePrice } from "../../services/inventory/uomV3Service";
import { currencySign, formatMoney } from "../../utils/currency";
import { paymentSlack, roundNearest } from "../../utils/money";

// ─── shared response-shape helpers (mirrors pos.tsx's own copies) ─────────
const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const getCategoryName = (category: any) =>
  category?.name ?? category?.category_name ?? category?.label ?? category?.title ?? "";

const getCategoryId = (value: any) => value?.category_id ?? value?.categoryId ?? value?.category?.id ?? null;

const normalizeProduct = (product: any) => {
  const price =
    Number(
      product.price ??
        product.selling_price_exc_tax ??
        product.selling_price_inc_tax ??
        product.min_selling_rate ??
        product.sales_price ??
        product.sale_price ??
        product.rate ??
        product.mrp ??
        0,
    ) || 0;

  return {
    ...product,
    id: product.id,
    name: product.name ?? product.product_name ?? product.item_name ?? "",
    product_code: product.product_code ?? product.code ?? "",
    price,
    category_id: getCategoryId(product),
    unit: product.unit_name ?? product.unit ?? "Nos",
    tax_pct: Number(product.sale_tax_percent ?? product.tax_pct ?? product.tax_rate ?? 0) || 0,
    // Backend's live stock field is stock_qty (repository/inventory/
    // productRepository.py), null when not inventory-tracked -- normalize
    // to .stock, the field name every isOutOfStock/getStockStatus helper
    // in this codebase (ProductCatalog.tsx, pos.tsx, WaiterOrderScreen.tsx)
    // actually reads. Without this every tracked product silently read as
    // 0 stock and showed permanently "Out of stock" (2026-09-08 fix).
    stock: product.stock_qty ?? product.stock ?? 0,
  };
};

const HOLDS_KEY = "paynttax_pos_rc_holds";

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
    const productId = Number((product as any).id);
    if (!priceListsOn || !productId) return;
    const addedRate = Number((product as any).price) || 0;
    normalRates.current.set(productId, addedRate);
    applyListPriceFor(productId, addedRate);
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
  // so they cannot be counted twice.
  const v2ChargeTotals = useMemo(() => {
    const active = chargesV2 && posOrder?.charges ? posOrder.charges.filter((c) => c.status === "active" && !c.billed) : [];
    if (active.length === 0) return null;
    return calcPreviewSalesInvoice(
      active.map((c) => ({
        qty: 1,
        rate: parseFloat(c.amount) || 0,
        discount_pct: 0,
        tax_pct: c.tax_exempt ? 0 : parseFloat(c.tax_rate || "0") || 0,
      })),
      "exclusive",
      0,
    ).totals;
  }, [chargesV2, posOrder?.charges]);
  const cartSubtotal = calcTaxTotals(billingPricingCart.map((line) => calcPreviewSalesLine(line, "exclusive"))).sub_total
    + (v2ChargeTotals?.sub_total ?? 0);
  const cartGrandTotal = calcPreviewSalesInvoice(billingPricingCart, "exclusive", orderMeta.discountAmount).totals.grand_total
    + (v2ChargeTotals?.grand_total ?? 0);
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

  const [products, setProducts] = useState<any[]>([]);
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
  // says the branch-table feature is on and this user may manage. Fails closed
  // (disabled) on any error; no frontend env flag is consulted.
  const [transferCapability, setTransferCapability] = useState<TransferCapability>(TRANSFER_DISABLED);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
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
      const lastLine = cart[cart.length - 1];
      updateQty(lastLine.line_key, sign * amount);
      setQtyDraft("");
    },
    [cart, qtyDraft, updateQty],
  );
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  // Lightweight payment-method picker for Settle Bill -- Cash / Bank /
  // Due(Credit). No split-payment UI, no cash-tendered validation; just
  // enough for the cashier to record how this bill was paid.
  const [paymentMode, setPaymentMode] = useState<"CASH" | "BANK" | "CREDIT">("CASH");
  const [banks, setBanks] = useState<{ id: number; name: string; is_primary: boolean; is_default: boolean }[]>([]);
  const [bankId, setBankId] = useState<number | null>(null);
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
  const [splitModalOpen, setSplitModalOpen] = useState(false);

  // Cash-drawer / shift state -- see ShiftModal.tsx and
  // services/billing/shiftService.ts. null = "not fetched yet" (Settle
  // Bill's CASH-gate below treats null as "assume no shift open" rather
  // than letting an unresolved fetch silently wave a cash sale through).
  const [currentShift, setCurrentShift] = useState<ShiftDetail | null>(null);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const handleToggleSplit = useCallback(() => {
    if (splitMode) {
      setSplitMode(false);
      setSplitAmounts({ CASH: "", BANK: "", CREDIT: "" });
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
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [narrationModalOpen, setNarrationModalOpen] = useState(false);
  // Which mode's OrderModeModal is open, if any -- opened from the
  // CartPanel order-type tab click (see handleOrderTypeChange below),
  // one modal reused across all 4 modes rather than 4 near-duplicate ones.
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [modeModalKind, setModeModalKind] = useState<OrderMode | null>(null);
  const [openItemModalOpen, setOpenItemModalOpen] = useState(false);
  const [kitchens, setKitchens] = useState<{ id: number; name: string }[]>([]);
  // Live kitchen status per sent KOTItem, keyed by KOTItem.id (see
  // CartLine.kot_item_id) -- lets CartPanel show Pending/Cooking/Ready per
  // line instead of a static "SENT" tag. Polled, not pushed -- matches
  // KDSPage.tsx / WaiterOrderScreen.tsx's own 15s poll rather than adding
  // a new websocket/SSE channel for one badge.
  const [itemStatusById, setItemStatusById] = useState<Record<number, string>>({});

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
  const loadTodayKots = useCallback(async () => {
    try {
      const now = new Date();
      const from_date = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const to_date = new Date(new Date(from_date).getTime() + 24 * 60 * 60 * 1000).toISOString();
      const res = await getKots({ from_date, to_date, include_active: true });
      setTodayKots(extractRows(res));
      setTodayKotsLoaded(true);
    } catch (err) {
      console.error(err);
      // Non-fatal -- the table grid falls back to every table Available,
      // the Active Orders panel just shows empty, same as before either
      // feature existed.
    }
  }, []);

  const loadCurrentShift = useCallback(async () => {
    try {
      const res = await getCurrentShift();
      const data = (res as any)?.data?.data;
      setCurrentShift(data ?? null);
    } catch (err) {
      console.error(err);
      // Non-fatal, same posture as loadTodayKots -- Settle Bill's CASH
      // gate below just keeps treating currentShift as null (blocked)
      // until the next successful fetch.
    }
  }, []);

  useEffect(() => {
    loadCurrentShift();
  }, [loadCurrentShift]);

  useEffect(() => {
    loadTodayKots();
    // Light poll so a table/ticket opened or settled on another terminal
    // shows up here without the cashier having to do anything -- same
    // idea as the 15s KDS/item-status polls elsewhere on this screen,
    // just a little slower since neither surface is safety-critical.
    const interval = setInterval(loadTodayKots, 20000);
    return () => clearInterval(interval);
  }, [loadTodayKots]);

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
    return todayKots
      .filter((k: any) => {
        if (k.is_cancelled || k.billing_state === "fully_billed" || kotHasNoActiveItems(k)) return false;
        const mode = modeById.get(k.order_type_id) ?? null;
        if (mode === "Dine In") return false;
        return mode === "Takeaway" || mode === "Delivery" || mode === "Online";
      })
      .map((k: any) => ({
        id: k.id,
        kot_no: k.kot_no as string,
        order_type_name: (k.order_type_name as string | null) ?? null,
        customer_name: (k.customer_name as string | null) ?? null,
        token_number: (k.order_meta_json?.token_number as string | undefined) ?? null,
        grand_total: kotOpenAmount(k),
        billing_state: k.billing_state as "not_billed" | "partially_billed" | "fully_billed",
      }));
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
  useEffect(() => {
    let alive = true;
    getTableTransferCapability().then((cap) => alive && setTransferCapability(cap));
    return () => {
      alive = false;
    };
  }, []);

  const canTransferTables =
    activeRole === "RESTAURANT" && transferCapability.enabled && transferCapability.can_transfer;

  const handleOpenTransfer = useCallback(async () => {
    // Unsent lines are never discarded: send or hold them first.
    if (cart.some((l) => !l.sentToKot)) {
      toast.error("Send or hold the unsent items before transferring tables");
      return;
    }
    // Fully-sent order: leave the screen only. Sent KOTs stay on the server
    // and can be reopened from the table / active orders. Unsent V2 drafts
    // go through the normal guarded discard (kept on failure).
    if (cart.length > 0 || orderMeta.activeKotIds.length > 0) {
      if (!(await discardDraftIfAny())) return;
      resetOrder();
      setLastKot(null);
    }
    loadTodayKots();
    setTransferModalOpen(true);
  }, [cart, orderMeta.activeKotIds, loadTodayKots, discardDraftIfAny, resetOrder]);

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
      resumeKot(kot, orderType);
      toast.success(`Loaded ${kot.kot_no || "order"}`);
    },
    [cart, orderMeta.activeKotIds, todayKots, orderTypes, resumeKot, loadTodayKots, clearPosOrder],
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
      const res = await readWithRetry(() => getTables());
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

  useEffect(() => {
    // Fail CLOSED when curation is on: a catalog error must not expose
    // the whole ERP product list. Without curation the old fallback stays.
    const catalogPromise = loadRestaurantCatalogSafe<any>({
      getCatalog: getRestaurantCatalog,
      getConfig: getRestaurantMenuConfig,
      getAllProducts: getProducts,
      emptyRows: { data: { data: [] } },
    }).catch((err) => {
      console.error(err);
      return { rows: { data: { data: [] } }, curationEnabled: true, catalogFailed: true };
    });
    void catalogPromise.then((res) => {
      const rows = extractRows(res.rows).map(normalizeProduct);
      setMenuCuration({ enabled: res.curationEnabled, catalogFailed: res.catalogFailed });
      registerMarginProducts(rows);
      setProducts(rows);
      setCatalogStatus(res.catalogFailed ? "error" : "ready");
    });
    // Tables and order types each own their request + status so a slow or
    // failed one shows a loading/error state (never "No tables configured")
    // and never blocks the rest of the screen.
    void loadTables();
    void loadOrderTypes();
    (async () => {
      try {
        const [
          categoriesRes,
          employeesRes,
          customersRes,
          kitchensRes,
          posSettingsRes,
          bundlesRes,
          favoritesRes,
          popularRes,
          sectionsRes,
          menuConfigRes,
        ] = await Promise.all([
          getCategories(),
          getEmployees(),
          getAllCustomers(),
          getKitchens(),
          // Isolated fallback -- a POS Settings hiccup shouldn't fail the
          // whole screen load the way a products/tables/etc failure
          // should; posFeeRates just stays at its config/posFees.ts
          // default when this comes back null.
          getPosSettings().catch(() => null),
          getAllBundles().catch(() => null),
          getRestaurantFavorites().catch(() => ({ data: { data: [] } })),
          getRestaurantPopular(12).catch(() => ({ data: { data: [] } })),
          getMenuSections(false).catch(() => ({ data: { data: [] } })),
          getRestaurantMenuConfig().catch(() => null),
        ]);

        // Menu-config may also report curation ON; only ever tighten.
        if (menuConfigRes?.data?.data?.enabled) {
          setMenuCuration((prev) => (prev.enabled ? prev : { ...prev, enabled: true }));
        }
        const catalogLoad = await catalogPromise;
        const loadedProducts = extractRows(catalogLoad.rows).map(normalizeProduct);

        const secRows = sectionsRes?.data?.data ?? sectionsRes?.data ?? [];
        if (Array.isArray(secRows)) {
          setMenuSections(secRows);
        }

        const favRows = favoritesRes?.data?.data ?? favoritesRes?.data ?? [];
        if (Array.isArray(favRows)) {
          setFavorites(favRows);
        }

        const popRows = popularRes?.data?.data ?? popularRes?.data ?? [];
        if (Array.isArray(popRows)) {
          setPopularItems(popRows);
        }

        const bundlesData = extractRows(bundlesRes);
        const activeBundles = (Array.isArray(bundlesData) ? bundlesData : [])
          .filter((b: any) => b.is_active && b.items && b.items.length > 0)
          .map((b: any) => ({
            ...b,
            items: (b.items || []).map((bi: any) => ({
              ...bi,
              product_name:
                bi.product_name ||
                loadedProducts.find((p: any) => p.id === bi.product_id)?.name ||
                `Product #${bi.product_id}`,
            })),
          }));
        setBundles(activeBundles);
        setCategories(
          extractRows(categoriesRes).map((c: any) => ({ id: c.id, name: getCategoryName(c) })),
        );
        setKitchens(extractRows(kitchensRes).map((k: any) => ({ id: k.id, name: k.name })));
        const posSettingsRow = posSettingsRes?.data?.data ?? posSettingsRes?.data;
        if (posSettingsRow) {
          setChargesV2(Boolean(posSettingsRow.charges_v2_enabled));
          setPosFeeRates({
            packaging_fee: Number(posSettingsRow.packaging_fee ?? PACKAGING_FEE_RATE),
            delivery_fee: Number(posSettingsRow.delivery_fee ?? DELIVERY_FEE_RATE),
          });
        }
        setEmployees(
          extractRows(employeesRes).map((e: any) => ({
            id: e.id,
            name: e.name || e.employee_name || "",
          })),
        );
        // getAllCustomers already unwraps response.data itself (unlike the
        // other services above), so it IS the rows array/object already.
        const customerRows = Array.isArray(customersRes)
          ? customersRes
          : customersRes?.data ?? customersRes?.items ?? [];
        setCustomers(
          customerRows.map((c: any) => ({
            id: c.id,
            name: c.name || c.ledger_name || "Cash Sale",
            phone: c.phone_number || c.phone || undefined,
            address: c.address || c.local_address || undefined,
          })),
        );
      } catch (err) {
        console.error(err);
        toast.error("Failed to load POS data");
      }
    })();

    // Banks are only needed if the cashier picks BANK at Settle Bill --
    // best-effort, separate from the critical POS data load above so a
    // bank-fetch failure never blocks the screen from opening.
    getBanks()
      .then((res) =>
        setBanks(
          extractRows(res).map((b: any) => ({
            id: b.id,
            name: b.name,
            is_primary: !!b.is_primary,
            is_default: !!b.is_default,
          })),
        ),
      )
      .catch(() => setBanks([]));
  }, []);

  // Card should always show a bank, not a blank "Default bank" placeholder
  // -- pre-select the admin's primary Bank (falling back to is_default,
  // same order as the backend's own get_default_bank()) as soon as the
  // list loads, so the cashier sees which Bank Save will actually settle
  // to instead of an empty dropdown. Only fires while nothing's been
  // picked yet -- never overrides a manual choice.
  useEffect(() => {
    if (bankId != null || banks.length === 0) return;
    const preferred = banks.find((b) => b.is_primary) ?? banks.find((b) => b.is_default);
    if (preferred) setBankId(preferred.id);
  }, [banks, bankId]);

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
    setSplitMode(false);
    setSplitAmounts({ CASH: "", BANK: "", CREDIT: "" });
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

  const buildKotItems = useCallback(
    (lines: typeof cart) =>
      // Packaging/Delivery charge lines and combo bundle parents/components
      // are excluded from regular items payload.
      lines
        .filter((l) => !l.isFeeLine && !l.isComboParent && !l.isComboComponent)
        .map((l) => ({
          product_id: l.product_id,
          product_name: l.product_name,
          product_code: l.product_code,
          qty: l.qty,
          unit: l.unit,
          rate: l.rate,
          sales_unit_id: l.sales_unit_id,
          package_content_qty: l.package_content_qty,
          batch_allocations: l.batch_allocations,
          tax_pct: l.tax_pct,
          discount_pct: l.discount_pct,
          kitchen_id: l.kitchen_id,
        })),
    [],
  );

  // Order-mode metadata (cover_count/token_number/delivery_address/
  // aggregator info -- see OrderModeModal.tsx) travels alongside the KOT/
  // Invoice payload as one JSON blob (order_meta_json), not spread across
  // dedicated top-level fields -- see models/billing/KotModel.py for why.
  // Only the fields relevant to the *current* order_mode are included, so
  // a stale cover_count from an earlier Dine In doesn't leak into a
  // Takeaway order_meta_json after switching modes mid-order.
  const buildOrderMetaJson = useCallback((): Record<string, unknown> | undefined => {
    const mode = orderMeta.orderType?.order_mode;
    if (mode === "Dine In") {
      return orderMeta.coverCount != null ? { cover_count: orderMeta.coverCount } : undefined;
    }
    if (mode === "Takeaway") {
      return {
        token_number: orderMeta.tokenNumber || undefined,
        customer_phone: orderMeta.customerPhone || undefined,
      };
    }
    if (mode === "Delivery") {
      return {
        customer_phone: orderMeta.customerPhone || undefined,
        delivery_address: orderMeta.deliveryAddress || undefined,
        is_cod: orderMeta.isCod,
        driver_id: orderMeta.driverId ?? undefined,
        driver_name: orderMeta.driverName || undefined,
      };
    }
    if (mode === "Online") {
      return {
        aggregator_platform: orderMeta.aggregatorPlatform || undefined,
        platform_order_id: orderMeta.platformOrderId || undefined,
        rider_pickup_pin: orderMeta.riderPickupPin || undefined,
      };
    }
    return undefined;
  }, [orderMeta]);

  // Narration rides alongside whatever mode-specific object
  // buildOrderMetaJson above produced -- merged in separately here so it
  // survives regardless of order_mode (and isn't lost if that function
  // returns undefined because the mode has nothing else to report).
  const buildOrderMetaJsonWithNarration = useCallback((): Record<string, unknown> | undefined => {
    const base = buildOrderMetaJson();
    if (!orderMeta.narration) return base;
    return { ...(base ?? {}), narration: orderMeta.narration };
  }, [buildOrderMetaJson, orderMeta.narration]);

  // "[TABLE 4]" / "[TAKEAWAY #T-3]" / "[DELIVERY]" / "[ONLINE - SWIGGY]" --
  // the visible mode tag printed on both the KOT ticket and the delivery
  // slip (kotPrint.ts renders whatever string this returns verbatim).
  const buildKotModeTag = useCallback((): string | null => {
    const mode = orderMeta.orderType?.order_mode;
    if (mode === "Dine In") {
      return orderMeta.tableName ? `[TABLE ${orderMeta.tableName.toUpperCase()}]` : "[DINE IN]";
    }
    if (mode === "Takeaway") {
      return orderMeta.tokenNumber ? `[TAKEAWAY #${orderMeta.tokenNumber}]` : "[TAKEAWAY]";
    }
    if (mode === "Delivery") {
      return "[DELIVERY]";
    }
    if (mode === "Online") {
      return orderMeta.aggregatorPlatform
        ? `[ONLINE - ${orderMeta.aggregatorPlatform.toUpperCase()}]`
        : "[ONLINE]";
    }
    return null;
  }, [orderMeta]);

  // Automatic kitchen packaging instruction -- Takeaway/Delivery only, per
  // spec. Deliberately not editable per-order (yet); flip to a per-Kitchen
  // preparation message (kot_preparation_messages) if that's ever needed.
  const buildPackagingNote = useCallback((): string | null => {
    const mode = orderMeta.orderType?.order_mode;
    if (mode === "Takeaway") return "PACK FOR TAKEAWAY";
    if (mode === "Delivery") return "PACK FOR DELIVERY — SEAL CONTAINERS";
    return null;
  }, [orderMeta.orderType]);

  // OrderType.order_mode ("Dine In"/"Takeaway"/"Delivery"/"Online") ->
  // OrderModeModal's OrderMode key. CartPanel's ORDER_TYPE_SLOTS already
  // keyword-matches real admin-configured Order Types into these same 4
  // buckets -- this is just the same mapping in the other direction.
  const orderModeForMode = (mode?: string | null): OrderMode | null => {
    if (mode === "Dine In") return "DINE_IN";
    if (mode === "Takeaway") return "TAKEAWAY";
    if (mode === "Delivery") return "DELIVERY";
    if (mode === "Online") return "ONLINE";
    return null;
  };

  // Tab click on CartPanel's Dine In/Takeaway/Delivery/Online strip --
  // commits the OrderType switch immediately (so the tab highlight is
  // responsive) and, when that mode has details to collect, opens
  // OrderModeModal for them right after. Cancelling the modal leaves the
  // OrderType switched but the mode-specific fields/fee lines untouched
  // from whatever they were before.
  //
  // Dine In is the one exception (2026-09-04): it no longer opens
  // OrderModeModal's own Table/Section picker here -- table assignment
  // only happens through NewOrderModal's full-screen grid (F1 New Order),
  // which also knows how to resume an Occupied table's running KOTs
  // (posOrderStore.resumeTableKots) instead of silently reassigning a
  // table mid-order the way this tab click used to. Tapping DINE IN here
  // now just switches the OrderType, same as Takeaway/Delivery/Online do
  // for the switch itself, minus their modal step.
  // POS-CHARGES-01: create the V2 order on first need, otherwise sync its mode.
  const ensurePosOrder = useCallback(
    async (kind: string | null | undefined): Promise<PosOrder | null> => {
      if (!chargesV2) return null;
      const mode = ((kind ?? "DINE_IN").toLowerCase()) as PosOrderMode;
      try {
        if (!posOrder) {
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
        const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
        toast.error(typeof detail === "string" ? detail : "Could not update order charges");
        throw e;
      }
    },
    [chargesV2, posOrder, orderMeta.tableId, orderMeta.tableName, orderMeta.tokenNumber],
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

  const handleOrderTypeChange = useCallback(
    (ot: (typeof orderTypes)[number]) => {
      setOrderMeta({ orderType: ot });
      const kind = orderModeForMode(ot.order_mode);
      if (kind && kind !== "DINE_IN") {
        setModeModalKind(kind);
        setModeModalOpen(true);
      }
    },
    [setOrderMeta],
  );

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
    (payload: OrderModePayload) => {
      const matchedCustomer =
        payload.customerPhone
          ? customers.find((c) => c.phone && c.phone === payload.customerPhone)
          : undefined;

      setOrderMeta({
        tableId: payload.tableId,
        tableName: payload.tableName,
        coverCount: payload.coverCount,
        customerName: payload.customerName || orderMeta.customerName,
        customerId: matchedCustomer?.id ?? orderMeta.customerId,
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
        // V2: no fee lines and no automatic charges. Mode selection only
        // keeps an EXISTING order's mode in sync (the order itself is
        // created with the first KOT round); charges are added explicitly
        // in the Additional Charges section.
        if (posOrder) void ensurePosOrder(modeModalKind).catch(() => undefined);
      } else {
        setFeeLine(
          "packaging",
          "Packaging Charge",
          modeModalKind === "TAKEAWAY" || modeModalKind === "DELIVERY" ? posFeeRates.packaging_fee : null,
        );
        setFeeLine("delivery", "Delivery Charge", modeModalKind === "DELIVERY" ? posFeeRates.delivery_fee : null);
      }

      setModeModalOpen(false);
    },
    [customers, orderMeta.customerId, orderMeta.customerName, orderMeta.tokenNumber, modeModalKind, posFeeRates, setOrderMeta, setFeeLine, chargesV2, ensurePosOrder, posOrder],
  );

  // Rider-facing slip -- Delivery/Online orders only (see ActionControls'
  // showDeliverySlip prop below). Uses whatever's already been sent to the
  // kitchen (lastKot) for KOT No/date; grand_total comes from cart totals
  // live rather than waiting on a settled Invoice, since the cashier may
  // want to hand the slip to the rider before Settle Bill runs.
  const handlePrintDeliverySlip = useCallback(() => {
    const { totals } = calcPreviewSalesInvoice(pricingCart, "exclusive", orderMeta.discountAmount);
    printDeliverySlip({
      kot_no: lastKot?.kot_no,
      order_date: lastKot?.kot_date || new Date().toISOString(),
      mode_tag: buildKotModeTag(),
      customer_name: orderMeta.customerName,
      customer_phone: orderMeta.customerPhone,
      delivery_address: orderMeta.deliveryAddress,
      aggregator_platform: orderMeta.aggregatorPlatform,
      platform_order_id: orderMeta.platformOrderId,
      rider_pickup_pin: orderMeta.riderPickupPin,
      // Online orders don't use the isCod flag at all (that's a
      // Delivery-mode-only field) -- most aggregator orders are prepaid, and
      // there's no aggregator API integration here to check payment status,
      // so this only ever reflects the real Delivery COD choice.
      is_cod: orderMeta.isCod,
      grand_total: totals.grand_total,
      item_count: cart.filter((l) => !l.isFeeLine).length,
    });
  }, [cart, pricingCart, orderMeta, lastKot, buildKotModeTag]);

  const sendToKot = useCallback(
    async (silent = false) => {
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
        res = await createKot({ ...payload, idempotency_key: kotKey });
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
      setTodayKots((prev) => withKnownKot(prev, kot));
      // First KOT round promotes a V2 draft to open (new version) -- refresh.
      if (v2Order) void getPosOrder(v2Order.id).then(setPosOrder).catch(() => undefined);
      setLastKot(kot);
      if (!silent) toast.success(`Sent to kitchen — KOT ${kot.kot_no}`);
      return kot;
    },
    [cart, orderMeta, activeRole, buildKotItems, buildOrderMetaJsonWithNarration,
      markCartSentToKot, chargesV2, ensurePosOrder, declinedOfferCampaignIds, selectedBundleIds],
  );

  const handleSendToKot = useCallback(async () => {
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

  // KOT + immediate ticket print -- same send-to-kitchen action as above,
  // then prints off the just-created kot's own data (not the lastKot
  // state var, which wouldn't be updated yet in this same tick) so the
  // ticket can't show a stale KOT no from a previous send.
  const handleSendToKotAndPrint = useCallback(async () => {
    if (!canSendToKot || sending || sendLockRef.current) return;
    sendLockRef.current = true;
    setSending(true);
    try {
      const kot = await sendToKot(false);
      const kitchenItems = kot?.items ? buildKitchenTicketItemsFromKot(kot.items) : null;
      if (kot && kitchenItems && kitchenItems.length === 0) {
        toast.success(`Direct-service items only — no kitchen ticket (KOT ${kot.kot_no})`);
      } else if (kot) {
        printKotTicket({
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
          items: kitchenItems ?? buildKitchenTicketItems(cart, directProductIds),
        });
      }
    } catch (err) {
      console.error(err);
      toast.error(kotSendFailureMessage(err));
    } finally {
      sendLockRef.current = false;
      setSending(false);
    }
  }, [canSendToKot, sending, sendToKot, orderMeta, cart, buildKotModeTag, buildPackagingNote, directProductIds]);

  const { openPrintForm } = usePrintModal();

  // Customer bill print (Batch 4B). Settle & Print parks the PERSISTED invoice
  // here until the cashier picks a printer type (PrinterTypeDialog honours the
  // tenant's "ask printer type" setting). Printing is read-only: it never
  // calls an invoice/payment/stock/KOT write.
  const [billToPrint, setBillToPrint] = useState<{ invoice: RestaurantInvoice; live: RestaurantLiveMeta } | null>(null);
  const [billHistoryOpen, setBillHistoryOpen] = useState(false);

  const handlePrintBill = useCallback(
    async (mode: PrintMode) => {
      const target = billToPrint;
      setBillToPrint(null);
      if (!target) return;
      try {
        openPrintForm("invoice", {
          ...(await buildRestaurantBillPrintSnapshot(target.invoice, banks, target.live)),
          _printMode: mode,
        });
      } catch (err) {
        console.error(err);
        toast.error("Invoice saved, but the print preview failed to load");
      }
    },
    [billToPrint, banks, openPrintForm],
  );

  const handleSettleBill = useCallback(async (printAfter = false) => {
    if (!canSettleBill || settling || settleLockRef.current) return;
    if (v2SettlementBlockedRef.current) {
      toast.error(v2SettlementBlockedRef.current);
      return;
    }

    // KDS pre-check (2026-09-08) -- refuse to bill while the kitchen still
    // shows pending/cooking on any item from this ticket. itemStatusById is
    // the same live-polled map the ticket UI already uses (see the polling
    // useEffect above) -- reusing it, not a new fetch.
    const notReady = cart.filter(
      (l) => l.kot_item_id != null && itemStatusById[l.kot_item_id] !== "completed",
    );
    if (notReady.length > 0) {
      toast.error(
        `${notReady.length} item(s) still pending/cooking in the kitchen -- cannot settle yet`,
      );
      return;
    }

    // Cash-drawer gate: a CASH sale (full or the CASH portion of a split)
    // needs an open shift to land in -- ShiftRepository._compute_expected_cash
    // sums CASH invoices by shift_id, so a CASH sale with no shift_id has
    // nowhere to be counted at close-out. Block and send the cashier
    // straight to Open Shift instead of letting it through un-tracked.
    const hasCashLeg = splitMode
      ? (parseFloat(splitAmounts.CASH) || 0) > 0
      : paymentMode === "CASH";
    if (hasCashLeg && (!currentShift || currentShift.status !== "open")) {
      toast.error("Open a shift before taking cash payments");
      setShiftModalOpen(true);
      return;
    }

    // Credit/Due sales need a real customer on the invoice -- billing an
    // anonymous walk-in to receivables has nowhere to collect from later.
    if (paymentMode === "CREDIT" && orderMeta.customerId == null) {
      toast.error("Select a customer (New Order) before billing on Due/Credit");
      return;
    }

    // Split-tender: build the payments[] the backend already understands
    // (InvoiceCreate.payments -> InvoicePayment rows, see
    // invoiceRepository.create_invoice). Client-side sum check here is
    // just fast UX feedback -- the server re-validates against its own
    // server-computed grand_total and is what actually enforces it.
    let splitPayments: { mode: "CASH" | "BANK" | "CREDIT"; amount: number; bank_id: number | null }[] = [];
    if (splitMode) {
      // The single BANK component settles through the POS-selected bank
      // (no per-split picker here); the backend requires a bank on every
      // BANK split and never substitutes the primary bank.
      splitPayments = (["CASH", "BANK", "CREDIT"] as const)
        .map((mode) => ({
          mode,
          amount: parseFloat(splitAmounts[mode]) || 0,
          bank_id: mode === "BANK" ? bankId ?? null : null,
        }))
        .filter((p) => p.amount > 0);
      if (splitPayments.some((p) => p.mode === "BANK" && p.bank_id == null)) {
        toast.error("Select a bank before billing part of the amount by Bank");
        return;
      }
      if (splitPayments.some((p) => p.mode === "CREDIT") && orderMeta.customerId == null) {
        toast.error("Select a customer (New Order) before billing part on Due/Credit");
        return;
      }
      const paid = roundNearest(splitPayments.reduce((s, p) => s + p.amount, 0));
      const due = cartPayable;
      if (splitPayments.length === 0 || Math.abs(paid - due) > paymentSlack()) {
        toast.error(`Split payments (${currencySign()}${formatMoney(paid)}) must equal total (${currencySign()}${formatMoney(due)})`);
        return;
      }
    }

    let currentPosOrder = posOrder;
    let invoiceRequestSent = false;
    // UOM v3 S6: with a reserved key, both settle paths send it as the invoice idempotency key, so the server
    // binds below-minimum approvals to this bill (key:<key>) and replays instead of duplicating a retried bill.
    // The server-side rules (binding, exact price, one-time consumption) are in pricingService.
    const sendKeyed = <T,>(content: unknown, body: any, send: (request: any) => Promise<T>): Promise<T> =>
      sendWithReservedKey(settleStoreRef.current, content, body, send);
    settleLockRef.current = true;
    setSettling(true);
    try {
      let activeKotIds = orderMeta.activeKotIds;

      // Cafe pay-first: nothing sent to the kitchen yet -- fire the KOT
      // and the invoice together as one action (spec: "SETTLE BILL
      // generates both the customer receipt and kitchen token").
      if (activeKotIds.length === 0 && cart.some((l) => !l.sentToKot)) {
        if (!hasSendableUnsentLines(cart)) {
          toast.error("Add an item before billing -- charges alone cannot be settled");
          return;
        }
        const kot = await sendToKot(true);
        if (kot) {
          activeKotIds = [...activeKotIds, kot.id];
          if (chargesV2 && kot.pos_order_id) {
            try {
              currentPosOrder = await getPosOrder(kot.pos_order_id);
              setPosOrder(currentPosOrder);
            } catch {
              /* keep going */
            }
          }
        }
      }

      // POS-CHARGES-01: if V2 is active and posOrder was not yet in state (e.g. freshly resumed ticket),
      // look up by linked KOT pos_order_id
      if (chargesV2 && !currentPosOrder && activeKotIds.length > 0) {
        const linked = (todayKots as Array<{ id: number; pos_order_id?: number | null }>).find(
          (k) => activeKotIds.includes(k.id) && k.pos_order_id,
        );
        if (linked?.pos_order_id) {
          try {
            currentPosOrder = await getPosOrder(linked.pos_order_id);
            setPosOrder(currentPosOrder);
          } catch {
            /* keep going */
          }
        }
      }

      // Billing a KOT requires the kitchen stage to be "completed" first
      // (assert_kots_billable). This screen has no separate kitchen-display
      // step, so Settle Bill completes them itself right before billing --
      // best-effort per KOT, a KOT already completed/failed here doesn't
      // block the others or the invoice.
      if (activeKotIds.length > 0) {
        await Promise.allSettled(activeKotIds.map((id) => updateKotStatus(id, "completed")));
      }

      let invoice: any;
      let settledOrder: PosOrder | null = null;
      let billedKotItems: { id: number; billed_qty: number }[] = [];

      if (chargesV2 && currentPosOrder) {
        // POS-CHARGES-01: V2 settlement via POST /pos-orders/{order_id}/settle
        const latestCart = usePosOrderStore.getState().cart;
        const sentLines = latestCart.filter((line) => line.kot_item_id != null);
        billedKotItems = sentLines.map((line) => ({
          id: line.kot_item_id as number,
          billed_qty: Number(billQtyByKotItem[line.kot_item_id as number] ?? line.qty),
        }));
        if (billedKotItems.some((line, index) => !Number.isFinite(line.billed_qty)
              || line.billed_qty < 0 || line.billed_qty > sentLines[index].qty)) {
          toast.error("Bill quantity must be between zero and the remaining KOT quantity");
          return;
        }
        billedKotItems = billedKotItems.filter((line) => line.billed_qty > 0);
        if (!billedKotItems.length) {
          toast.error("Select at least one KOT quantity to bill");
          return;
        }
        const settlePayload: PosOrderSettle = {
          expected_version: currentPosOrder.version,
          customer_id: orderMeta.customerId ?? undefined,
          customer_name: orderMeta.customerName ?? undefined,
          phone: orderMeta.customerPhone || undefined,
          employee_id: orderMeta.waiterId ?? undefined,
          discount_amount: orderMeta.discountAmount || undefined,
          auto_round_off: true,
          payment_method: paymentMode,
          bank_id: paymentMode === "BANK" ? bankId ?? undefined : undefined,
          shift_id: currentShift?.id ?? undefined,
          ...(splitMode && splitPayments.length > 0 ? { payments: splitPayments } : {}),
          order_meta_json: buildOrderMetaJsonWithNarration(),
          ...(activeKotIds.length > 0 ? { source_ids: activeKotIds } : {}),
          kot_items: billedKotItems,
        };

        invoiceRequestSent = true;
        const orderId = currentPosOrder.id;
        const res = await sendKeyed(
          { path: "v2", order: orderId, customer: settlePayload.customer_id ?? null,
            discount: settlePayload.discount_amount ?? 0, kot_items: billedKotItems },
          settlePayload, (body) => settlePosOrder(orderId, body));
        invoice = res?.invoice ?? res;
        settledOrder = res?.order ?? null;
      } else {
        // Legacy checkout flow preserved exactly
        // sendToKot updates the store immediately; this callback's cart is
        // the pre-send closure and does not contain generated rewards yet.
        const latestCart = usePosOrderStore.getState().cart;

        const items: InvoiceItemCreate[] = latestCart.map((l) => ({
          product_id: l.product_id,
          product_name: l.product_name,
          product_code: l.product_code,
          qty: l.qty,
          unit: l.unit,
          rate: l.rate,
          kot_item_id: l.kot_item_id,
          sales_unit_id: l.sales_unit_id,
          package_content_qty: l.package_content_qty,
          discount_pct: l.discount_pct,
          tax_pct: l.tax_pct,
        }));

        // Backend rejects a KOT-sourced invoice without explicit kot_items --
        // every cart line that made it into a KOT carries its kot_item_id
        // (see markCartSentToKot), billed in full (billed_qty = current qty).
        const kotItems = latestCart
          .filter((l) => l.kot_item_id != null)
          .map((l) => ({ id: l.kot_item_id as number, billed_qty: l.qty }));

        const payload: InvoiceCreate = {
          customer_id: orderMeta.customerId ?? undefined,
          customer_name: orderMeta.customerName ?? undefined,
          phone: orderMeta.customerPhone || undefined,
          employee_id: orderMeta.waiterId ?? undefined,
          discount_amount: orderMeta.discountAmount || undefined,
          auto_round_off: true,
          status: "posted",
          payment_method: paymentMode,
          bank_id: paymentMode === "BANK" ? bankId ?? undefined : undefined,
          shift_id: currentShift?.id ?? undefined,
          ...(splitMode && splitPayments.length > 0 ? { payments: splitPayments } : {}),
          order_meta_json: buildOrderMetaJsonWithNarration(),
          items,
          ...(activeKotIds.length > 0
            ? {
                source_type: "kot" as const,
                source_id: activeKotIds[activeKotIds.length - 1],
                source_ids: activeKotIds,
                kot_items: kotItems,
              }
            : {}),
        };

        invoiceRequestSent = true;
        const res = await sendKeyed(
          { path: "legacy", kots: activeKotIds, customer: payload.customer_id ?? null,
            discount: payload.discount_amount ?? 0,
            items: items.map((l) => [l.product_id, l.qty, l.rate, l.sales_unit_id, l.package_content_qty, l.kot_item_id]) },
          payload, (body) => createInvoice(body));
        invoice = (res as any)?.data?.data ?? (res as any)?.data;
      }

      toast.success(`${settledOrder?.status === "open" ? "Partial bill saved" : "Bill settled"} — Invoice ${invoice?.invoice_no ?? ""}`);
      if (hasCashLeg) loadCurrentShift();

      // Same "invoice" print type/template billingPage.tsx and
      // POSPaymentPage.tsx already use (PrintModalContext -> whichever
      // template the admin picked in Settings -> Print) -- built from the
      // cart/orderMeta this settle just billed, snapshotted before
      // resetOrder() below wipes both.
      if (printAfter && invoice) {
        // The bill prints from the invoice the server just persisted -- re-read
        // by id so amounts, payments and lines are the saved ones (falls back
        // to the settle response). Order mode / table are screen-only (not
        // stored on the invoice), so capture them before the order resets.
        let saved: RestaurantInvoice = invoice;
        if (invoice.id != null) {
          try {
            const res = await getInvoiceById(invoice.id);
            saved = res?.data?.data ?? invoice;
          } catch {
            /* keep the settle response */
          }
        }
        setBillToPrint({
          invoice: saved,
          live: {
            orderMode: orderMeta.orderType?.order_mode ?? null,
            tableName: orderMeta.tableName ?? null,
            tokenNumber: orderMeta.tokenNumber || null,
            coverCount: orderMeta.coverCount ?? null,
            deliveryAddress: orderMeta.deliveryAddress || null,
          },
        });
      }

      if (settledOrder?.status === "open") {
        applyKotBilling(billedKotItems);
        setPosOrder(settledOrder);
        setBillQtyByKotItem({});
        setOrderMeta({ discountAmount: 0 });
        await loadTodayKots();
      } else {
        resetOrder();
        setLastKot(null);
      }
      setPaymentMode("CASH");
      setBankId(null);
      setSplitMode(false);
      setSplitAmounts({ CASH: "", BANK: "", CREDIT: "" });
    } catch (err: unknown) {
      console.error(err);
      if ((err as any)?.kotWarning || (err as any)?.kotUncertain) {
        toast.error(kotSendFailureMessage(err));
        return;
      }
      if (invoiceRequestSent && isUncertainOutcome(err)) {
        // Outcome unknown: the invoice may exist. Never auto-create another.
        toast.error(
          "Settlement not confirmed. Open Invoice History to check whether this bill was created before billing again.",
          { duration: 10000 },
        );
        return;
      }
      const resErr = err as { response?: { status?: number; data?: { detail?: unknown } } };
      if (resErr?.response?.status === 409 && currentPosOrder) {
        try {
          const fresh = await getPosOrder(currentPosOrder.id);
          setPosOrder(fresh);
        } catch {
          /* keep current view */
        }
      }
      const detail = resErr?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to settle bill");
    } finally {
      settleLockRef.current = false;
      setSettling(false);
    }
  }, [
    canSettleBill,
    settling,
    orderMeta,
    cart,
    itemStatusById,
    cartSubtotal,
    sendToKot,
    buildOrderMetaJsonWithNarration,
    resetOrder,
    paymentMode,
    bankId,
    banks,
    splitMode,
    splitAmounts,
    cartGrandTotal,
    cartPayable,
    currentShift,
    loadCurrentShift,
    chargesV2,
    posOrder,
    todayKots,
    billQtyByKotItem,
    applyKotBilling,
    setOrderMeta,
    loadTodayKots,
  ]);

  const handleHold = useCallback(() => {
    // POS-CHARGES-01: an unsent V2 draft owns server-side charges that a local
    // Hold cannot keep. Block BEFORE any reset/discard; Hold/Recall for V2
    // drafts is intentionally not implemented.
    if (v2HoldBlockedReason) {
      toast.error(v2HoldBlockedReason);
      return;
    }
    if (cart.length === 0) return;
    try {
      const raw = localStorage.getItem(HOLDS_KEY);
      const holds = raw ? JSON.parse(raw) : [];
      holds.push({ activeRole, cart, orderMeta, savedAt: new Date().toISOString() });
      localStorage.setItem(HOLDS_KEY, JSON.stringify(holds));
      toast.success("Order held");
      resetOrder();
      setLastKot(null);
    } catch (err) {
      console.error(err);
      toast.error("Failed to hold order");
    }
  }, [cart, orderMeta, activeRole, resetOrder, v2HoldBlockedReason]);

  useEffect(() => {
    const activeKotIds = orderMeta.activeKotIds;
    if (activeKotIds.length === 0) {
      setItemStatusById({});
      return;
    }
    let cancelled = false;
    const load = () => {
      Promise.allSettled(activeKotIds.map((id) => getKotById(id))).then((results) => {
        if (cancelled) return;
        const next: Record<number, string> = {};
        for (const r of results) {
          if (r.status !== "fulfilled") continue;
          const k = (r.value as any)?.data?.data ?? (r.value as any)?.data;
          for (const item of k?.items ?? []) {
            next[item.id] = item.line_status;
          }
        }
        setItemStatusById(next);
        const failed = results.filter((r) => r.status === "rejected");
        if (failed.length) console.error("Some KOTs failed to load for status polling:", failed);
      });
    };
    load();
    const interval = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [orderMeta.activeKotIds]);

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

  const handleVoidSentItem = useCallback(
    (line: CartLine) => {
      if (!line.sentToKot || !line.kot_item_id) return;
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
      if (!kotId) {
        toast.error("Could not identify owning KOT for this item");
        return;
      }

      setCancellationTarget({
        type: "item",
        kotId,
        itemId: line.kot_item_id,
        itemName: line.product_name,
        qty: line.qty,
      });
      setCancellationModalOpen(true);
    },
    [todayKots, orderMeta.activeKotIds],
  );

  const handleConfirmCancellation = useCallback(
    async (reason: string) => {
      if (!cancellationTarget) return;
      setCancellationLoading(true);
      try {
        if (cancellationTarget.type === "kot") {
          for (const id of cancellationTarget.kotIds) {
            await cancelKot(id, { reason });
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
          await updateKotItemStatus(
            cancellationTarget.kotId,
            cancellationTarget.itemId,
            "cancelled",
            { reason },
          );
          toast.success(`Item "${cancellationTarget.itemName}" voided`);
          await loadTodayKots();
          setItemStatusById((prev) => ({
            ...prev,
            [cancellationTarget.itemId]: "cancelled",
          }));
          const targetLine = cart.find(
            (l) => l.kot_item_id === cancellationTarget.itemId,
          );
          if (targetLine) {
            removeLine(targetLine.line_key);
          }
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
    ],
  );

  const handleNewOrder = useCallback(() => {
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
  const handleConfirmNewOrder = useCallback(
    async (payload: {
      tableId: number | null;
      tableName: string | null;
      waiterId: number | null;
      waiterName: string | null;
      customerId: number | null;
      customerName: string | null;
      tokenNumber: string;
    }) => {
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

  // Reprints the last KOT sent on this screen -- that ONE KOT's own lines
  // (fresh from the server when reachable, else the create response), never
  // the whole cart / other rounds. Kitchen lines only, by the per-line
  // requires_kitchen snapshot. Read-only: no invoice or stock call.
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
    const reprintItems = buildKotReprintItems(source);
    if (reprintItems.length === 0) {
      toast.error("No kitchen items to print (direct-service items only)");
      return;
    }
    printKotTicket({
      kot_no: lastKot.kot_no,
      kot_date: lastKot.kot_date,
      order_type_name: orderMeta.orderType?.name,
      table_name: orderMeta.tableName,
      table_no: orderMeta.tokenNumber,
      customer_name: orderMeta.customerName,
      waiter_name: orderMeta.waiterName,
      mode_tag: buildKotModeTag(),
      packaging_note: buildPackagingNote(),
      narration: orderMeta.narration || undefined,
      items: reprintItems,
    });
  }, [lastKot, orderMeta, buildKotModeTag, buildPackagingNote]);


  // ── Hotkeys: F1 New Order, F3 Reprint KOT, F10 Send to KOT, F12 Settle
  // Bill, Escape Cancel ──
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        handleNewOrder();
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
        e.preventDefault();
        handleDiscard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNewOrder, handleReprintKot, handleSendToKot, handleSettleBill, handleDiscard]);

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
        onNewOrder={handleNewOrder}
        onTransferTable={canTransferTables ? handleOpenTransfer : undefined}
        onReprintKot={handleReprintKot}
        onOpenBillHistory={() => setBillHistoryOpen(true)}
        onOpenItem={() => setOpenItemModalOpen(true)}
        showImages={showImages}
        onToggleShowImages={() => setShowImages((v) => !v)}
        activeOrders={activeOrders}
        onResumeOrder={handleResumeOrder}
        shiftStatus={currentShift?.status === "open" ? "open" : "closed"}
        onOpenShiftManager={() => setShiftModalOpen(true)}
      />

      <ShiftModal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        currentShift={currentShift}
        onShiftChanged={loadCurrentShift}
      />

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
        onConfirm={handleConfirmNewOrder}
        onClose={() => setOrderModalOpen(false)}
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

      <SplitPaymentModal
        open={splitModalOpen}
        total={cartPayable}
        splitAmounts={splitAmounts}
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
        onConfirm={handleConfirmOrderMode}
        onClose={() => setModeModalOpen(false)}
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
        <div className="flex shrink-0 flex-col border-b border-[#E0E0E0] bg-white sm:h-full sm:min-h-0 sm:w-36 sm:border-b-0 sm:border-r lg:w-40">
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
            onAddItem={addItem}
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
            onUpdateQty={updateQty}
            onSaleUnitChange={handleSaleUnitChange}
            onBatchAllocationsChange={setBatchAllocations}
            billQtyByKotItem={chargesV2 && posOrder ? billQtyByKotItem : undefined}
            onBillQtyChange={chargesV2 && posOrder ? (id, qty) =>
              setBillQtyByKotItem((current) => ({ ...current, [id]: qty })) : undefined}
            onRemoveLine={removeLine}
            itemStatusById={itemStatusById}
            discountAmount={orderMeta.discountAmount}
            onDiscountClick={() => setDiscountModalOpen(true)}
            splitMode={splitMode}
            onToggleSplit={handleToggleSplit}
            customerName={orderMeta.customerName}
            onCustomerClick={() => setShowCustomerModal(true)}
            offerPreviews={offerPreviews}
            v2Charges={posOrder?.charges}
            roundOff={cartRoundOff}
            additionalChargesSlot={
              chargesV2 ? (
                <AdditionalCharges
                  order={posOrder}
                  orderMode={
                    ((orderModeForMode(orderMeta.orderType?.order_mode) ?? "DINE_IN").toLowerCase()) as PosOrderMode
                  }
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
          />
          {chargesV2 && (posOrder || cart.length > 0) && (
            <AdditionalCharges
              order={posOrder}
              orderMode={
                ((orderModeForMode(orderMeta.orderType?.order_mode) ?? "DINE_IN").toLowerCase()) as PosOrderMode
              }
              canManage={canManageCharges}
              onChange={setPosOrder}
              ensureOrder={() =>
                ensurePosOrder(orderModeForMode(orderMeta.orderType?.order_mode) ?? "DINE_IN")
              }
            />
          )}
          <ActionControls
            activeRole={activeRole}
            canSendToKot={canSendToKot}
            canSettleBill={canSettleBill}
            sending={sending}
            settling={settling}
            paymentMode={paymentMode}
            onPaymentModeChange={setPaymentMode}
            banks={banks}
            bankId={bankId}
            onBankChange={setBankId}
            splitMode={splitMode}
            splitAmounts={splitAmounts}
            onEditSplit={handleEditSplit}
            total={cartPayable}
            onSendToKot={handleSendToKot}
            onSendToKotAndPrint={handleSendToKotAndPrint}
            onSettleBill={() => handleSettleBill(false)}
            onSettleBillAndPrint={() => handleSettleBill(true)}
            onHold={handleHold}
            onDiscard={handleDiscard}
            canCancelKot={hasKotMasters && orderMeta.activeKotIds.length > 0}
            onCancelKot={handleCancelActiveKot}
            showDeliverySlip={
              orderMeta.orderType?.order_mode === "Delivery" || orderMeta.orderType?.order_mode === "Online"
            }
            onPrintDeliverySlip={handlePrintDeliverySlip}
            settlementUnavailableReason={v2SettlementBlockedReason}
            holdUnavailableReason={v2HoldBlockedReason}
          />
        </div>
      </div>

      <PrinterTypeDialog
        open={Boolean(billToPrint)}
        onClose={() => setBillToPrint(null)}
        onSelect={handlePrintBill}
      />

      <InvoiceHistoryModal
        open={billHistoryOpen}
        onClose={() => setBillHistoryOpen(false)}
        buildSnapshot={buildRestaurantBillPrintSnapshot}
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
    </div>
  );
}
