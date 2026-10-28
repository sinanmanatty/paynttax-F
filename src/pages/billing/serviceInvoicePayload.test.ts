import { describe, expect, it } from "vitest";
import {
  SERVICE_INVOICE_ITEM_FIELDS,
  SERVICE_INVOICE_PAYMENT_FIELDS,
  SERVICE_INVOICE_REQUEST_FIELDS,
  attemptFor,
  buildServiceInvoicePayload,
  payloadFingerprint,
  serviceInvoiceErrorText,
  validateServiceInvoiceForm,
} from "./serviceInvoicePayload";
import { isServiceOrNonInventoryProduct } from "../../components/common/ProductSearchInput";

const item = (extra: Record<string, unknown> = {}) => ({
  product_id: 11, product_name: "AC Repair", product_code: "SRV1", qty: 2, unit: "Nos", rate: 100,
  discount_pct: 10, tax_id: 4, tax_pct: 18, scope: "Annual service visit", specification: "<p>x</p>",
  components: [{ component_name: "CGST", component_rate: 9, component_amount: 9 }], kot_item_id: 0, ...extra,
});

const build = (formState: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
  buildServiceInvoicePayload({
    idempotencyKey: "k1", invoiceDate: "2026-10-28", items: [item()], discountAmount: 25, adjustmentAmount: 0,
    formState: { customer_id: 5, customer_name: "Acme", trn_no: "29ABC", phone: "99", currency: "INR",
      tax_mode: "exclusive", payment_method: "CASH", payments: [], narration: "n", ...formState },
    ...extra,
  } as Parameters<typeof buildServiceInvoicePayload>[0]);

describe("Service Invoice payload matches the SI-1 backend schema", () => {
  it("only sends fields the backend accepts (extra=forbid) and no client totals", () => {
    const payload = build();
    for (const key of Object.keys(payload)) expect(SERVICE_INVOICE_REQUEST_FIELDS).toContain(key);
    for (const line of payload.items) {
      for (const key of Object.keys(line)) expect(SERVICE_INVOICE_ITEM_FIELDS).toContain(key);
      expect(line).not.toHaveProperty("components");
      expect(line).not.toHaveProperty("specification");
    }
    expect(payload).not.toHaveProperty("grand_total");
    expect(payload).not.toHaveProperty("status");
    expect(payload).not.toHaveProperty("sub_total");
  });

  it("maps service id, scope, qty, rate, line discount, Tax Master id and the invoice discount", () => {
    const payload = build();
    expect(payload.items).toEqual([{
      product_id: 11, product_name: "AC Repair", product_code: "SRV1", scope_of_service: "Annual service visit",
      qty: 2, unit: "Nos", rate: 100, discount_pct: 10, tax_id: 4, tax_pct: 18,
    }]);
    expect(payload).toMatchObject({ idempotency_key: "k1", customer_id: 5, discount_amount: 25, tax_mode: "exclusive" });
  });

  it("sends tax_id null for a line without a Tax Master selection and blank scope as undefined", () => {
    const payload = build({}, { items: [item({ tax_id: 0, tax_pct: 5, scope: "  " })] });
    expect(payload.items[0].tax_id).toBeNull();
    expect(payload.items[0].scope_of_service).toBeUndefined();
  });

  it("skips empty/zero-qty rows and supports inclusive pricing", () => {
    const payload = build({ tax_mode: "inclusive" }, { items: [item(), item({ product_id: 0 }), item({ qty: 0 })] });
    expect(payload.items).toHaveLength(1);
    expect(payload.tax_mode).toBe("inclusive");
  });

  it("CASH / CREDIT / UPI never carry a bank, even if a stale bank is in the form", () => {
    for (const mode of ["CASH", "CREDIT", "UPI"]) {
      const payload = build({ payment_method: mode, bank_id: 9 });
      expect(payload.payment_method).toBe(mode);
      expect(payload.bank_id).toBeUndefined();
      expect(payload.payments).toEqual([]);
    }
  });

  it("BANK keeps the explicitly selected bank (never swapped for another)", () => {
    const payload = build({ payment_method: "BANK", bank_id: 7 });
    expect(payload).toMatchObject({ payment_method: "BANK", bank_id: 7, payments: [] });
  });

  it("multiple payments: MULTIPLE, each BANK split keeps its own bank, others carry none", () => {
    const payload = build({
      payment_method: "BANK", bank_id: 99,
      payments: [
        { id: 1, mode: "CASH", amount: 100 },
        { id: 2, mode: "BANK", amount: 200, bank_id: 8 },
        { id: 3, mode: "CREDIT", amount: 50 },
      ],
    });
    expect(payload.payment_method).toBe("MULTIPLE");
    expect(payload.bank_id).toBeUndefined();
    expect(payload.payments).toEqual([
      { mode: "CASH", amount: 100, bank_id: null },
      { mode: "BANK", amount: 200, bank_id: 8 },
      { mode: "CREDIT", amount: 50, bank_id: null },
    ]);
    for (const p of payload.payments) for (const key of Object.keys(p)) expect(SERVICE_INVOICE_PAYMENT_FIELDS).toContain(key);
  });

  it("refuses 'use existing customer credit' instead of silently dropping it", () => {
    expect(() => build({ payments: [{ id: 1, mode: "CREDIT", amount: 10, uses_existing_ledger_credit: true }] }))
      .toThrow(/not supported/);
  });
});

describe("local validation", () => {
  const ok = { customerId: 5, items: [item()], payments: [], grandTotal: 100 };
  it("accepts a complete form", () => expect(validateServiceInvoiceForm(ok)).toBeNull());
  it("requires customer, a service line and a positive total", () => {
    expect(validateServiceInvoiceForm({ ...ok, customerId: "" })).toMatch(/Customer/);
    expect(validateServiceInvoiceForm({ ...ok, items: [] })).toMatch(/at least one service/);
    expect(validateServiceInvoiceForm({ ...ok, grandTotal: 0 })).toMatch(/greater than zero/);
  });
  it("split payments must equal the grand total", () => {
    expect(validateServiceInvoiceForm({ ...ok, payments: [{ amount: 60 }, { amount: 30 }] })).toMatch(/must equal/);
    expect(validateServiceInvoiceForm({ ...ok, payments: [{ amount: 60 }, { amount: 40 }] })).toBeNull();
  });
});

describe("idempotency: one key per logical save attempt", () => {
  const { idempotency_key: _k, ...draft } = build();
  let n = 0;
  const newKey = () => `key-${++n}`;

  it("a retry of the same payload reuses the key", () => {
    const first = attemptFor(null, draft, newKey);
    expect(attemptFor(first, { ...draft }, newKey)).toBe(first);
  });
  it("object key order does not matter", () => {
    const reordered = Object.fromEntries(Object.entries(draft).reverse()) as typeof draft;
    expect(payloadFingerprint(reordered)).toBe(payloadFingerprint(draft));
  });
  it("a changed payload is a different invoice and gets a new key", () => {
    const first = attemptFor(null, draft, newKey);
    const second = attemptFor(first, { ...draft, discount_amount: 26 }, newKey);
    expect(second.key).not.toBe(first.key);
  });
  it("the idempotency key itself is not part of the fingerprint", () => {
    expect(payloadFingerprint({ ...draft, idempotency_key: "a" })).toBe(payloadFingerprint({ ...draft, idempotency_key: "b" }));
  });
});

describe("backend error text", () => {
  it("drops the internal code prefix", () => {
    expect(serviceInvoiceErrorText("SERVICE_INVOICE_ITEM_NOT_SERVICE: line 1 (Part) is a stock-tracked item."))
      .toBe("line 1 (Part) is a stock-tracked item.");
    expect(serviceInvoiceErrorText("Customer inactive")).toBe("Customer inactive");
  });
});

describe("product picker rule matches the backend (service or non-inventory only)", () => {
  it("accepts service / non-inventory and rejects stock items", () => {
    expect(isServiceOrNonInventoryProduct({ item_type: "service" })).toBe(true);
    expect(isServiceOrNonInventoryProduct({ item_type: "Service" })).toBe(true);
    expect(isServiceOrNonInventoryProduct({ item_type: "product", is_non_inventory: true })).toBe(true);
    expect(isServiceOrNonInventoryProduct({ item_type: "product" })).toBe(false);
    expect(isServiceOrNonInventoryProduct({})).toBe(false);
  });
});
