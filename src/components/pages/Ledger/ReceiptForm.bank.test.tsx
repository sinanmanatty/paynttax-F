// Ledger Fund Receipt / Payment (POST /receipt, /payment) bank-channel modes
// (2026-10-06): Bank Transfer / Cheque / Online settle to the bank picked for
// THIS entry (default: primary eligible bank). Never the company primary by
// silent substitution, never CASH when no bank is available.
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

const PRIMARY = { id: 301, name: "ICICI", is_primary: true, payment_eligible: true };
const BANK_B = { id: 300, name: "HDFC", is_primary: false, payment_eligible: true };
const OFF = { id: 302, name: "Closed", is_primary: false, payment_eligible: false };

type Kind = "customer" | "supplier";

function setup(kind: Kind, banks: any[] = [PRIMARY, BANK_B, OFF]) {
  mocks.getBanks.mockResolvedValue({ data: { data: banks } });
  return render(<ReceiptForm type={kind} data={{ id: 5, name: "Party", balance: 1000 }} />);
}

const field = (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLSelectElement | null;
const change = (name: string, value: string) => fireEvent.change(field(name)!, { target: { value } });

async function ready() {
  await waitFor(() => expect(mocks.getBanks).toHaveBeenCalled());
  await waitFor(() => expect(field("paymentType")).not.toBeNull());
}

function fill(mode: string) {
  change("amount", "100");
  change("paymentType", mode);
  if (mode === "Cheque") change("chequeNumber", "000123");
}

async function submit(kind: Kind) {
  fireEvent.click(screen.getByText("SUBMIT"));
  const fn = kind === "customer" ? mocks.createReceipt : mocks.createPayment;
  await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
  return fn.mock.calls[0][0];
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createReceipt.mockResolvedValue({ data: { success: true } });
  mocks.createPayment.mockResolvedValue({ data: { success: true } });
});
afterEach(() => cleanup());

describe.each<Kind>(["customer", "supplier"])("%s form", (kind) => {
  it("1. Bank Transfer defaults to the primary eligible bank", async () => {
    setup(kind);
    await ready();
    fill("Bank Transfer");
    await waitFor(() => expect((field("bankId") as HTMLSelectElement).value).toBe("301"));
    expect((await submit(kind)).bank_id).toBe(301);
  });

  it.each(["Bank Transfer", "Cheque", "Online"])("2-4. %s with Bank B -> payload Bank B", async (mode) => {
    setup(kind);
    await ready();
    fill(mode);
    await waitFor(() => expect(field("bankId")).not.toBeNull());
    change("bankId", "300");
    const payload = await submit(kind);
    expect(payload.bank_id).toBe(300);
    expect(payload.payment_type).toBe(mode);
  });

  it("5. Cash sends null bank and shows no bank picker", async () => {
    setup(kind);
    await ready();
    fill("Cash");
    expect(field("bankId")).toBeNull();
    expect((await submit(kind)).bank_id).toBeNull();
  });

  it("6-7. bank-channel -> Cash clears bank; Cash -> bank-channel picks the eligible default", async () => {
    setup(kind);
    await ready();
    fill("Online");
    await waitFor(() => expect(field("bankId")).not.toBeNull());
    change("bankId", "300");
    change("paymentType", "Cash");
    expect(field("bankId")).toBeNull();
    change("paymentType", "Bank Transfer");
    await waitFor(() => expect((field("bankId") as HTMLSelectElement).value).toBe("301"));
    expect((await submit(kind)).bank_id).toBe(301);
  });

  it("ineligible banks are never offered", async () => {
    setup(kind);
    await ready();
    fill("Cheque");
    await waitFor(() => expect(field("bankId")).not.toBeNull());
    const values = Array.from((field("bankId") as HTMLSelectElement).options).map((o) => o.value);
    expect(values).toEqual(["301", "300"]);
  });

  it.each(["Bank Transfer", "Cheque", "Online"])("8. %s with no eligible bank -> blocked visibly", async (mode) => {
    setup(kind, [OFF]);
    await ready();
    fill(mode);
    expect(screen.getByText("No bank enabled for payments")).toBeTruthy();
    fireEvent.click(screen.getByText("SUBMIT"));
    await screen.findByText(/No bank is enabled for payments/);
    expect(mocks.createReceipt).not.toHaveBeenCalled();
    expect(mocks.createPayment).not.toHaveBeenCalled();
  });

  it("several eligible banks and no primary -> must pick, no arbitrary default", async () => {
    setup(kind, [{ ...PRIMARY, is_primary: false }, BANK_B]);
    await ready();
    fill("Bank Transfer");
    fireEvent.click(screen.getByText("SUBMIT"));
    await screen.findByText(/Please select the bank for Bank Transfer/);
    expect(mocks.createReceipt).not.toHaveBeenCalled();
    expect(mocks.createPayment).not.toHaveBeenCalled();
    change("bankId", "300");
    expect((await submit(kind)).bank_id).toBe(300);
  });

  it("9. selecting Bank B never touches the company primary bank", async () => {
    setup(kind);
    await ready();
    fill("Online");
    await waitFor(() => expect(field("bankId")).not.toBeNull());
    change("bankId", "300");
    await submit(kind);
    expect(mocks.updateBank).not.toHaveBeenCalled();
  });
});
