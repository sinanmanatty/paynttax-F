// The Employee saved from More Info prints as the salesman (name looked up
// from the tenant's employee list); no employee / unknown employee prints "".
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getEmployees } = vi.hoisted(() => ({ getEmployees: vi.fn() }));
vi.mock("../services/creations/employeeService", () => ({ getEmployees }));
const { createBasePrintSnapshot } = vi.hoisted(() => ({
  createBasePrintSnapshot: vi.fn(async () => ({ country: "India", currencySymbol: "INR" })),
}));
vi.mock("./printCompanyProfile", () => ({ createBasePrintSnapshot }));
vi.mock("./printBankDetails", () => ({
  getPrintablePaymentMode: () => "CREDIT",
  resolvePrintBankDetails: () => undefined,
}));

import { buildSavedServiceInvoicePrintSnapshotWithoutParty, serviceTaxBreakdown, withServiceThermalDetails } from "./savedServiceInvoicePrint";

const saved = (extra: Record<string, unknown> = {}) => ({
  id: 1, invoice_no: "SRV-0001", invoice_date: "2026-10-28", status: "posted", document_kind: "service",
  customer_name: "Acme", sub_total: 100, tax_amount: 18, discount_amount: 0, grand_total: 118, items: [], ...extra,
}) as never;

beforeEach(() => {
  getEmployees.mockReset();
  getEmployees.mockResolvedValue({ data: { data: [{ id: 3, name: "Asha" }] } });
});

describe("saved Service Invoice print: salesman", () => {
  it("prints the saved employee's name", async () => {
    const snap = await buildSavedServiceInvoicePrintSnapshotWithoutParty(saved({ employee_id: 3 }), []);
    expect(snap.salesman).toBe("Asha");
  });

  it("no employee: blank and no lookup", async () => {
    const snap = await buildSavedServiceInvoicePrintSnapshotWithoutParty(saved({ employee_id: null }), []);
    expect(snap.salesman).toBe("");
    expect(getEmployees).not.toHaveBeenCalled();
  });

  it("unknown employee or a failed lookup: blank, printing is not blocked", async () => {
    expect((await buildSavedServiceInvoicePrintSnapshotWithoutParty(saved({ employee_id: 99 }), [])).salesman).toBe("");
    getEmployees.mockRejectedValueOnce(new Error("offline"));
    expect((await buildSavedServiceInvoicePrintSnapshotWithoutParty(saved({ employee_id: 3 }), [])).salesman).toBe("");
  });
});

describe("saved Service Invoice print: due date", () => {
  const dueDate = async (extra: Record<string, unknown>) => {
    createBasePrintSnapshot.mockClear();
    await buildSavedServiceInvoicePrintSnapshotWithoutParty(saved(extra), []);
    return ((createBasePrintSnapshot.mock.calls[0] as unknown[])[0] as { dueDate: string }).dueDate;
  };
  it("is the invoice date plus the saved Credit Period", async () => {
    expect(await dueDate({ credit_period: 30 })).toBe("2026-11-27");
  });
  it("is the invoice date when no Credit Period was saved", async () => {
    expect(await dueDate({ credit_period: null })).toBe("2026-10-28");
    expect(await dueDate({ credit_period: 0 })).toBe("2026-10-28");
  });
});

describe("saved Service Invoice thermal extras", () => {
  const comp = (name: string, rate: number, amount: number) => ({ component_name: name, component_rate: rate, component_amount: amount });
  const taxed = (extra: Record<string, unknown> = {}) => saved({
    tax_amount: 621,
    items: [
      { product_name: "S", qty: 2, rate: 1500, components: [comp("CGST", 9, 239.5285), comp("SGST", 9, 239.5286)] },
      { product_name: "S", qty: 1, rate: 800, components: [comp("CGST", 9, 70.9715), comp("SGST", 9, 70.9714)] },
    ],
    ...extra,
  });

  it("sums the persisted CGST/SGST components to the stored tax total", () => {
    expect(serviceTaxBreakdown(taxed())).toEqual([{ label: "CGST 9%", amount: 310.5 }, { label: "SGST 9%", amount: 310.5 }]);
  });

  it("gives no split when the components do not add up to the stored tax", () => {
    expect(serviceTaxBreakdown(taxed({ tax_amount: 700 }))).toEqual([]);
    expect(serviceTaxBreakdown(saved({ tax_amount: 0 }))).toEqual([]);
  });

  it("adds the thermal rows: customer tax number, salesman, credit period and due date", () => {
    const out = withServiceThermalDetails(
      { customerTaxId: "32ABCDE1234F2Z4", salesman: "Arjun Nair", dueDate: "2026-11-27", country: "India" },
      taxed({ credit_period: 30 }),
    );
    expect(out.thermalShowAll).toBe(true);
    expect(out.extraDetailRows).toEqual([
      { label: "GSTIN", value: "32ABCDE1234F2Z4" }, { label: "Salesman", value: "Arjun Nair" },
      { label: "Credit Period", value: "30 days" }, { label: "Due Date", value: "2026-11-27" },
    ]);
  });

  it("no credit period: credit period and due date rows are blank (not printed)", () => {
    const out = withServiceThermalDetails({ dueDate: "2026-10-28", country: "India" }, taxed({ credit_period: null }));
    expect(out.extraDetailRows.filter((r) => r.value)).toEqual([]);
  });
});
