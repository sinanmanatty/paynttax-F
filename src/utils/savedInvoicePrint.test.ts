import { describe, expect, it, vi } from "vitest";

// Party master lookups are covered in partyIdentityPrint.test.ts; keep these
// builder tests offline.
vi.mock("../services/creations/supplierService", () => ({
  getSupplierById: vi.fn(async () => ({ data: { data: {} } })),
}));
vi.mock("../services/creations/customerService", () => ({
  getCustomerById: vi.fn(async () => ({ data: {} })),
}));

const { getEmployees } = vi.hoisted(() => ({
  getEmployees: vi.fn(async () => ({ data: { data: [{ id: 6, name: "Anu" }] } })),
}));
vi.mock("../services/creations/employeeService", () => ({ getEmployees }));

vi.mock("./printCompanyProfile", () => ({
  createBasePrintSnapshot: async (b: Record<string, unknown>) => ({
    ...b,
    companyName: "Acme",
    country: "India",
    currencySymbol: "INR",
  }),
}));

import { buildSavedInvoicePrintSnapshot, printableDate } from "./savedInvoicePrint";

describe("printableDate", () => {
  it("never leaks the raw ISO/UTC timestamp", () => {
    // midday UTC keeps the local calendar day stable across time zones
    expect(printableDate("2026-09-30T12:00:00.958191Z")).toBe("2026-09-30");
    // Evening bill in India: the stored company day, not the browser's next day.
    expect(printableDate("2026-09-30T18:31:00Z")).toBe("2026-09-30");
    expect(printableDate(undefined)).toBe("");
    expect(printableDate("not-a-date")).toBe("not-a-date");
  });
});

describe("buildSavedInvoicePrintSnapshot", () => {
  const full: any = {
    id: 7,
    invoice_no: "INV-0064",
    invoice_date: "2026-09-29T12:00:00Z",
    customer_name: "",
    phone: "",
    payment_method: "MULTIPLE",
    payments: [
      { mode: "CASH", amount: 154 },
      { mode: "CARD", amount: 200 },
    ],
    currency: "AED",
    status: "posted",
    narration: "Test POS Sale",
    sub_total: 300,
    tax_amount: 54,
    discount_amount: 0,
    grand_total: 354,
    tax_profile_key: "",
    tax_country: "",
    items: [
      {
        product_name: "Pen",
        qty: 2,
        rate: 150,
        tax_pct: 18,
        amount: 300,
        discount_amt: 30,
        discount_pct: 10,
        total: 354,
        tax_amt: 54,
        taxable_base: 270,
      },
    ],
  };

  it("builds the saved invoice snapshot with the saved totals and a clean date", async () => {
    const snap: any = await buildSavedInvoicePrintSnapshot(full, [] as any);
    expect(snap.invoiceNo).toBe("INV-0064");
    expect(snap.invoiceDate).toBe("2026-09-29");
    expect(snap.customerName).toBe("Cash Sale");
    expect(snap.subtotal).toBe(300);
    expect(snap.taxAmount).toBe(54);
    expect(snap.total).toBe(354);
    expect(snap.items[0]).toMatchObject({
      name: "Pen",
      qty: 2,
      price: 150,
      taxableAmount: 270,
      taxAmount: 54,
      discountAmount: 30,
      discountPercent: 10,
    });
    expect(snap.country).toBe("India"); // falls back to company profile country
    expect(snap.currencySymbol).toBe("AED"); // preserves saved invoice currency
    expect(snap.paymentMode).toBe("MULTIPLE");
    expect(snap.payments).toHaveLength(2);
    expect(snap.documentStatus).toBe("posted");
    expect(snap.narration).toBe("Test POS Sale");
  });

  it("preserves both line discounts and invoice discount without cross-contamination", async () => {
    const withHeaderDiscount = {
      ...full,
      discount_amount: 50,
      grand_total: 304,
      items: [
        {
          product_name: "Pen",
          qty: 2,
          rate: 150,
          amount: 300,
          discount_amt: 20,
          discount_pct: 6.67,
          taxable_base: 280,
          tax_amt: 24,
          total: 304,
        },
      ],
    };
    const snap: any = await buildSavedInvoicePrintSnapshot(withHeaderDiscount, [] as any);
    expect(snap.discount).toBe(50);
    expect(snap.items[0].discountAmount).toBe(20);
    expect(snap.items[0].discountPercent).toBe(6.67);
  });

  it("forwards the saved header adjustment so printed totals reconcile", async () => {
    const adjusted = { ...full, sub_total: 300, tax_amount: 54, discount_amount: 0, adjustment_amount: -0.4, grand_total: 353.6 };
    const snap: any = await buildSavedInvoicePrintSnapshot(adjusted, [] as any);
    expect(snap.adjustment).toBe(-0.4);
    expect(snap.subtotal + snap.taxAmount - snap.discount + snap.adjustment).toBeCloseTo(snap.total, 2);
    // historical rows without an adjustment keep printing exactly as before
    const legacy: any = await buildSavedInvoicePrintSnapshot({ ...full, adjustment_amount: undefined }, [] as any);
    expect(Number(legacy.adjustment ?? 0)).toBe(0);
  });

  it("forwards the saved tax components so a reprint keeps the CGST/SGST split", async () => {
    const components = [
      { component_name: "CGST", component_rate: 9, component_amount: 27 },
      { component_name: "SGST", component_rate: 9, component_amount: 27 },
    ];
    const snap = await buildSavedInvoicePrintSnapshot(
      { ...full, items: [{ ...full.items[0], components }] }, []);
    expect(snap.items[0].components).toEqual(components);
    const legacy = await buildSavedInvoicePrintSnapshot(full, []);
    expect(legacy.items[0].components).toEqual([]);
  });

  it("prints the saved employee as salesman", async () => {
    const snap = await buildSavedInvoicePrintSnapshot({ ...full, employee_id: 6 }, []);
    expect(snap.salesman).toBe("Anu");
  });

  it("leaves salesman blank for no, unknown or unreadable employee", async () => {
    getEmployees.mockClear();
    expect((await buildSavedInvoicePrintSnapshot(full, [])).salesman).toBe("");
    expect(getEmployees).not.toHaveBeenCalled();
    expect((await buildSavedInvoicePrintSnapshot({ ...full, employee_id: 99 }, [])).salesman).toBe("");
    getEmployees.mockRejectedValueOnce(new Error("offline"));
    expect((await buildSavedInvoicePrintSnapshot({ ...full, employee_id: 6 }, [])).salesman).toBe("");
  });
});
