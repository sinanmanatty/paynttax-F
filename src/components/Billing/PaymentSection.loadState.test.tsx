// @vitest-environment jsdom
// Billing-page payment state across draft load -> save, exercised through the
// real PaymentSection and the real invoicePaymentMapping helpers (the same
// wiring billingPage.tsx uses: spread the mapping into form state and bump
// loadKey once per loaded document).
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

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
const banksResponse = { data: { data: [BANK_A, BANK_B] } };

const bankDraftB = { payment_method: "BANK", bank_id: 2, payments: [] };
const multipleDraft = {
  payment_method: "MULTIPLE",
  bank_id: null,
  payments: [
    { id: 1, mode: "CASH", amount: 40, bank_id: null },
    { id: 2, mode: "BANK", amount: 60, bank_id: 2 },
  ],
};
const cashDraft = { payment_method: "CASH", bank_id: null, payments: [] };

type Payload = ReturnType<typeof buildInvoicePaymentPayload>;
type FormState = { payment_method?: string; bank_id?: number | null; payments?: InvoicePaymentSplit[] };
type LoadedPayment = Parameters<typeof mapInvoicePaymentForEdit>[0];

function Harness({ onSave }: { onSave: (p: Payload) => void }) {
  const [form, setForm] = useState<FormState>({});
  const [loadKey, setLoadKey] = useState(0);
  const load = (inv: LoadedPayment) => {
    setForm((prev) => ({ ...prev, ...mapInvoicePaymentForEdit(inv) }));
    setLoadKey((k) => k + 1);
  };
  return (
    <>
      <button onClick={() => load(bankDraftB)}>load-bank-b</button>
      <button onClick={() => load(multipleDraft)}>load-multiple</button>
      <button onClick={() => load(cashDraft)}>load-cash</button>
      <button onClick={() => onSave(buildInvoicePaymentPayload(form))}>save</button>
      <PaymentSection
        loadKey={loadKey}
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

function setup() {
  const saves: Payload[] = [];
  render(<Harness onSave={(p) => saves.push(p)} />);
  const save = () => {
    fireEvent.click(screen.getByText("save"));
    return saves[saves.length - 1];
  };
  return { save };
}

const pickMode = (current: string, next: string) => {
  fireEvent.click(screen.getByRole("button", { name: current }));
  fireEvent.click(screen.getByRole("button", { name: next }));
};

const isMultipleModeShown = () => screen.queryByText("Add") !== null;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PaymentSection — loaded draft payment state", () => {
  it("1/2/3/11: BANK draft with Bank B survives async bank loading, reload and save", async () => {
    let resolveBanks: (v: unknown) => void = () => undefined;
    getBanks.mockReturnValue(new Promise((r) => { resolveBanks = r; }));
    getPaymentModeLedgers.mockResolvedValue(["BANK"]);
    const { save } = setup();

    fireEvent.click(screen.getByText("load-bank-b"));      // loads before the bank list arrives
    await act(async () => { resolveBanks(banksResponse); });
    await screen.findByText("Bank B");
    expect(screen.queryByText("Bank A")).toBeNull();          // primary never substituted
    expect(save()).toEqual({ payment_method: "BANK", bank_id: 2, payments: [] });

    fireEvent.click(screen.getByText("load-bank-b"));        // reload the same draft
    expect(save()).toEqual({ payment_method: "BANK", bank_id: 2, payments: [] });
  });

  it("4/5/6: MULTIPLE draft shows Multiple Mode and keeps every split + its bank", async () => {
    getBanks.mockResolvedValue(banksResponse);
    getPaymentModeLedgers.mockResolvedValue(["BANK"]);
    const { save } = setup();
    await waitFor(() => expect(getBanks).toHaveBeenCalled());

    expect(isMultipleModeShown()).toBe(false);
    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(isMultipleModeShown()).toBe(true));
    expect(screen.getByText("Multiple Mode OFF")).toBeTruthy();
    expect(save()).toEqual({
      payment_method: "MULTIPLE",
      bank_id: undefined,
      payments: [
        { mode: "CASH", amount: 40, bank_id: null },
        { mode: "BANK", amount: 60, bank_id: 2 },
      ],
    });
  });

  it("7: switching a loaded MULTIPLE draft to single BANK clears the splits", async () => {
    getBanks.mockResolvedValue(banksResponse);
    getPaymentModeLedgers.mockResolvedValue(["BANK"]);
    const { save } = setup();
    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(isMultipleModeShown()).toBe(true));

    fireEvent.click(screen.getByText("Multiple Mode OFF"));
    expect(isMultipleModeShown()).toBe(false);
    await screen.findByRole("button", { name: "MULTIPLE" });
    pickMode("MULTIPLE", "BANK");
    await screen.findByText("Bank A");                         // a fresh BANK choice uses the visible default
    expect(save()).toEqual({ payment_method: "BANK", bank_id: 1, payments: [] });
  });

  it("8: switching a loaded BANK draft to Multiple Mode works and is not reverted", async () => {
    getBanks.mockResolvedValue(banksResponse);
    getPaymentModeLedgers.mockResolvedValue(["BANK"]);
    setup();
    fireEvent.click(screen.getByText("load-bank-b"));
    await screen.findByText("Bank B");

    fireEvent.click(screen.getByText("Multiple Mode ON"));
    expect(isMultipleModeShown()).toBe(true);
    await act(async () => { await Promise.resolve(); });
    expect(isMultipleModeShown()).toBe(true);                   // the user's toggle stays
  });

  it("9: picking CASH on a loaded BANK draft drops the bank", async () => {
    getBanks.mockResolvedValue(banksResponse);
    getPaymentModeLedgers.mockResolvedValue(["BANK"]);
    const { save } = setup();
    fireEvent.click(screen.getByText("load-bank-b"));
    await screen.findByText("Bank B");

    pickMode("BANK", "CASH");
    await waitFor(() => expect(save()).toEqual({ payment_method: "CASH", bank_id: undefined, payments: [] }));
    expect(screen.queryByText("Bank B")).toBeNull();
  });

  it("10: loading another draft does not keep the previous draft's payment state", async () => {
    getBanks.mockResolvedValue(banksResponse);
    getPaymentModeLedgers.mockResolvedValue(["BANK"]);
    const { save } = setup();

    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(isMultipleModeShown()).toBe(true));
    fireEvent.click(screen.getByText("load-cash"));
    await waitFor(() => expect(isMultipleModeShown()).toBe(false));
    expect(save()).toEqual({ payment_method: "CASH", bank_id: undefined, payments: [] });

    fireEvent.click(screen.getByText("load-bank-b"));
    await screen.findByText("Bank B");
    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(isMultipleModeShown()).toBe(true));
    expect(save().bank_id).toBeUndefined();                     // no leftover invoice-level bank
  });
});
