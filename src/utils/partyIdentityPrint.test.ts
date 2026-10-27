// Party identity on saved-document snapshots: immediate print (Save & Print)
// and history reprint share the same builders, so the same saved document
// always carries the same party identity.
import { beforeEach, describe, expect, it, vi } from "vitest";

const svc = vi.hoisted(() => ({
  supplier: vi.fn(),
  customer: vi.fn(),
}));

vi.mock("../services/creations/supplierService", () => ({ getSupplierById: svc.supplier }));
vi.mock("../services/creations/customerService", () => ({ getCustomerById: svc.customer }));
vi.mock("./printCompanyProfile", () => ({
  createBasePrintSnapshot: async (over: Record<string, unknown>) => ({
    companyName: "Acme",
    companyAddress: "1 St",
    companyPhone: "9",
    trn: "COMPANYGST",
    currencySymbol: "INR",
    country: "India",
    ...over,
  }),
}));

import { buildSavedPurchasePrintSnapshot } from "./purchasePrint";
import {
  buildSavedInvoicePrintSnapshot,
  buildSavedInvoicePrintSnapshotWithoutParty,
} from "./savedInvoicePrint";
import { buildSavedDocumentPrintSnapshotWithParty } from "./savedDocumentPrint";
import { buildSavedReturnPrintSnapshotWithParty } from "./savedReturnPrint";

const supplierMaster = {
  address: "9 Dock Rd",
  state: "Tamil Nadu",
  phone: "0422 5",
  trn: "33SUPPL1234F1Z9",
};
const customerMaster = {
  address: "5 Lake View",
  state: "Kerala",
  phone: "0484 7",
  trn: "32MASTER1234F1Z1",
};

const base: any = {
  companyName: "Acme",
  companyAddress: "1 St",
  companyPhone: "9",
  trn: "COMPANYGST",
  currencySymbol: "INR",
  country: "India",
};

beforeEach(() => {
  svc.supplier.mockReset();
  svc.customer.mockReset();
  svc.supplier.mockResolvedValue({ data: { data: supplierMaster } });
  svc.customer.mockResolvedValue({ data: customerMaster });
});

const purchase: any = {
  purchase_no: "PINV-0090",
  purchase_date: "2026-10-01T12:00:00",
  supplier_id: 5,
  supplier_name: "Supplier Co",
  phone: "",
  payment_method: "CREDIT",
  sub_total: 3000,
  tax_amount: 0,
  discount_amount: 0,
  adjustment_amount: 0,
  grand_total: 3000,
  narration: "",
  items: [{ product_name: "W", qty: 10, rate: 300, tax_pct: 0, total: 3000 }],
};

describe("purchase: supplier identity", () => {
  it("complete supplier: name, address, phone and the SUPPLIER's tax id (company trn untouched)", async () => {
    const s = await buildSavedPurchasePrintSnapshot(purchase);
    expect(s.customerName).toBe("Supplier Co");
    expect(s.customerAddress).toBe("9 Dock Rd, Tamil Nadu");
    expect(s.customerPhone).toBe("0422 5");
    expect(s.customerTaxId).toBe("33SUPPL1234F1Z9");
    expect(s.trn).toBe("COMPANYGST");
    expect(s.partyLabel).toBe("Supplier");
    expect(svc.supplier).toHaveBeenCalledWith(5);
    expect(svc.customer).not.toHaveBeenCalled();
  });

  it("supplier without address or tax id prints no invented values", async () => {
    svc.supplier.mockResolvedValue({ data: { data: { phone: "" } } });
    const s = await buildSavedPurchasePrintSnapshot(purchase);
    expect(s.customerAddress).toBe("");
    expect(s.customerTaxId).toBe("");
  });

  it("persisted phone on the purchase wins over the master phone", async () => {
    const s = await buildSavedPurchasePrintSnapshot({ ...purchase, phone: "PERSISTED" });
    expect(s.customerPhone).toBe("PERSISTED");
  });

  it("unresolvable supplier (other tenant / deleted) still prints the saved document", async () => {
    svc.supplier.mockRejectedValue(new Error("404"));
    const s = await buildSavedPurchasePrintSnapshot({ ...purchase, phone: "123" });
    expect(s.customerName).toBe("Supplier Co");
    expect(s.customerPhone).toBe("123");
    expect(s.customerAddress).toBe("");
    expect(s.customerTaxId).toBe("");
    expect(s.total).toBe(3000);
  });

  it("Save & Print and history reprint of the same purchase are identical", async () => {
    const immediate = await buildSavedPurchasePrintSnapshot(purchase);
    const reprint = await buildSavedPurchasePrintSnapshot({ ...purchase });
    expect(reprint).toEqual(immediate);
  });
});

