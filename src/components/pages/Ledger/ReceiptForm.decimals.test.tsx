import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/creations/bankService", () => ({
  getBanks: vi.fn(async () => ({ data: { data: [] } })),
  updateBank: vi.fn(),
}));
vi.mock("../../../services/billing/ledgerService", () => ({
  getCustomerInvoices: vi.fn(async () => ({ data: { success: true, data: [] } })),
  getSupplierBills: vi.fn(async () => ({ data: { success: true, data: [] } })),
  createReceipt: vi.fn(),
  createPayment: vi.fn(),
  PAYMENT_TYPES: ["Cash"],
}));
vi.mock("../../common/Select", () => ({
  default: ({ children, ...props }: any) => <select {...props}>{children}</select>,
}));

import ReceiptForm from "./ReceiptForm";
import { forceCurrencyForTests } from "../../../utils/currency";

afterEach(() => {
  cleanup();
  forceCurrencyForTests("INR");
});

describe("ReceiptForm amounts follow the currency decimals", () => {
  it.each([
    ["INR", 40.5, "40.50", "0.00"],
    ["KWD", 40.739, "40.739", "0.000"],
    ["JPY", 40, "40", "0"],
  ])("%s shows the due as it is owed", async (code, balance, due, zero) => {
    forceCurrencyForTests(code);
    render(<ReceiptForm type="customer" data={{ id: 10, name: "Acme", balance }} />);
    await waitFor(() => expect(screen.getByText("TOTAL DUE")).toBeTruthy());
    const values = Array.from(document.querySelectorAll("input[disabled]"), (i) => (i as HTMLInputElement).value);
    expect(values.some((v) => v.endsWith(` ${due}`))).toBe(true);
    expect((document.querySelector('[name="amount"]') as HTMLInputElement).placeholder).toBe(zero);
  });
});
