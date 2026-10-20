import { describe, expect, it } from "vitest";
import {
  buildInvoicePaymentPayload,
  mapInvoicePaymentForEdit,
  splitPaymentMismatch,
} from "./invoicePaymentMapping";

const BANK_A = 1; // primary
const BANK_B = 2; // explicitly selected

// GET /sale/{id} shapes (backend _serialize / _serialize_payments).
const singleBankDraft = { status: "draft", payment_method: "BANK", bank_id: BANK_B, payments: [] };
const multipleDraft = {
  status: "draft",
  payment_method: "MULTIPLE",
  bank_id: null,
  payments: [
    { id: 1, mode: "CASH", amount: 40, bank_id: null },
    { id: 2, mode: "BANK", amount: 60, bank_id: BANK_B },
  ],
};
const cashDraft = { status: "draft", payment_method: "CASH", bank_id: null, payments: [] };

describe("invoice payment load mapping", () => {
  it("1: a single-mode BANK draft reloads with its saved bank, not the primary", () => {
    expect(mapInvoicePaymentForEdit(singleBankDraft)).toEqual({
      payment_method: "BANK", bank_id: BANK_B, payments: [],
    });
  });

  it("5/6: a MULTIPLE draft reloads every split with its own bank_id", () => {
    const state = mapInvoicePaymentForEdit(multipleDraft);
    expect(state.payment_method).toBe("MULTIPLE");
    expect(state.bank_id).toBeNull();
    expect(state.payments).toEqual(multipleDraft.payments);
  });

  it("9/10: a CASH draft loaded after another draft carries no bank and no splits", () => {
    const first = mapInvoicePaymentForEdit(multipleDraft);
    const second = { ...first, ...mapInvoicePaymentForEdit(cashDraft) }; // loader spreads over prev state
    expect(second).toMatchObject({ payment_method: "CASH", bank_id: null, payments: [] });
    const after = { ...mapInvoicePaymentForEdit(singleBankDraft), ...mapInvoicePaymentForEdit(cashDraft) };
    expect(after.bank_id).toBeNull();
  });
});

describe("invoice payment save payload", () => {
  it("2/3: reloaded BANK draft -> save (draft or post) sends the saved bank B", () => {
    const payload = buildInvoicePaymentPayload(mapInvoicePaymentForEdit(singleBankDraft));
    expect(payload).toEqual({ payment_method: "BANK", bank_id: BANK_B, payments: [] });
    expect(payload.bank_id).not.toBe(BANK_A);
  });

  it("5/6: reloaded MULTIPLE draft keeps every split, BANK split keeps its bank", () => {
    const payload = buildInvoicePaymentPayload(mapInvoicePaymentForEdit(multipleDraft));
    expect(payload.payment_method).toBe("MULTIPLE");
    expect(payload.bank_id).toBeUndefined();
    expect(payload.payments).toEqual([
      { mode: "CASH", amount: 40, bank_id: null },
      { mode: "BANK", amount: 60, bank_id: BANK_B },
    ]);
  });

  it("9: a non-BANK split never sends a bank_id", () => {
    const payload = buildInvoicePaymentPayload({
      payments: [
        { id: 1, mode: "CASH", amount: 10, bank_id: BANK_B },
        { id: 2, mode: "CREDIT", amount: 5, bank_id: BANK_B },
      ],
    });
    expect(payload.payments.map((p) => p.bank_id)).toEqual([null, null]);
  });

  it("retains the explicit existing-ledger-credit classification on reload and save", () => {
    const loaded = mapInvoicePaymentForEdit({
      payment_method: "MULTIPLE",
      payments: [
        { id: 1, mode: "CREDIT", amount: 300, uses_existing_ledger_credit: true },
        { id: 2, mode: "CASH", amount: 200 },
      ],
    });
    expect(buildInvoicePaymentPayload(loaded).payments).toEqual([
      { mode: "CREDIT", amount: 300, bank_id: null, uses_existing_ledger_credit: true },
      { mode: "CASH", amount: 200, bank_id: null },
    ]);
  });

  it("7: MULTIPLE cleared back to single BANK sends the invoice-level bank", () => {
    const payload = buildInvoicePaymentPayload({ payment_method: "BANK", bank_id: BANK_B, payments: [] });
    expect(payload).toEqual({ payment_method: "BANK", bank_id: BANK_B, payments: [] });
  });
});

describe("split total check", () => {
  it("12: stale splits after a total change are reported, matching splits pass", () => {
    expect(splitPaymentMismatch(multipleDraft.payments, 100)).toBeNull();
    expect(splitPaymentMismatch(multipleDraft.payments, 120)).toBe(
      "Split payments (100.00) must equal Grand Total (120.00)",
    );
    expect(splitPaymentMismatch([], 120)).toBeNull();
  });
});
