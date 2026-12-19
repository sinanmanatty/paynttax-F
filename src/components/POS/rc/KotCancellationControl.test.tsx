import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import KotCancellationModal from "./KotCancellationModal";
import ActionControls, { type SplitAmounts } from "./ActionControls";
import CartPanel from "./CartPanel";
import { usePosOrderStore, type CartLine, type OrderType } from "../../../store/posOrderStore";

afterEach(cleanup);

describe("KotCancellationModal", () => {
  it("renders correctly and requires a non-empty cancellation reason", async () => {
    const handleConfirm = vi.fn();
    const handleClose = vi.fn();

    render(
      <KotCancellationModal
        open={true}
        confirmLoading={false}
        title="Cancel KOT #KOT-001"
        targetDescription="Table 4 - 3 items"
        onConfirm={handleConfirm}
        onClose={handleClose}
      />
    );

    expect(screen.getByText("Cancel KOT #KOT-001")).toBeTruthy();
    expect(screen.getByText("Table 4 - 3 items")).toBeTruthy();

    const confirmBtn = screen.getByRole("button", { name: /confirm cancel/i });

    // Click confirm without reason -> shows error message
    fireEvent.click(confirmBtn);
    expect(screen.getByText("Please specify a reason for cancellation.")).toBeTruthy();
    expect(handleConfirm).not.toHaveBeenCalled();

    // Click quick reason
    const quickBtn = screen.getByRole("button", { name: "Customer Changed Mind" });
    fireEvent.click(quickBtn);

    // Confirm now succeeds
    fireEvent.click(confirmBtn);
    expect(handleConfirm).toHaveBeenCalledWith("Customer Changed Mind");
  });

  it("handles custom text input and trims whitespace", () => {
    const handleConfirm = vi.fn();
    const handleClose = vi.fn();

    render(
      <KotCancellationModal
        open={true}
        confirmLoading={false}
        title="Void Item"
        targetDescription="Grilled Salmon (Qty: 2)"
        isItemVoid={true}
        onConfirm={handleConfirm}
        onClose={handleClose}
      />
    );

    const textarea = screen.getByPlaceholderText(/describe the reason for cancellation/i);
    const confirmBtn = screen.getByRole("button", { name: /confirm void/i });

    // Whitespace only -> fails validation
    fireEvent.change(textarea, { target: { value: "   " } });
    fireEvent.click(confirmBtn);
    expect(screen.getByText("Please specify a reason for cancellation.")).toBeTruthy();
    expect(handleConfirm).not.toHaveBeenCalled();

    // Valid text
    fireEvent.change(textarea, { target: { value: "Guest changed mind" } });
    fireEvent.click(confirmBtn);
    expect(handleConfirm).toHaveBeenCalledWith("Guest changed mind");
  });
});

