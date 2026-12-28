// @vitest-environment jsdom
// A cafe bills first: the KOT is made by Save itself. A kitchen that has only a printer hears of it from paper alone.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const createInvoice = vi.fn();
vi.mock("../../services/billing/invoiceService", () => ({ createInvoice: (...a: unknown[]) => createInvoice(...a), getInvoiceById: vi.fn() }));
vi.mock("../../services/billing/posOrderService", () => ({ getPosOrder: vi.fn(), settlePosOrder: vi.fn() }));
vi.mock("../../services/creations/kotMasterService", () => ({ updateKotStatus: vi.fn(async () => ({})) }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import { createCheckoutStore } from "../../components/payment/checkoutIdempotency";
import { useSettleBill, type SettleBillDeps } from "./useSettleBill";

const kot = { id: 5, kot_no: "KOT-0005", items: [{ id: 51, product_name: "Tikka", qty: 1, kitchen_id: 1, requires_kitchen: true }] };
const order: string[] = [];
const sendToKot = vi.fn(async (..._a: unknown[]) => (order.push("kot"), kot));
const printSentKot = vi.fn((..._a: unknown[]) => void order.push("print"));

function settle(kitchenMode: string, over: Partial<SettleBillDeps> = {}) {
  const noop = vi.fn();
  const deps = {
    canSettleBill: true, settling: false, setSettling: noop, settleLockRef: { current: false }, v2SettlementBlockedRef: { current: null },
    setNotReadyPrompt: noop, kitchenMode, cart: [{ line_key: "a", product_id: 1, product_name: "Tikka", qty: 1, rate: 10, sentToKot: false }],
    itemStatusById: {}, splitMode: false, splitAmounts: { CASH: "", BANK: "", CREDIT: "" }, splitBankLegs: [], paymentMode: "CASH",
    orderMeta: { activeKotIds: [], activeKotNos: [], orderType: { id: 1, name: "Takeaway", order_mode: "Takeaway" } }, bankId: null, cartPayable: 10,
    posOrder: null, setPosOrder: noop, settleStoreRef: { current: createCheckoutStore() }, sendToKot, printSentKot, chargesV2: false, todayKots: [],
    billQtyByKotItem: {}, setBillQtyByKotItem: noop, defaultEmployeeId: 1, buildOrderMetaJsonWithNarration: () => undefined, setBillToPrint: noop,
    applyKotBilling: noop, setOrderMeta: noop, loadTodayKots: vi.fn(async () => {}), resetOrder: noop, clearLastKot: noop, setPaymentMode: noop,
    setBankId: noop, setPayModeId: noop, setSplitMode: noop, setSplitAmounts: noop, setSplitBankLegs: noop, cartSubtotal: 10, banks: [], cartGrandTotal: 10,
    ...over,
  } as SettleBillDeps;
  const { result } = renderHook(() => useSettleBill(deps));
  return act(() => result.current(false));
}

describe("pay first", () => {
  afterEach(() => {
    vi.clearAllMocks();
    order.length = 0;
  });

  it("prints the kitchen slip after the bill is saved", async () => {
    createInvoice.mockImplementation(async () => (order.push("invoice"), { data: { data: { id: 1, invoice_no: "INV-1" } } }));
    await settle("printer");
    expect(sendToKot).toHaveBeenCalledExactlyOnceWith(true, true);
    expect(printSentKot).toHaveBeenCalledExactlyOnceWith(kot, true);
    expect(order).toEqual(["kot", "invoice", "print"]); // the print window stops everything else
  });

  it("prints it also when the bill fails: the order is with the kitchen all the same", async () => {
    createInvoice.mockRejectedValue({ response: { status: 422, data: { detail: "Select a customer" } } });
    await settle("printer");
    expect(printSentKot).toHaveBeenCalledExactlyOnceWith(kot, true);
  });

  it("prints nothing where the kitchen has a screen, and nothing twice for an order already sent", async () => {
    createInvoice.mockResolvedValue({ data: { data: { id: 1, invoice_no: "INV-1" } } });
    await settle("screen");
    expect(sendToKot).toHaveBeenCalledExactlyOnceWith(true, false);
    await settle("printer", {
      cart: [{ line_key: "a", product_id: 1, product_name: "Tikka", qty: 1, rate: 10, sentToKot: true, kot_item_id: 51 }],
      orderMeta: { activeKotIds: [5], activeKotNos: ["KOT-0005"], orderType: { id: 1, name: "Dine In", order_mode: "Dine In" } },
    });
    expect(sendToKot).toHaveBeenCalledTimes(1);
    expect(printSentKot).not.toHaveBeenCalled();
  });

  it("prints nothing when the kitchen never got the order", async () => {
    sendToKot.mockRejectedValueOnce(new Error("Network Error"));
    await settle("printer");
    expect(createInvoice).not.toHaveBeenCalled();
    expect(printSentKot).not.toHaveBeenCalled();
  });
});
