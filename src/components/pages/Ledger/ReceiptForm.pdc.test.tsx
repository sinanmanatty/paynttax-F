import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getBanks: vi.fn(),
  updateBank: vi.fn(),
  createReceipt: vi.fn(),
  createPayment: vi.fn(),
}));

vi.mock("../../../services/creations/bankService", () => ({ getBanks: mocks.getBanks, updateBank: mocks.updateBank }));
vi.mock("../../../services/billing/ledgerService", () => ({
  getCustomerInvoices: vi.fn(async () => ({ data: { success: true, data: [] } })),
  getSupplierBills: vi.fn(async () => ({ data: { success: true, data: [] } })),
  createReceipt: mocks.createReceipt,
  createPayment: mocks.createPayment,
  PAYMENT_TYPES: ["Cash", "Bank Transfer", "Cheque", "Online"],
}));
vi.mock("../../common/Select", () => ({
  default: ({ children, ...props }: any) => <select {...props}>{children}</select>,
}));

import ReceiptForm from "./ReceiptForm";

const BANK = { id: 301, name: "HDFC Bank", is_primary: true, payment_eligible: true };

const field = (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLSelectElement | null;
const change = (name: string, value: string) => fireEvent.change(field(name)!, { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getBanks.mockResolvedValue({ data: { data: [BANK] } });
  mocks.createReceipt.mockResolvedValue({ data: { success: true } });
  mocks.createPayment.mockResolvedValue({ data: { success: true } });
});

afterEach(() => cleanup());

describe("ReceiptForm PDC Automatic Identification & Date Consistency", () => {
  it("1. Backdated receipt with later cheque date is classified as PDC", async () => {
    render(<ReceiptForm type="customer" data={{ id: 10, name: "Acme Corp", balance: 5000 }} />);
    await waitFor(() => expect(field("paymentType")).not.toBeNull());

    change("amount", "2500");
    change("paymentType", "Cheque");
    change("chequeNumber", "CHQ-001");
    // Backdated receipt on 2026-10-01, cheque dated 2026-10-15 (both in past relative to today, but cheque > receipt)
    change("paymentDate", "2026-10-01");
    change("chequeDate", "2026-10-15");

    const checkbox = field("pdcCheque") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText("Auto-PDC")).toBeTruthy();

    fireEvent.click(screen.getByText("SUBMIT"));
    await waitFor(() => expect(mocks.createReceipt).toHaveBeenCalledTimes(1));

    const payload = mocks.createReceipt.mock.calls[0][0];
    expect(payload.payment_date).toBe("2026-10-01");
    expect(payload.cheque_date).toBe("2026-10-15");
    expect(payload.pdc_cheque).toBe(true);
  });

  it("2. Future-dated cheque is classified as PDC", async () => {
    render(<ReceiptForm type="customer" data={{ id: 10, name: "Acme Corp", balance: 5000 }} />);
    await waitFor(() => expect(field("paymentType")).not.toBeNull());

    change("amount", "1500");
    change("paymentType", "Cheque");
    change("chequeNumber", "CHQ-002");
    change("paymentDate", "2026-10-30");
    change("chequeDate", "2026-11-15");

    const checkbox = field("pdcCheque") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText("Auto-PDC")).toBeTruthy();

    fireEvent.click(screen.getByText("SUBMIT"));
    await waitFor(() => expect(mocks.createReceipt).toHaveBeenCalledTimes(1));

    const payload = mocks.createReceipt.mock.calls[0][0];
    expect(payload.payment_date).toBe("2026-10-30");
    expect(payload.cheque_date).toBe("2026-11-15");
    expect(payload.pdc_cheque).toBe(true);
  });

  it("3. Same-day cheque remains a normal cheque (not PDC)", async () => {
    render(<ReceiptForm type="customer" data={{ id: 10, name: "Acme Corp", balance: 5000 }} />);
    await waitFor(() => expect(field("paymentType")).not.toBeNull());

    change("amount", "1000");
    change("paymentType", "Cheque");
    change("chequeNumber", "CHQ-003");
    change("paymentDate", "2026-10-30");
    change("chequeDate", "2026-10-30");

    const checkbox = field("pdcCheque") as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    expect(screen.queryByText("Auto-PDC")).toBeNull();

    fireEvent.click(screen.getByText("SUBMIT"));
    await waitFor(() => expect(mocks.createReceipt).toHaveBeenCalledTimes(1));

    const payload = mocks.createReceipt.mock.calls[0][0];
    expect(payload.payment_date).toBe("2026-10-30");
    expect(payload.cheque_date).toBe("2026-10-30");
    expect(payload.pdc_cheque).toBe(false);
  });

  it("4. Historical saved PDC viewed after maturity preserves original PDC identity", async () => {
    // Existing saved record created on 2026-06-01 with cheque date 2026-07-01
    render(
      <ReceiptForm
        type="customer"
        data={{
          id: 10,
          name: "Acme Corp",
          balance: 5000,
          payment_date: "2026-06-01",
          cheque_date: "2026-07-01",
          cheque_number: "CHQ-HIST-01",
          payment_type: "Cheque",
          pdc_cheque: true,
        }}
      />
    );
    await waitFor(() => expect(field("paymentType")).not.toBeNull());

    const checkbox = field("pdcCheque") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText("Auto-PDC")).toBeTruthy();
    expect(field("paymentDate")?.value).toBe("2026-06-01");
    expect(field("chequeDate")?.value).toBe("2026-07-01");
  });

  it("5. Transaction date changed before saving dynamically re-evaluates PDC status", async () => {
    render(<ReceiptForm type="customer" data={{ id: 10, name: "Acme Corp", balance: 5000 }} />);
    await waitFor(() => expect(field("paymentType")).not.toBeNull());

    change("amount", "2000");
    change("paymentType", "Cheque");
    change("chequeNumber", "CHQ-DYN-01");
    change("paymentDate", "2026-10-30");
    change("chequeDate", "2026-11-05");

    // Initially chequeDate (2026-11-05) > paymentDate (2026-10-30) -> PDC
    const checkbox = field("pdcCheque") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText("Auto-PDC")).toBeTruthy();

    // User changes transaction date to 2026-11-10 (chequeDate is now EARLIER than paymentDate)
    change("paymentDate", "2026-11-10");
    expect(checkbox.checked).toBe(false);
    expect(screen.queryByText("Auto-PDC")).toBeNull();

    // User changes transaction date to 2026-11-01 (chequeDate is now LATER again)
    change("paymentDate", "2026-11-01");
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText("Auto-PDC")).toBeTruthy();

    // Submit with updated date
    fireEvent.click(screen.getByText("SUBMIT"));
    await waitFor(() => expect(mocks.createReceipt).toHaveBeenCalledTimes(1));

    const payload = mocks.createReceipt.mock.calls[0][0];
    expect(payload.payment_date).toBe("2026-11-01");
    expect(payload.cheque_date).toBe("2026-11-05");
    expect(payload.pdc_cheque).toBe(true);
  });
});
