// @vitest-environment jsdom
// Only the real BANK mode selects a Bank. UPI / CARD / GOOGLE PAY / NEFT /
// RTGS / IMPS / ONLINE are "List in Payment Mode" ledgers of their own: no
// bank picker, and the save payload never carries a (stale) bank_id.
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const { getBanks, updateBank, getPaymentModeLedgers } = vi.hoisted(() => ({
  getBanks: vi.fn(),
  updateBank: vi.fn(),
  getPaymentModeLedgers: vi.fn(),
}));
vi.mock("../../services/creations/bankService", () => ({ getBanks, updateBank }));
vi.mock("../../services/creations/ledgerService", () => ({ getPaymentModeLedgers }));

import PaymentSection from "./PaymentSection";
import {
  buildInvoicePaymentPayload,
  mapInvoicePaymentForEdit,
  type InvoicePaymentSplit,
} from "../../pages/billing/invoicePaymentMapping";

const BANK_A = { id: 1, name: "Bank A", is_primary: true, payment_eligible: true };
const BANK_B = { id: 2, name: "Bank B", is_primary: false, payment_eligible: true };
const ELECTRONIC = ["UPI", "CARD", "GOOGLE PAY", "NEFT", "RTGS", "IMPS", "ONLINE"];

type FormState = { payment_method?: string; bank_id?: number | null; payments?: InvoicePaymentSplit[] };
type Payload = ReturnType<typeof buildInvoicePaymentPayload>;

function Harness({ onSave, initial }: { onSave: (p: Payload) => void; initial: FormState }) {
  const [form, setForm] = useState<FormState>(initial);
  return (
    <>
      <button onClick={() => onSave(buildInvoicePaymentPayload(form))}>save</button>
      <PaymentSection
        loadKey={0}
        saleTotal={100}
        paymentMethod={form.payment_method || "CASH"}
        onPaymentMethodChange={(m) => setForm((f) => ({ ...f, payment_method: m }))}
        bankId={form.bank_id ?? null}
        onBankIdChange={(id) => setForm((f) => ({ ...f, bank_id: id }))}
        payments={form.payments || []}
        onPaymentsChange={(p) => setForm((f) => ({ ...f, payments: p }))}
        narration=""
        onNarrationChange={() => undefined}
      />
    </>
  );
}

async function setup(initial: FormState) {
  getBanks.mockResolvedValue({ data: { data: [BANK_A, BANK_B] } });
  getPaymentModeLedgers.mockResolvedValue(["BANK", ...ELECTRONIC]);
  const saves: Payload[] = [];
  render(<Harness initial={initial} onSave={(p) => saves.push(p)} />);
  await waitFor(() => expect(getBanks).toHaveBeenCalled());
  await screen.findByRole("button", { name: initial.payment_method || "CASH" });
  return () => {
    fireEvent.click(screen.getByText("save"));
    return saves[saves.length - 1];
  };
}

const pickMode = (current: string, next: string) => {
  fireEvent.click(screen.getByRole("button", { name: current }));
  fireEvent.click(screen.getByRole("button", { name: next }));
};
const bankPickerShown = () => screen.queryByRole("button", { name: "Change bank" }) !== null;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PaymentSection — only BANK selects a bank", () => {
  it("1/6: BANK shows the bank picker with the saved bank", async () => {
    const save = await setup(mapInvoicePaymentForEdit({ payment_method: "BANK", bank_id: 2, payments: [] }));
    await screen.findByText("Bank B");
    expect(bankPickerShown()).toBe(true);
    expect(save()).toEqual({ payment_method: "BANK", bank_id: 2, payments: [] });
  });

  it.each(ELECTRONIC)("2/3/4: %s shows no bank picker and sends no bank", async (mode) => {
    const save = await setup({ payment_method: mode, bank_id: null, payments: [] });
    expect(bankPickerShown()).toBe(false);
    expect(screen.queryByText("Bank A")).toBeNull();
    expect(save()).toEqual({ payment_method: mode, bank_id: undefined, payments: [] });
  });

  it.each(["UPI", "CARD", "CASH", "CREDIT"])("5: BANK -> %s clears the bank", async (mode) => {
    const save = await setup({ payment_method: "BANK", bank_id: 2, payments: [] });
    await screen.findByText("Bank B");
    pickMode("BANK", mode);
    await waitFor(() => expect(bankPickerShown()).toBe(false));
    expect(save()).toEqual({ payment_method: mode, bank_id: undefined, payments: [] });
  });

  it.each(["UPI", "CASH"])("6: %s -> BANK shows the picker with a visible default bank", async (mode) => {
    const save = await setup({ payment_method: mode, bank_id: null, payments: [] });
    pickMode(mode, "BANK");
    await screen.findByText("Bank A");
    expect(bankPickerShown()).toBe(true);
    expect(save()).toEqual({ payment_method: "BANK", bank_id: 1, payments: [] });
  });

  it("a stale bank_id on a non-BANK mode never reaches the payload", () => {
    expect(buildInvoicePaymentPayload({ payment_method: "UPI", bank_id: 2, payments: [] }).bank_id).toBeUndefined();
    expect(buildInvoicePaymentPayload({ payment_method: "CASH", bank_id: 2, payments: [] }).bank_id).toBeUndefined();
  });
});
