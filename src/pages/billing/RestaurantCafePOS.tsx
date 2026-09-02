import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import { useAuthStore } from "../../store/authStore";
import { usePosOrderStore, type OrderType } from "../../store/posOrderStore";

import TopNav from "../../components/POS/rc/TopNav";
import NewOrderModal, { type TableOption } from "../../components/POS/rc/NewOrderModal";
import TransferTableModal from "../../components/POS/rc/TransferTableModal";
import OpenItemModal, { type OpenItemInput } from "../../components/POS/rc/OpenItemModal";
import CategoryNav from "../../components/POS/rc/CategoryNav";
import KeypadBar from "../../components/POS/rc/KeypadBar";
import ProductCatalog from "../../components/POS/rc/ProductCatalog";
import CartPanel from "../../components/POS/rc/CartPanel";
import ActionControls from "../../components/POS/rc/ActionControls";
import DiscountModal from "../../components/POS/rc/DiscountModal";
import OrderModeModal, { type OrderMode, type OrderModePayload, type CustomerOption } from "../../components/POS/rc/OrderModeModal";

import { getProducts } from "../../services/creations/productService";
import { getCategories } from "../../services/creations/categoryService";
import { getEmployees } from "../../services/creations/employeeService";
import { getAllCustomers } from "../../services/creations/customerService";
import { getTables, getOrderTypes, getKitchens, createKot, cancelKot, updateKotStatus, transferKotTable, getKotById } from "../../services/creations/kotMasterService";
import { getBanks } from "../../services/creations/bankService";
import { getPosSettings } from "../../services/creations/posSettingsService";
import { createInvoice, type InvoiceCreate, type InvoiceItemCreate } from "../../services/billing/invoiceService";
import { printKotTicket, printDeliverySlip } from "../../utils/kotPrint";
import { calcTaxLine, calcTaxTotals } from "../../utils/taxCalculation";
import { PACKAGING_FEE_RATE, DELIVERY_FEE_RATE } from "../../config/posFees";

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
  const cartSubtotal = useMemo(() => {
    const rows = cart.map((line) =>
      calcTaxLine(
        { qty: line.qty, rate: line.rate, discount_pct: line.discount_pct, tax_pct: line.tax_pct },
        "exclusive",
      ),
    );
    return calcTaxTotals(rows).sub_total;
  }, [cart]);
  const orderMeta = usePosOrderStore((s) => s.orderMeta);
  const addItem = usePosOrderStore((s) => s.addItem);
  const updateQty = usePosOrderStore((s) => s.updateQty);
  const removeLine = usePosOrderStore((s) => s.removeLine);
  const addOpenItem = usePosOrderStore((s) => s.addOpenItem);
  const setOrderMeta = usePosOrderStore((s) => s.setOrderMeta);
  const setFeeLine = usePosOrderStore((s) => s.setFeeLine);
  const markCartSentToKot = usePosOrderStore((s) => s.markCartSentToKot);
  const resetOrder = usePosOrderStore((s) => s.resetOrder);


  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [tables, setTables] = useState<TableOption[]>([]);
  const [orderTypes, setOrderTypes] = useState<OrderType[]>([]);
  const [employees, setEmployees] = useState<{ id: number; name: string }[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  // Packaging/Delivery fee rates -- fetched from /pos-settings
  // (Option 3, 2026-09-02); config/posFees.ts constants are now only
  // the fallback used before this fetch resolves / if it fails.
  const [posFeeRates, setPosFeeRates] = useState({
    packaging_fee: PACKAGING_FEE_RATE,
    delivery_fee: DELIVERY_FEE_RATE,
  });

  const [activeCategoryId, setActiveCategoryId] = useState<number | "all">("all");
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
  const [banks, setBanks] = useState<{ id: number; name: string }[]>([]);
  const [bankId, setBankId] = useState<number | null>(null);

  const [sending, setSending] = useState(false);
  const [settling, setSettling] = useState(false);
  const [lastKot, setLastKot] = useState<any>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  // Which mode's OrderModeModal is open, if any -- opened from the
  // CartPanel order-type tab click (see handleOrderTypeChange below),
  // one modal reused across all 4 modes rather than 4 near-duplicate ones.
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [modeModalKind, setModeModalKind] = useState<OrderMode | null>(null);
  const [transferring, setTransferring] = useState(false);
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

  useEffect(() => {
    (async () => {
      try {
        const [productsRes, categoriesRes, tablesRes, orderTypesRes, employeesRes, customersRes, kitchensRes, posSettingsRes] =
          await Promise.all([
            getProducts(),
            getCategories(),
            getTables(),
            getOrderTypes(),
            getEmployees(),
            getAllCustomers(),
            getKitchens(),
            // Isolated fallback -- a POS Settings hiccup shouldn't fail the
            // whole screen load the way a products/tables/etc failure
            // should; posFeeRates just stays at its config/posFees.ts
            // default when this comes back null.
            getPosSettings().catch(() => null),
          ]);

        setProducts(extractRows(productsRes).map(normalizeProduct));
        setCategories(
          extractRows(categoriesRes).map((c: any) => ({ id: c.id, name: getCategoryName(c) })),
        );
        setTables(
          extractRows(tablesRes).map((t: any) => ({
            id: t.id,
            name: t.name,
            floor_name: t.floor_name ?? null,
            section_name: t.section_name ?? null,
          })),
        );
        setKitchens(extractRows(kitchensRes).map((k: any) => ({ id: k.id, name: k.name })));
        const posSettingsRow = posSettingsRes?.data?.data ?? posSettingsRes?.data;
        if (posSettingsRow) {
          setPosFeeRates({
            packaging_fee: Number(posSettingsRow.packaging_fee ?? PACKAGING_FEE_RATE),
            delivery_fee: Number(posSettingsRow.delivery_fee ?? DELIVERY_FEE_RATE),
          });
        }
        setOrderTypes(
          extractRows(orderTypesRes).map((o: any) => ({
            id: o.id,
            name: o.name,
            order_mode: o.order_mode,
          })),
        );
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
            name: c.name || "Cash Sale",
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
      .then((res) => setBanks(extractRows(res).map((b: any) => ({ id: b.id, name: b.name }))))
      .catch(() => setBanks([]));
  }, []);

  // Default order type once the tenant's real order types are loaded --
  // Restaurant defaults to Dine In, Cafe to Takeaway; falls back to
  // whatever's first if that mode isn't configured for this tenant.
  useEffect(() => {
    if (orderMeta.orderType || orderTypes.length === 0) return;
    const wanted = activeRole === "RESTAURANT" ? "Dine In" : "Takeaway";
    const match = orderTypes.find((o) => o.order_mode === wanted) ?? orderTypes[0];
    setOrderMeta({ orderType: match });
  }, [orderTypes, activeRole, orderMeta.orderType, setOrderMeta]);

  // Table is only mandatory for Restaurant + Dine In -- Takeaway/Delivery/
  // Online orders raised from a Restaurant tenant don't need a table, and
  // Cafe never requires one (counter token instead).
  const isDineIn = orderMeta.orderType?.order_mode === "Dine In";
  const tableSatisfied = !isDineIn || orderMeta.tableId != null;
  const canSendToKot =
    activeRole === "RESTAURANT" &&
    tableSatisfied &&
    cart.some((line) => !line.sentToKot);
  const canSettleBill = cart.length > 0;

  const buildKotItems = useCallback(
    (lines: typeof cart) =>
      // Packaging/Delivery charge lines (see setFeeLine in posOrderStore.ts)
      // never reach the kitchen -- they're billing-only, added purely for
      // Settle Bill's total.
      lines
        .filter((l) => !l.isFeeLine)
        .map((l) => ({
          product_id: l.product_id,
          product_name: l.product_name,
          product_code: l.product_code,
          qty: l.qty,
          unit: l.unit,
          rate: l.rate,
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
  const handleOrderTypeChange = useCallback(
    (ot: (typeof orderTypes)[number]) => {
      setOrderMeta({ orderType: ot });
      const kind = orderModeForMode(ot.order_mode);
      if (kind) {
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
        aggregatorPlatform: payload.aggregatorPlatform,
        platformOrderId: payload.platformOrderId,
        riderPickupPin: payload.riderPickupPin,
      });

      setFeeLine(
        "packaging",
        "Packaging Charge",
        modeModalKind === "TAKEAWAY" || modeModalKind === "DELIVERY" ? posFeeRates.packaging_fee : null,
      );
      setFeeLine("delivery", "Delivery Charge", modeModalKind === "DELIVERY" ? posFeeRates.delivery_fee : null);

      setModeModalOpen(false);
    },
    [customers, orderMeta.customerId, orderMeta.customerName, orderMeta.tokenNumber, modeModalKind, posFeeRates, setOrderMeta, setFeeLine],
  );

  // Rider-facing slip -- Delivery/Online orders only (see ActionControls'
  // showDeliverySlip prop below). Uses whatever's already been sent to the
  // kitchen (lastKot) for KOT No/date; grand_total comes from cart totals
  // live rather than waiting on a settled Invoice, since the cashier may
  // want to hand the slip to the rider before Settle Bill runs.
  const handlePrintDeliverySlip = useCallback(() => {
    const rows = cart.map((line) =>
      calcTaxLine(
        { qty: line.qty, rate: line.rate, discount_pct: line.discount_pct, tax_pct: line.tax_pct },
        "exclusive",
      ),
    );
    const totals = calcTaxTotals(rows, orderMeta.discountAmount);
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
  }, [cart, orderMeta, lastKot, buildKotModeTag]);

  const sendToKot = useCallback(
    async (silent = false) => {
      const unsent = cart.filter((l) => !l.sentToKot);
      if (unsent.length === 0) return null;

      const payload = {
        customer_id: orderMeta.customerId ?? undefined,
        customer_name: orderMeta.customerName ?? undefined,
        phone: orderMeta.customerPhone || undefined,
        employee_id: orderMeta.waiterId ?? undefined,
        order_type_id: orderMeta.orderType?.id,
        order_type_name: orderMeta.orderType?.name,
        table_id: activeRole === "RESTAURANT" ? orderMeta.tableId ?? undefined : undefined,
        table_name: activeRole === "RESTAURANT" ? orderMeta.tableName ?? undefined : undefined,
        table_no: activeRole === "CAFE" ? orderMeta.tokenNumber || undefined : undefined,
        currency: "INR",
        tax_mode: "exclusive",
        order_meta_json: buildOrderMetaJson(),
        items: buildKotItems(unsent),
      };

      const res = await createKot(payload);
      const kot = res?.data?.data ?? res?.data;
      const itemIdByProductId: Record<number, number> = {};
      for (const item of kot?.items ?? []) {
        if (item.product_id != null) itemIdByProductId[item.product_id] = item.id;
      }
      markCartSentToKot(kot.id, kot.kot_no, itemIdByProductId);
      setLastKot(kot);
      if (!silent) toast.success(`Sent to kitchen — KOT ${kot.kot_no}`);
      return kot;
    },
    [cart, orderMeta, activeRole, buildKotItems, buildOrderMetaJson, markCartSentToKot],
  );

  const handleSendToKot = useCallback(async () => {
    if (!canSendToKot || sending) return;
    setSending(true);
    try {
      await sendToKot(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to send to KOT");
    } finally {
      setSending(false);
    }
  }, [canSendToKot, sending, sendToKot]);

  const handleSettleBill = useCallback(async () => {
    if (!canSettleBill || settling) return;

    // Credit/Due sales need a real customer on the invoice -- billing an
    // anonymous walk-in to receivables has nowhere to collect from later.
    if (paymentMode === "CREDIT" && orderMeta.customerId == null) {
      toast.error("Select a customer (New Order) before billing on Due/Credit");
      return;
    }

    setSettling(true);
    try {
      let activeKotIds = orderMeta.activeKotIds;

      // Cafe pay-first: nothing sent to the kitchen yet -- fire the KOT
      // and the invoice together as one action (spec: "SETTLE BILL
      // generates both the customer receipt and kitchen token").
      if (activeKotIds.length === 0 && cart.some((l) => !l.sentToKot)) {
        const kot = await sendToKot(true);
        if (kot) activeKotIds = [...activeKotIds, kot.id];
      }

      // Billing a KOT requires the kitchen stage to be "completed" first
      // (assert_kots_billable). This screen has no separate kitchen-display
      // step, so Settle Bill completes them itself right before billing --
      // best-effort per KOT, a KOT already completed/failed here doesn't
      // block the others or the invoice.
      if (activeKotIds.length > 0) {
        await Promise.allSettled(activeKotIds.map((id) => updateKotStatus(id, "completed")));
      }

      const items: InvoiceItemCreate[] = cart.map((l) => ({
        product_id: l.product_id,
        product_name: l.product_name,
        product_code: l.product_code,
        qty: l.qty,
        unit: l.unit,
        rate: l.rate,
        discount_pct: l.discount_pct,
        tax_pct: l.tax_pct,
      }));

      // Backend rejects a KOT-sourced invoice without explicit kot_items --
      // every cart line that made it into a KOT carries its kot_item_id
      // (see markCartSentToKot), billed in full (billed_qty = current qty).
      const kotItems = cart
        .filter((l) => l.kot_item_id != null)
        .map((l) => ({ id: l.kot_item_id as number, billed_qty: l.qty }));

      const payload: InvoiceCreate = {
        customer_id: orderMeta.customerId ?? undefined,
        customer_name: orderMeta.customerName ?? undefined,
        phone: orderMeta.customerPhone || undefined,
        employee_id: orderMeta.waiterId ?? undefined,
        discount_amount: orderMeta.discountAmount || undefined,
        status: "posted",
        payment_method: paymentMode,
        bank_id: paymentMode === "BANK" ? bankId ?? undefined : undefined,
        order_meta_json: buildOrderMetaJson(),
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

      const res = await createInvoice(payload);
      const invoice = (res as any)?.data?.data ?? (res as any)?.data;
      toast.success(`Bill settled — Invoice ${invoice?.invoice_no ?? ""}`);
      resetOrder();
      setLastKot(null);
      setPaymentMode("CASH");
      setBankId(null);
    } catch (err) {
      console.error(err);
      toast.error("Failed to settle bill");
    } finally {
      setSettling(false);
    }
  }, [canSettleBill, settling, orderMeta, cart, sendToKot, buildOrderMetaJson, resetOrder, paymentMode, bankId]);

  const handleHold = useCallback(() => {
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
  }, [cart, orderMeta, activeRole, resetOrder]);

  // Transfer Table -- moves every real, sent KOT on this order to a new
  // table via PUT /kot/{id}/table-transfer (transfer_kot_table_handler,
  // waiter_or_admin). Multiple activeKotIds happens when items were sent
  // to KOT in more than one batch on the same order -- all move together,
  // since they're all still on the same physical table right now.
  const handleTransferTable = useCallback(
    async (targetTableId: number) => {
      if (orderMeta.activeKotIds.length === 0) return;
      setTransferring(true);
      try {
        const results = await Promise.allSettled(
          orderMeta.activeKotIds.map((id) => transferKotTable(id, targetTableId)),
        );
        const failed = results.filter((r) => r.status === "rejected").length;
        if (failed > 0) {
          toast.error(`Transfer failed for ${failed} of ${results.length} KOT(s)`);
        }
        const succeeded = results.length - failed;
        if (succeeded > 0) {
          const table = tables.find((t) => t.id === targetTableId) ?? null;
          setOrderMeta({ tableId: targetTableId, tableName: table?.name ?? null });
          toast.success("Table transferred");
          setTransferModalOpen(false);
        }
      } finally {
        setTransferring(false);
      }
    },
    [orderMeta.activeKotIds, tables, setOrderMeta],
  );

  useEffect(() => {
    const activeKotIds = orderMeta.activeKotIds;
    if (activeKotIds.length === 0) {
      setItemStatusById({});
      return;
    }
    let cancelled = false;
    const load = () => {
      Promise.all(activeKotIds.map((id) => getKotById(id)))
        .then((results) => {
          if (cancelled) return;
          const next: Record<number, string> = {};
          for (const r of results) {
            const k = (r as any)?.data?.data ?? (r as any)?.data;
            for (const item of k?.items ?? []) {
              next[item.id] = item.line_status;
            }
          }
          setItemStatusById(next);
        })
        .catch((err) => console.error(err));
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

  const handleCancel = useCallback(async () => {
    if (orderMeta.activeKotIds.length > 0) {
      try {
        await Promise.all(orderMeta.activeKotIds.map((id) => cancelKot(id)));
        toast.success("KOT(s) cancelled, stock restored");
      } catch (err) {
        console.error(err);
        toast.error("Failed to cancel one or more KOTs — check KOT list");
      }
    }
    resetOrder();
    setLastKot(null);
  }, [orderMeta.activeKotIds, resetOrder]);

  const handleNewOrder = useCallback(() => {
    setOrderModalOpen(true);
  }, []);

  const handleConfirmNewOrder = useCallback(
    (payload: {
      tableId: number | null;
      tableName: string | null;
      waiterId: number | null;
      waiterName: string | null;
      customerId: number | null;
      customerName: string | null;
      tokenNumber: string;
    }) => {
      resetOrder();
      setLastKot(null);
      setOrderMeta(payload);
      setOrderModalOpen(false);
    },
    [resetOrder, setOrderMeta],
  );

  const handleReprintKot = useCallback(() => {
    if (!lastKot) {
      toast.error("No KOT sent yet on this screen");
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
      items: cart
        .filter((l) => !l.isFeeLine)
        .map((l) => ({
          product_name: l.product_name,
          product_code: l.product_code,
          qty: l.qty,
          unit: l.unit,
        })),
    });
  }, [lastKot, orderMeta, cart, buildKotModeTag, buildPackagingNote]);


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
        handleCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNewOrder, handleReprintKot, handleSendToKot, handleSettleBill, handleCancel]);

  const categoryTabs = useMemo(
    () => categories.map((c) => ({ id: c.id, name: c.name })),
    [categories],
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F1F3F6]">
      <TopNav
        search={topSearch}
        onSearchChange={setTopSearch}
        onNewOrder={handleNewOrder}
        onReprintKot={handleReprintKot}
        onOpenItem={() => setOpenItemModalOpen(true)}
        showImages={showImages}
        onToggleShowImages={() => setShowImages((v) => !v)}
      />

      <NewOrderModal
        open={orderModalOpen}
        activeRole={activeRole}
        tables={tables}
        employees={employees}
        customers={customers}
        onConfirm={handleConfirmNewOrder}
        onClose={() => setOrderModalOpen(false)}
      />

      <TransferTableModal
        open={transferModalOpen}
        tables={tables}
        currentTableId={orderMeta.tableId}
        currentTableName={orderMeta.tableName}
        submitting={transferring}
        onConfirm={handleTransferTable}
        onClose={() => setTransferModalOpen(false)}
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

      <OrderModeModal
        open={modeModalOpen}
        mode={modeModalKind}
        tables={tables}
        customers={customers}
        orderTypes={orderTypes}
        initial={orderModeInitial}
        onConfirm={handleConfirmOrderMode}
        onClose={() => setModeModalOpen(false)}
      />

      <OpenItemModal
        open={openItemModalOpen}
        kitchens={kitchens}
        submitting={false}
        onConfirm={handleAddOpenItem}
        onClose={() => setOpenItemModalOpen(false)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Far-left: category navigation only (reference design). */}
        <div className="flex h-full min-h-0 w-40 shrink-0 flex-col border-r border-[#E0E0E0] bg-white">
          <CategoryNav
            categories={categoryTabs}
            activeCategoryId={activeCategoryId}
            onSelect={setActiveCategoryId}
          />
        </div>

        {/* Center: product grid, keypad bar pinned below it. */}
        <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden border-r border-[#E0E0E0] bg-white">
          <ProductCatalog
            products={products}
            categoryId={activeCategoryId}
            onAddItem={addItem}
            showImages={showImages}
          />
          <KeypadBar
            pendingCount={cart.filter((l) => !l.sentToKot).length}
            value={qtyDraft}
            onDigit={handleQtyDigit}
            onAdd={() => handleApplyQty(1)}
            onLess={() => handleApplyQty(-1)}
            onBack={handleQtyBack}
            onClearDraft={handleQtyClear}
            disabled={cart.length === 0}
          />
        </div>

        <div className="flex h-full shrink-0 flex-col">
          <CartPanel
            cart={cart}
            orderTypes={orderTypes}
            activeOrderType={orderMeta.orderType}
            onOrderTypeChange={handleOrderTypeChange}
            onUpdateQty={updateQty}
            onRemoveLine={removeLine}
            itemStatusById={itemStatusById}
            discountAmount={orderMeta.discountAmount}
            onDiscountClick={() => setDiscountModalOpen(true)}
          />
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
            onSendToKot={handleSendToKot}
            onSettleBill={handleSettleBill}
            onHold={handleHold}
            onCancel={handleCancel}
            hasActiveKot={orderMeta.activeKotIds.length > 0}
            currentTableId={orderMeta.tableId}
            onTransferTable={() => setTransferModalOpen(true)}
            showDeliverySlip={
              orderMeta.orderType?.order_mode === "Delivery" || orderMeta.orderType?.order_mode === "Online"
            }
            onPrintDeliverySlip={handlePrintDeliverySlip}
          />
        </div>
      </div>
    </div>
  );
}
