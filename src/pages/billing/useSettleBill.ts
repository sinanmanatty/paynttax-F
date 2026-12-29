import { useCallback } from "react";
import toast from "react-hot-toast";
import { usePosOrderStore } from "../../store/posOrderStore";
import { getPosOrder, settlePosOrder, type PosOrder, type PosOrderSettle } from "../../services/billing/posOrderService";
import { createInvoice, getInvoiceById, type InvoiceCreate, type InvoiceItemCreate } from "../../services/billing/invoiceService";
import { updateKotStatus } from "../../services/creations/kotMasterService";
import { isUncertainOutcome, sendWithReservedKey } from "../../components/payment/checkoutIdempotency";
import { hasSendableUnsentLines } from "../../utils/kotEligibility";
import { shouldAutoPrintKot } from "../../utils/kitchenMode";
import type { RestaurantInvoice } from "../../utils/restaurantBillPrint";
import { isCodOrder, kotSendFailureMessage } from "./restaurantOrderMeta";
import { sameCharges } from "./orderCharges";
import {
  buildBilledKotItems,
  buildLegacyInvoiceItems,
  buildLegacyInvoicePayload,
  buildLegacyKotItems,
  buildV2SettlePayload,
  checkSettlePreconditions,
} from "./restaurantSettle";

/** Everything the settle flow reads or writes on the Restaurant/Cafe POS screen. Loosely typed on purpose:
 *  the screen owns the state, this hook only runs the flow. */
export interface SettleBillDeps {
  canSettleBill: any;
  settling: any;
  setSettling: any;
  settleLockRef: any;
  v2SettlementBlockedRef: any;
  setNotReadyPrompt: any;
  kitchenMode: any;
  cart: any;
  itemStatusById: any;
  splitMode: any;
  splitAmounts: any;
  splitBankLegs: any;
  paymentMode: any;
  orderMeta: any;
  bankId: any;
  cartPayable: any;
  posOrder: any;
  setPosOrder: any;
  settleStoreRef: any;
  sendToKot: any;
  printSentKot: any;
  chargesV2: any;
  todayKots: any;
  billQtyByKotItem: any;
  setBillQtyByKotItem: any;
  defaultEmployeeId: any;
  buildOrderMetaJsonWithNarration: any;
  setBillToPrint: any;
  applyKotBilling: any;
  setOrderMeta: any;
  loadTodayKots: any;
  resetOrder: any;
  clearLastKot: any;
  setPaymentMode: any;
  setBankId: any;
  setPayModeId: any;
  setSplitMode: any;
  setSplitAmounts: any;
  setSplitBankLegs: any;
  cartSubtotal: any;
  banks: any;
  cartGrandTotal: any;
  /** The charges in the total the cashier sees (chargesOnScreen). */
  screenCharges: any;
}

