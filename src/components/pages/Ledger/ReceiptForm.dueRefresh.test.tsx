import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createReceipt: vi.fn(),
  createPayment: vi.fn(),
  getCustomerById: vi.fn(),
  getSupplierById: vi.fn(),
}));

vi.mock("../../../services/creations/bankService", () => ({
  getBanks: vi.fn(async () => ({ data: { data: [] } })),
  updateBank: vi.fn(),
}));
vi.mock("../../../services/billing/ledgerService", () => ({
  getCustomerInvoices: vi.fn(async () => ({ data: { success: true, data: [] } })),
  getSupplierBills: vi.fn(async () => ({ data: { success: true, data: [] } })),
  createReceipt: mocks.createReceipt,
  createPayment: mocks.createPayment,
  PAYMENT_TYPES: ["Cash"],
}));
vi.mock("../../../services/creations/customerService", () => ({ getCustomerById: mocks.getCustomerById }));
vi.mock("../../../services/creations/supplierService", () => ({ getSupplierById: mocks.getSupplierById }));
vi.mock("../../common/Select", () => ({
  default: ({ children, ...props }: any) => <select {...props}>{children}</select>,
}));

import ReceiptForm from "./ReceiptForm";

const field = (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement;
const totalDue = () => screen.getByText("TOTAL DUE").parentElement!.querySelector("input")!.value;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createReceipt.mockResolvedValue({ data: { success: true, data: { receipt_no: "RCP-0002" } } });
  mocks.createPayment.mockResolvedValue({ data: { success: true, data: { payment_no: "PAY-0002" } } });
});

afterEach(() => cleanup());

// Staff flow test 2026-12-26: after a receipt, TOTAL DUE kept the amount from before it.
describe("Settle form TOTAL DUE after a save", () => {
  it("shows the customer's new due as soon as the receipt is saved", async () => {
    mocks.getCustomerById.mockResolvedValue({ data: { data: { current_ledger_balance: 0 } } });
    render(<ReceiptForm type="customer" data={{ id: 10, name: "Acme", balance: 200 }} />);
    await waitFor(() => expect(totalDue()).toMatch(/ 200\.00$/));
    fireEvent.change(field("amount"), { target: { value: "200" } });
    fireEvent.click(screen.getByText("SUBMIT"));
    await waitFor(() => expect(mocks.createReceipt).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(totalDue()).toMatch(/ 0\.00$/));
    expect(mocks.getCustomerById).toHaveBeenCalledWith(10);
  });

  it("shows what is still owed to the supplier after a part payment", async () => {
    // Supplier ledger balance is Dr - Cr: owed 550 is -550.
    mocks.getSupplierById.mockResolvedValue({ data: { data: { current_ledger_balance: -550 } } });
    render(<ReceiptForm type="supplier" data={{ id: 20, name: "Vendor", balance: 1050 }} />);
    await waitFor(() => expect(totalDue()).toMatch(/ 1050\.00$/));
    fireEvent.change(field("amount"), { target: { value: "500" } });
    fireEvent.click(screen.getByText("SUBMIT"));
    await waitFor(() => expect(mocks.createPayment).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(totalDue()).toMatch(/ 550\.00$/));
  });

  it("keeps the shown due when the balance cannot be read", async () => {
    mocks.getCustomerById.mockRejectedValue(new Error("offline"));
    render(<ReceiptForm type="customer" data={{ id: 10, name: "Acme", balance: 200 }} />);
    await waitFor(() => expect(totalDue()).toMatch(/ 200\.00$/));
    fireEvent.change(field("amount"), { target: { value: "50" } });
    fireEvent.click(screen.getByText("SUBMIT"));
    await waitFor(() => expect(mocks.getCustomerById).toHaveBeenCalledTimes(1));
    expect(totalDue()).toMatch(/ 200\.00$/);
  });
});
