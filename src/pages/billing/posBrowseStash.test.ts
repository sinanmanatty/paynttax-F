import { describe, expect, it, vi } from "vitest";
import {
  blockEditWhileBrowsing,
  BROWSE_READ_ONLY_MESSAGE,
  browsedInvoiceTotal,
  createBrowseStash,
  type ActiveSaleSnapshot,
} from "./posBrowseStash";

const activeSale = (): ActiveSaleSnapshot => ({
  cart: [{ line_key: "7::none", id: 7, name: "Cable", qty: 2, price: 50 }],
  customer: { id: 3, name: "Ameen" },
  employee: { id: 9, name: "Riya" },
  salesInfo: { date: "2026-10-26", employee: "Riya" },
  declinedOfferCampaignIds: [4],
  selectedBundleIds: [2],
});

const savedInvoiceMirror = (no: string): ActiveSaleSnapshot => ({
  cart: [{ line_key: `${no}-0`, id: 1, name: `line of ${no}`, qty: 1, price: 10 }],
  customer: { id: 1, name: "Other" },
  employee: null,
  salesInfo: { date: "2026-09-18", employee: "Default" },
  declinedOfferCampaignIds: [],
  selectedBundleIds: [],
});

describe("POS saved-invoice browse stash", () => {
  it("keeps the unfinished sale while browsing and returns it on exit", () => {
    const stash = createBrowseStash();
    expect(stash.enter(activeSale())).toBe(true);
    expect(stash.isActive()).toBe(true);
    const restored = stash.exit();
    expect(restored).toEqual(activeSale());
    expect(stash.isActive()).toBe(false);
  });

  it("Previous/Next between saved invoices never replaces the stashed sale", () => {
    const stash = createBrowseStash();
    stash.enter(activeSale());
    // Each further saved-invoice load offers that invoice's mirrored cart.
    expect(stash.enter(savedInvoiceMirror("INV-0040"))).toBe(false);
    expect(stash.enter(savedInvoiceMirror("INV-0041"))).toBe(false);
    expect(stash.exit()).toEqual(activeSale());
  });

  it("is a snapshot: later edits to the browsed cart do not leak into it", () => {
    const stash = createBrowseStash();
    const sale = activeSale();
    stash.enter(sale);
    sale.cart.push({ line_key: "x", id: 99, name: "added while browsing", qty: 1, price: 1 });
    sale.declinedOfferCampaignIds.push(77);
    (sale.salesInfo as any).employee = "Changed";
    const restored = stash.exit()!;
    expect(restored.cart).toHaveLength(1);
    expect(restored.declinedOfferCampaignIds).toEqual([4]);
    expect(restored.salesInfo.employee).toBe("Riya");
  });

  it("an empty draft round-trips as empty; exit without a session returns null", () => {
    const stash = createBrowseStash();
    expect(stash.exit()).toBeNull();
    stash.enter({ ...activeSale(), cart: [], customer: null, employee: null });
    expect(stash.exit()?.cart).toEqual([]);
  });

  it("a new browse session captures the sale current at that time", () => {
    const stash = createBrowseStash();
    stash.enter(activeSale());
    stash.exit();
    const second = { ...activeSale(), cart: [{ line_key: "8::none", id: 8, qty: 1 }] };
    expect(stash.enter(second)).toBe(true);
    expect(stash.exit()?.cart).toEqual(second.cart);
  });
});

describe("saved-invoice browse is read-only", () => {
  it("allows cart edits on an active sale", () => {
    const stash = createBrowseStash();
    const notify = vi.fn();
    expect(blockEditWhileBrowsing(stash, notify)).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });

  it("refuses every edit while a saved invoice is viewed and explains why", () => {
    const stash = createBrowseStash();
    const notify = vi.fn();
    stash.enter(activeSale());
    expect(blockEditWhileBrowsing(stash, notify)).toBe(true);
    expect(notify).toHaveBeenCalledWith(BROWSE_READ_ONLY_MESSAGE);
    // Moving to another saved invoice keeps it read-only.
    stash.enter(savedInvoiceMirror("INV-0040"));
    expect(blockEditWhileBrowsing(stash, notify)).toBe(true);
  });

  it("edits work again after New Sale restores the unfinished cart", () => {
    const stash = createBrowseStash();
    stash.enter(activeSale());
    const restored = stash.exit();
    expect(restored?.cart).toEqual(activeSale().cart);
    expect(restored?.customer).toEqual(activeSale().customer);
    expect(restored?.employee).toEqual(activeSale().employee);
    expect(restored?.declinedOfferCampaignIds).toEqual([4]);
    expect(restored?.selectedBundleIds).toEqual([2]);
    expect(blockEditWhileBrowsing(stash, vi.fn())).toBe(false);
  });
});

describe("browsedInvoiceTotal", () => {
  it("shows the saved grand total (signed adjustment, header discount) while browsing", () => {
    // lines recompute to 354, saved invoice carries -0.40 adjustment
    expect(browsedInvoiceTotal({ grand_total: 353.6 }, 354)).toBe(353.6);
    expect(browsedInvoiceTotal({ grand_total: "353.60" }, 354)).toBe(353.6);
  });
  it("returns the live cart total when not browsing or the saved total is unusable", () => {
    expect(browsedInvoiceTotal(null, 354)).toBe(354);
    expect(browsedInvoiceTotal({ grand_total: null }, 354)).toBe(354);
    expect(browsedInvoiceTotal({}, 354)).toBe(354);
  });
});
