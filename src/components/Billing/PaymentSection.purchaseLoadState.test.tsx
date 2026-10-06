// @vitest-environment jsdom
// Purchase page payment state across load -> save / reset, through the real
// PaymentSection (type="purchase"). The harness mirrors PurchasePage.tsx:
// loadPurchaseById restores payment_method / bank_id / payments and bumps
// loadKey once per loaded purchase; Reset / after-save clear the form and
// bump it too.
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

type Split = { id: number; mode: string; amount: number; bank_id?: number | null };
type FormState = { payment_method?: string; bank_id?: number | null; payments?: Split[] };
type LoadedPurchase = { payment_method?: string; bank_id?: number | null; payments?: Split[] };

const multiplePurchase: LoadedPurchase = {
  payment_method: "MULTIPLE",
  bank_id: null,
  payments: [
    { id: 11, mode: "CASH", amount: 40, bank_id: null },
    { id: 12, mode: "BANK", amount: 60, bank_id: 2 },
  ],
};
const bankPurchase: LoadedPurchase = { payment_method: "BANK", bank_id: 2, payments: [] };
const creditPurchase: LoadedPurchase = { payment_method: "CREDIT", bank_id: null, payments: [] };

function Harness({ onSave }: { onSave: (f: FormState) => void }) {
  const [form, setForm] = useState<FormState>({});
  const [loadKey, setLoadKey] = useState(0);
  const load = (loaded: LoadedPurchase) => {
    // same fields as PurchasePage.loadPurchaseById
    setForm((prev) => ({
      ...prev,
      payment_method: loaded.payment_method || "CREDIT",
      bank_id: loaded.bank_id ?? null,
      payments: loaded.payments || [],
    }));
    setLoadKey((k) => k + 1);
  };
  const reset = () => {
    setForm({});
    setLoadKey((k) => k + 1);
  };
  return (
    <>
      <button onClick={() => load(multiplePurchase)}>load-multiple</button>
      <button onClick={() => load(bankPurchase)}>load-bank</button>
      <button onClick={() => load(creditPurchase)}>load-credit</button>
      <button onClick={reset}>reset</button>
      <button onClick={() => onSave(form)}>save</button>
      <PaymentSection
        type="purchase"
        loadKey={loadKey}
        saleTotal={100}
        paymentMethod={form.payment_method || "CREDIT"}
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

async function setup() {
  getBanks.mockResolvedValue({ data: { data: [
    { id: 1, name: "Bank A", is_primary: true, payment_eligible: true },
    { id: 2, name: "Bank B", is_primary: false, payment_eligible: true },
  ] } });
  getPaymentModeLedgers.mockResolvedValue(["BANK"]);
  const saves: FormState[] = [];
  render(<Harness onSave={(f) => saves.push(f)} />);
  await waitFor(() => expect(getBanks).toHaveBeenCalled());
  return () => {
    fireEvent.click(screen.getByText("save"));
    return saves[saves.length - 1];
  };
}

const multipleShown = () => screen.queryByText("Add") !== null;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PurchasePage payment state — loadKey", () => {
  it("1/2: a loaded MULTIPLE purchase shows Multiple Mode and keeps both splits + Bank B", async () => {
    const save = await setup();
    expect(multipleShown()).toBe(false);
    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(multipleShown()).toBe(true));
    expect(screen.getByText("Multiple Mode OFF")).toBeTruthy();
    expect(save().payments).toEqual(multiplePurchase.payments);
  });

  it("3: loading a single-mode purchase after a MULTIPLE one clears Multiple Mode", async () => {
    const save = await setup();
    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(multipleShown()).toBe(true));
    fireEvent.click(screen.getByText("load-credit"));
    await waitFor(() => expect(multipleShown()).toBe(false));
    expect(save()).toMatchObject({ payment_method: "CREDIT", bank_id: null, payments: [] });
  });

  it("4: Reset after a loaded MULTIPLE purchase clears the stale Multiple state", async () => {
    const save = await setup();
    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(multipleShown()).toBe(true));
    fireEvent.click(screen.getByText("reset"));
    await waitFor(() => expect(multipleShown()).toBe(false));
    expect(save().payments).toBeUndefined();
  });

  it("5: switching modes by hand after a load is not overridden", async () => {
    const save = await setup();
    fireEvent.click(screen.getByText("load-multiple"));
    await waitFor(() => expect(multipleShown()).toBe(true));
    fireEvent.click(screen.getByText("Multiple Mode OFF"));        // user leaves Multiple Mode
    await act(async () => { await Promise.resolve(); });
    expect(multipleShown()).toBe(false);
    expect(save().payments).toEqual([]);

    fireEvent.click(screen.getByText("load-bank"));
    await screen.findByText("Bank B");
    fireEvent.click(screen.getByText("Multiple Mode ON"));          // user enters Multiple Mode
    await act(async () => { await Promise.resolve(); });
    expect(multipleShown()).toBe(true);
  });

  it("6: a loaded single-mode BANK purchase keeps its saved Bank B", async () => {
    const save = await setup();
    fireEvent.click(screen.getByText("load-bank"));
    await screen.findByText("Bank B");
    expect(screen.queryByText("Bank A")).toBeNull();
    expect(save()).toMatchObject({ payment_method: "BANK", bank_id: 2, payments: [] });
  });
});