const invoice: any = {
  invoice_no: "INV-1",
  invoice_date: "2026-10-01T12:00:00Z",
  customer_id: 4,
  customer_name: "Buyer Ltd",
  phone: "",
  trn_no: "",
  payment_method: "CASH",
  status: "posted",
  sub_total: 100,
  tax_amount: 18,
  discount_amount: 0,
  grand_total: 118,
  items: [],
};

describe("sales invoice: customer identity", () => {
  it("complete customer: address from master, tax id from the invoice else master", async () => {
    const s = await buildSavedInvoicePrintSnapshot(invoice, []);
    expect(s.customerAddress).toBe("5 Lake View, Kerala");
    expect(s.customerTaxId).toBe("32MASTER1234F1Z1");
    expect(s.customerPhone).toBe("0484 7");
    expect(s.trn).toBe("COMPANYGST");
    expect(svc.customer).toHaveBeenCalledWith(4);
  });

  it("the tax id persisted on the invoice is never replaced by the master's", async () => {
    const s = await buildSavedInvoicePrintSnapshot({ ...invoice, trn_no: "SAVED-AT-POSTING", phone: "7" }, []);
    expect(s.customerTaxId).toBe("SAVED-AT-POSTING");
    expect(s.customerPhone).toBe("7");
  });

  it("customer without address or GSTIN stays blank", async () => {
    svc.customer.mockResolvedValue({ data: {} });
    const s = await buildSavedInvoicePrintSnapshot(invoice, []);
    expect(s.customerAddress).toBe("");
    expect(s.customerTaxId).toBe("");
  });

  it("cash sale (no customer) does no lookup and keeps the Cash Sale name", async () => {
    const s = await buildSavedInvoicePrintSnapshot({ ...invoice, customer_id: null, customer_name: "" }, []);
    expect(s.customerName).toBe("Cash Sale");
    expect(svc.customer).not.toHaveBeenCalled();
  });

  it("restaurant bills use the no-lookup form", async () => {
    const s = await buildSavedInvoicePrintSnapshotWithoutParty(invoice, []);
    expect(svc.customer).not.toHaveBeenCalled();
    expect(s.customerAddress).toBe("");
  });

  it("amounts are the saved values", async () => {
    const s = await buildSavedInvoicePrintSnapshot(invoice, []);
    expect([s.subtotal, s.taxAmount, s.total]).toEqual([100, 18, 118]);
  });
});

describe("saved documents and returns", () => {
  it("quotation: customer tax id from the document, address from master", async () => {
    const s = await buildSavedDocumentPrintSnapshotWithParty(
      "quotation",
      { id: 1, quotation_no: "Q-1", customer_id: 4, customer_name: "Buyer", trn_no: "DOCGST", items: [] },
      base,
    );
    expect(s.customerTaxId).toBe("DOCGST");
    expect(s.customerAddress).toBe("5 Lake View, Kerala");
    expect(svc.customer).toHaveBeenCalledWith(4);
  });

  it("purchase order: supplier master, never the document's customer-side trn_no", async () => {
    const s = await buildSavedDocumentPrintSnapshotWithParty(
      "purchase_order",
      { id: 2, order_no: "PO-1", supplier_id: 5, supplier_name: "Supplier Co", trn_no: "IGNORED", items: [] },
      base,
    );
    expect(s.customerTaxId).toBe("33SUPPL1234F1Z9");
    expect(s.partyLabel).toBe("Supplier");
    expect(svc.supplier).toHaveBeenCalledWith(5);
    expect(svc.customer).not.toHaveBeenCalled();
  });

  it("sales return uses the customer; purchase return uses the supplier", async () => {
    const sr = await buildSavedReturnPrintSnapshotWithParty(
      "sales",
      { id: 1, return_no: "SR-1", customer_id: 4, customer_name: "Buyer", trn_no: "RETGST" },
      base,
    );
    expect(sr.customerTaxId).toBe("RETGST");
    expect(sr.customerAddress).toBe("5 Lake View, Kerala");
    const pr = await buildSavedReturnPrintSnapshotWithParty(
      "purchase",
      { id: 2, return_no: "PR-1", supplier_id: 5, supplier_name: "Supplier Co" },
      base,
    );
    expect(pr.customerTaxId).toBe("33SUPPL1234F1Z9");
    expect(pr.partyLabel).toBe("Supplier");
  });

  it("a failed lookup does not alter a previously saved document", async () => {
    svc.customer.mockRejectedValue(new Error("down"));
    const s = await buildSavedDocumentPrintSnapshotWithParty(
      "sales_order",
      { id: 3, order_no: "SO-1", customer_id: 4, customer_name: "Buyer", phone: "1", trn_no: "G", grand_total: 50, items: [] },
      base,
    );
    expect(s.customerName).toBe("Buyer");
    expect(s.customerPhone).toBe("1");
    expect(s.customerTaxId).toBe("G");
    expect(s.customerAddress).toBe("");
    expect(s.total).toBe(50);
  });
});