describe("ActionControls - KOT Cancellation Permission Gate", () => {
  const defaultActionProps = {
    activeRole: "RESTAURANT" as const,
    canSendToKot: true,
    canSettleBill: true,
    sending: false,
    settling: false,
    paymentMode: "CASH" as const,
    onPaymentModeChange: vi.fn(),
    banks: [],
    bankId: null,
    onBankChange: vi.fn(),
    splitMode: false,
    splitAmounts: { CASH: "0", BANK: "0", CREDIT: "0" } as SplitAmounts,
    onEditSplit: vi.fn(),
    total: 100,
    onSendToKot: vi.fn(),
    onSendToKotAndPrint: vi.fn(),
    onSettleBill: vi.fn(),
    onSettleBillAndPrint: vi.fn(),
    onHold: vi.fn(),
    onDiscard: vi.fn(),
  };

  it("does not render Cancel KOT button if user lacks permission", () => {
    render(
      <ActionControls
        {...defaultActionProps}
        canCancelKot={false}
      />
    );

    expect(screen.queryByRole("button", { name: "More actions" })).toBeNull();
    expect(screen.queryByRole("button", { name: /cancel kot/i })).toBeNull();
  });

  it("renders Cancel KOT button when authorized and active KOTs exist", () => {
    const onCancelKot = vi.fn();
    render(
      <ActionControls
        {...defaultActionProps}
        canCancelKot={true}
        onCancelKot={onCancelKot}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const btn = screen.getByRole("button", { name: /cancel kot/i });
    expect(btn).toBeTruthy();
    fireEvent.click(btn);
    expect(onCancelKot).toHaveBeenCalledTimes(1);
  });
});

describe("CartPanel - Item Void Control", () => {
  const dummyItem: CartLine = {
    line_key: "item-1",
    product_id: 101,
    product_name: "Butter Chicken",
    qty: 1,
    rate: 280,
    tax_pct: 5,
    unit: "Nos",
    discount_pct: 0,
    sentToKot: true,
    kot_item_id: 501,
  };

  const defaultCartProps = {
    orderTypes: [] as OrderType[],
    activeOrderType: null as OrderType | null,
    onOrderTypeChange: vi.fn(),
    onUpdateQty: vi.fn(),
    onRemoveLine: vi.fn(),
    discountAmount: 0,
    onDiscountClick: vi.fn(),
    splitMode: false,
    onToggleSplit: vi.fn(),
    customerName: null,
    onCustomerClick: vi.fn(),
  };

  it("does not render Void button if user lacks canVoidItem", () => {
    render(
      <CartPanel
        {...defaultCartProps}
        cart={[dummyItem]}
        itemStatusById={{ 501: "in_progress" }}
        canVoidItem={false}
      />
    );

    expect(screen.queryByTitle(/void \/ cancel this kitchen item/i)).toBeNull();
  });

  it("renders Void button for sent items when authorized and fires callback", () => {
    const onVoidSentItem = vi.fn();
    render(
      <CartPanel
        {...defaultCartProps}
        cart={[dummyItem]}
        itemStatusById={{ 501: "in_progress" }}
        canVoidItem={true}
        onVoidSentItem={onVoidSentItem}
      />
    );

    const voidBtn = screen.getByTitle(/void \/ cancel this kitchen item/i);
    expect(voidBtn).toBeTruthy();
    fireEvent.click(voidBtn);
    expect(onVoidSentItem).toHaveBeenCalledWith(dummyItem);
  });

  it("renders VOID badge for cancelled lines", () => {
    render(
      <CartPanel
        {...defaultCartProps}
        cart={[dummyItem]}
        itemStatusById={{ 501: "cancelled" }}
        canVoidItem={true}
      />
    );

    expect(screen.getByText("VOID")).toBeTruthy();
    // Cannot void an already voided item
    expect(screen.queryByTitle(/void \/ cancel this kitchen item/i)).toBeNull();
  });
});

describe("posOrderStore - Filter Cancelled KOTs and Items", () => {
  it("resumeTableKots ignores cancelled KOTs and cancelled items", () => {
    const store = usePosOrderStore.getState();

    const mockKots = [
      {
        id: 1,
        kot_no: "KOT-001",
        status: "cancelled",
        is_cancelled: true,
        items: [
          { id: 10, product_id: 1, product_name: "Item A", qty: 1, rate: 100, tax_pct: 5, line_status: "cancelled" }
        ]
      },
      {
        id: 2,
        kot_no: "KOT-002",
        status: "in_progress",
        is_cancelled: false,
        items: [
          { id: 20, product_id: 2, product_name: "Item B", qty: 2, rate: 150, tax_pct: 5, line_status: "in_progress" },
          { id: 21, product_id: 3, product_name: "Item C (Voided)", qty: 1, rate: 200, tax_pct: 5, line_status: "cancelled" }
        ]
      }
    ];

    store.resumeTableKots(mockKots, null);

    const cart = usePosOrderStore.getState().cart;
    // Item A from cancelled KOT-001 is excluded
    // Item C from KOT-002 is cancelled, so it is excluded
    // Only Item B should be in the active cart
    expect(cart).toHaveLength(1);
    expect(cart[0].product_name).toBe("Item B");
    expect(cart[0].qty).toBe(2);
  });
});
