// @vitest-environment jsdom
// A cafe bills first: the KOT is made by Save itself. A kitchen that has only a printer hears of it from paper alone.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const createInvoice = vi.fn();
vi.mock("../../services/billing/invoiceService", () => ({ createInvoice: (...a: unknown[]) => createInvoice(...a), getInvoiceById: vi.fn() }));
const orders = vi.hoisted(() => ({ get: vi.fn(), settle: vi.fn() }));
vi.mock("../../services/billing/posOrderService", () => ({ getPosOrder: orders.get, settlePosOrder: orders.settle }));
vi.mock("../../services/creations/kotMasterService", () => ({ updateKotStatus: vi.fn(async () => ({})) }));
vi.mock("react-hot-toast", () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import toast from "react-hot-toast";
import { createCheckoutStore } from "../../components/payment/checkoutIdempotency";
import { usePosOrderStore } from "../../store/posOrderStore";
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
    screenCharges: [], ...over,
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

describe("the charges of the order, read only when the bill is saved", () => {
  const service = { id: -4, charge_type_id: 4, name: "Service Charge", calculation: "percent", percent: "10", basis: "after_discount", amount: "1", tax_exempt: true, status: "active", source: "auto" };
  const saved = (...charges: unknown[]) => ({ id: 9, version: 2, status: "open", charges });
  const v2 = (screenCharges: unknown[], over: Partial<SettleBillDeps> = {}) => {
    sendToKot.mockResolvedValueOnce({ ...kot, pos_order_id: 9 } as never);
    usePosOrderStore.setState({ cart: [{ line_key: "a", product_id: 1, qty: 1, rate: 10, sentToKot: true, kot_item_id: 51 }] as never });
    return settle("screen", { chargesV2: true, screenCharges, ...over });
  };
  afterEach(() => vi.clearAllMocks());

  it("bills when the server charges what the screen said", async () => {
    orders.get.mockResolvedValue(saved({ ...service, id: 31, amount: "1.00" }));
    orders.settle.mockResolvedValue({ invoice: { id: 1, invoice_no: "INV-1" }, order: { status: "settled" } });
    await v2([service]);
    expect(orders.settle).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each([["a charge the screen did not show", []], ["another rate", [{ ...service, percent: "12" }]]])("stops at %s, and shows the order as it is", async (_what, shown) => {
    const actual = saved({ ...service, id: 31 });
    const setPosOrder = vi.fn();
    orders.get.mockResolvedValue(actual);
    await v2(shown, { setPosOrder });
    expect(orders.settle).not.toHaveBeenCalled();
    expect(setPosOrder).toHaveBeenCalledWith(actual);
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/Check the new total/);
  });

  it("does the same for a ticket that was opened a moment ago", async () => {
    orders.get.mockResolvedValue(saved({ ...service, id: 31 }));
    usePosOrderStore.setState({ cart: [{ line_key: "a", product_id: 1, qty: 1, rate: 10, sentToKot: true, kot_item_id: 51 }] as never });
    await settle("screen", { chargesV2: true, todayKots: [{ id: 5, pos_order_id: 9 }], itemStatusById: { 51: "completed" },
      cart: [{ line_key: "a", product_id: 1, product_name: "Tikka", qty: 1, rate: 10, sentToKot: true, kot_item_id: 51 }],
      orderMeta: { activeKotIds: [5], activeKotNos: ["KOT-0005"], orderType: { id: 1, name: "Dine In", order_mode: "Dine In" } } });
    expect(orders.settle).not.toHaveBeenCalled();
  });
});

describe("a dish added after the last KOT and not sent yet", () => {
  const sent = { line_key: "a", product_id: 1, product_name: "Tikka", qty: 1, rate: 10, sentToKot: true, kot_item_id: 51 };
  const tea = { line_key: "b", product_id: 2, product_name: "Tea", qty: 2, rate: 5, sentToKot: false };
  const table = { activeKotIds: [5], activeKotNos: ["KOT-0005"], orderType: { id: 1, name: "Dine In", order_mode: "Dine In" } };
  const secondRound = (pos_order_id: number | null) => sendToKot.mockImplementationOnce(async () => {
    order.push("kot");
    usePosOrderStore.setState({ cart: [sent, { ...tea, sentToKot: true, kot_item_id: 61 }] as never });
    return { ...kot, id: 6, kot_no: "KOT-0006", pos_order_id };
  });
  afterEach(() => {
    vi.clearAllMocks();
    order.length = 0;
  });

  it("goes to the kitchen with Save, and is on the bill", async () => {
    const running = { id: 9, version: 3, status: "open", charges: [] };
    secondRound(9);
    orders.get.mockResolvedValue(running);
    orders.settle.mockImplementation(async () => (order.push("invoice"), { invoice: { id: 1, invoice_no: "INV-1" }, order: { status: "settled" } }));
    await settle("printer", { chargesV2: true, posOrder: running, cart: [sent, tea], orderMeta: table, todayKots: [{ id: 5, pos_order_id: 9 }], cartPayable: 20 });
    expect(orders.settle.mock.calls[0][1]).toMatchObject({ kot_items: [{ id: 51, billed_qty: 1 }, { id: 61, billed_qty: 2 }], source_ids: [5, 6] });
    expect(printSentKot).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ kot_no: "KOT-0006" }), true);
    expect(order).toEqual(["kot", "invoice", "print"]);
  });

  it("the same for a company without order charges", async () => {
    secondRound(null);
    createInvoice.mockResolvedValue({ data: { data: { id: 1, invoice_no: "INV-1" } } });
    await settle("none", { cart: [sent, tea], orderMeta: table });
    expect(createInvoice.mock.calls[0][0]).toMatchObject({ kot_items: [{ id: 51, billed_qty: 1 }, { id: 61, billed_qty: 2 }], source_ids: [5, 6] });
  });

  it("nothing is billed when the kitchen did not get it", async () => {
    sendToKot.mockRejectedValueOnce({ response: { status: 409, data: { detail: "Sold out" } } });
    await settle("none", { cart: [sent, tea], orderMeta: table });
    expect(createInvoice).not.toHaveBeenCalled();
  });

  it("an old fee line alone is no dish: the ticket is billed as it is", async () => {
    usePosOrderStore.setState({ cart: [sent] as never });
    createInvoice.mockResolvedValue({ data: { data: { id: 1, invoice_no: "INV-1" } } });
    await settle("none", { cart: [sent, { ...tea, product_id: null, isFeeLine: true }], orderMeta: table });
    expect(sendToKot).not.toHaveBeenCalled();
    expect(createInvoice).toHaveBeenCalledTimes(1);
  });
});