/** Settle Bill (V2 order settle or legacy invoice). Moved verbatim out of RestaurantCafePOS.tsx. */
export function useSettleBill(deps: SettleBillDeps) {
  const {
    canSettleBill,
    settling,
    setSettling,
    settleLockRef,
    v2SettlementBlockedRef,
    setNotReadyPrompt,
    kitchenMode,
    cart,
    itemStatusById,
    splitMode,
    splitAmounts,
    splitBankLegs,
    paymentMode,
    orderMeta,
    bankId,
    cartPayable,
    posOrder,
    setPosOrder,
    settleStoreRef,
    sendToKot,
    printSentKot,
    chargesV2,
    todayKots,
    billQtyByKotItem,
    setBillQtyByKotItem,
    defaultEmployeeId,
    buildOrderMetaJsonWithNarration,
    setBillToPrint,
    applyKotBilling,
    setOrderMeta,
    loadTodayKots,
    resetOrder,
    clearLastKot,
    setPaymentMode,
    setBankId,
    setPayModeId,
    setSplitMode,
    setSplitAmounts,
    setSplitBankLegs,
    cartSubtotal,
    banks,
    cartGrandTotal,
    screenCharges,
  } = deps;

  const handleSettleBill = useCallback(async (printAfter = false, ignoreNotReady = false, codCashReceived = false) => {
    if (!canSettleBill || settling || settleLockRef.current) return;
    if (v2SettlementBlockedRef.current) {
      toast.error(v2SettlementBlockedRef.current);
      return;
    }

    // Pre-checks (kitchen ready, customer for credit, split adds up) live in
    // restaurantSettle.ts. itemStatusById is the live-polled map the ticket UI already uses.
    const check = checkSettlePreconditions({
      kitchenMode,
      ignoreNotReady,
      codCashPending: !codCashReceived && isCodOrder(orderMeta),
      cart,
      itemStatusById,
      splitMode,
      splitAmounts,
      splitBankLegs,
      paymentMode,
      customerId: orderMeta.customerId ?? null,
      bankId,
      cartPayable,
    });
    if (!check.ok) {
      if (check.needsConfirm) {
        setNotReadyPrompt({ message: check.message, printAfter, kind: check.confirm ?? "kitchen" });
        return;
      }
      toast.error(check.message);
      return;
    }
    const { splitPayments } = check;

    let currentPosOrder = posOrder;
    let invoiceRequestSent = false;
    let paidFirstKot: any = null;
    // UOM v3 S6: with a reserved key, both settle paths send it as the invoice idempotency key, so the server
    // binds below-minimum approvals to this bill (key:<key>) and replays instead of duplicating a retried bill.
    // The server-side rules (binding, exact price, one-time consumption) are in pricingService.
    const sendKeyed = <T,>(content: unknown, body: any, send: (request: any) => Promise<T>): Promise<T> =>
      sendWithReservedKey(settleStoreRef.current, content, body, send);
    settleLockRef.current = true;
    setSettling(true);
    try {
      let activeKotIds = orderMeta.activeKotIds;

      // What the kitchen has not got yet goes there first, and is billed with the rest as one action: all of it when a
      // cafe is paid first, or the last tea of a table. It is in the total on screen; left behind, it would be paid for
      // and neither made nor billed.
      const dishes = hasSendableUnsentLines(cart);
      if (activeKotIds.length === 0 && !dishes && cart.some((l: { sentToKot?: boolean }) => !l.sentToKot)) {
        toast.error("Add an item before billing -- charges alone cannot be settled");
        return;
      }
      if (dishes) {
        const kot = await sendToKot(true, shouldAutoPrintKot(kitchenMode));
        if (kot) {
          paidFirstKot = kot;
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

      // The order's own charges were read only now. The guest pays what the screen said: if that was something else, the
      // right total is on screen from here on and the cashier bills again.
      if (currentPosOrder && currentPosOrder !== posOrder && !sameCharges(screenCharges, currentPosOrder.charges)) {
        toast.error("The charges of this order are not what was shown. Check the new total, then bill again", { duration: 8000 });
        return;
      }

      // Billing a KOT requires the kitchen stage to be "completed" first
      // (assert_kots_billable). This screen has no separate kitchen-display
      // step, so Settle Bill completes them itself right before billing --
      // best-effort per KOT, a KOT already completed/failed here doesn't
      // block the others or the invoice.
      if (activeKotIds.length > 0) {
        await Promise.allSettled(activeKotIds.map((id: number) => updateKotStatus(id, "completed")));
      }

      let invoice: any;
      let settledOrder: PosOrder | null = null;
      let billedKotItems: { id: number; billed_qty: number }[] = [];

      if (chargesV2 && currentPosOrder) {
        // POS-CHARGES-01: V2 settlement via POST /pos-orders/{order_id}/settle
        const latestCart = usePosOrderStore.getState().cart;
        const sentLines = latestCart.filter((line) => line.kot_item_id != null);
        const billed = buildBilledKotItems(sentLines, billQtyByKotItem);
        if (!billed.ok) {
          toast.error(billed.message);
          return;
        }
        billedKotItems = billed.items;
        const settlePayload: PosOrderSettle = buildV2SettlePayload({
          orderMeta,
          defaultEmployeeId,
          paymentMode,
          bankId,
          splitMode,
          splitPayments,
          orderMetaJson: buildOrderMetaJsonWithNarration(),
          activeKotIds,
          expectedVersion: currentPosOrder.version,
          kotItems: billedKotItems,
        });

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

        const items: InvoiceItemCreate[] = buildLegacyInvoiceItems(latestCart);
        const payload: InvoiceCreate = buildLegacyInvoicePayload({
          orderMeta,
          defaultEmployeeId,
          paymentMode,
          bankId,
          splitMode,
          splitPayments,
          orderMetaJson: buildOrderMetaJsonWithNarration(),
          activeKotIds,
          items,
          kotItems: buildLegacyKotItems(latestCart),
        });

        invoiceRequestSent = true;
        const res = await sendKeyed(
          { path: "legacy", kots: activeKotIds, customer: payload.customer_id ?? null,
            discount: payload.discount_amount ?? 0,
            items: items.map((l: InvoiceItemCreate) => [l.product_id, l.qty, l.rate, l.sales_unit_id, l.package_content_qty, l.kot_item_id]) },
          payload, (body) => createInvoice(body));
        invoice = (res as any)?.data?.data ?? (res as any)?.data;
      }

      toast.success(`${settledOrder?.status === "open" ? "Partial bill saved" : "Bill settled"} — Invoice ${invoice?.invoice_no ?? ""}`);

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
            aggregatorPlatform: orderMeta.aggregatorPlatform || null,
            platformOrderId: orderMeta.platformOrderId || null,
            driverName: orderMeta.driverName || null,
            isCod: isCodOrder(orderMeta),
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
        clearLastKot();
        // Refresh now so the billed ticket leaves Active Orders and its table shows free at once,
        // instead of after the next 20-second poll.
        void loadTodayKots();
      }
      setPaymentMode("CASH");
      setBankId(null);
      setPayModeId(null);
      setSplitMode(false);
      setSplitAmounts({ CASH: "", BANK: "", CREDIT: "" });
      setSplitBankLegs([]);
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
      // Whatever became of the bill, the order is in the kitchen's hands, and a kitchen without a screen hears of it only
      // from paper. Last, because the print dialog stops everything else.
      if (paidFirstKot && shouldAutoPrintKot(kitchenMode)) printSentKot(paidFirstKot, true);
    }
  }, [
    kitchenMode,
    canSettleBill,
    settling,
    orderMeta,
    defaultEmployeeId,
    cart,
    itemStatusById,
    cartSubtotal,
    sendToKot,
    printSentKot,
    buildOrderMetaJsonWithNarration,
    resetOrder,
    paymentMode,
    bankId,
    banks,
    splitMode,
    splitAmounts,
    cartGrandTotal,
    cartPayable,
    chargesV2,
    posOrder,
    todayKots,
    billQtyByKotItem,
    applyKotBilling,
    setOrderMeta,
    loadTodayKots,
    screenCharges,
  ]);

  return handleSettleBill;
}
