// The offline offer previews follow offerResolutionService (resolve_offer, _apply_product_discounts,
// resolve_cart_offer_previews). Expected numbers below are the server's for the same inputs.
import { describe, expect, it } from "vitest";
import {
  CUSTOMER_REQUIRED_MESSAGE, LIMIT_EXHAUSTED_MESSAGE, localOfferPreviews, matchingCampaigns, round4,
  type LocalOfferInput, type RequestLine,
} from "./localOffers";
import type { PackCampaign, PosPack } from "./posPack";

const campaign = (over: Partial<PackCampaign> = {}): PackCampaign => ({
  id: 5, name: "TEST Xmas 20", promotion_type: "PRICE_DISCOUNT", scope: "SELECTED_PRODUCTS",
  start_at: "2026-12-20 00:00:00", end_at: "2026-12-31 23:59:59",
  default_discount_type: null, default_discount_value: null, default_max_qty_per_customer: null,
  return_note_available: false, discount_ledger_id: 7,
  items: [{ id: 51, product_id: 1, discount_type: "PERCENTAGE", discount_value: 20, max_qty_per_customer: null }],
  ...over,
});

const pack = (campaigns: PackCampaign[], usage: PosPack["offers"]["usage"] = []): PosPack => ({
  generated_at: "2026-12-25T04:30:00", company_now: "2026-12-25T10:00:00", timezone: "Asia/Kolkata",
  product_prices: { 1: "10", 2: "40" },
  list_prices: { enabled: false, groups: {}, customers: {}, walk_in: "walk_in" },
  offers: { campaigns, usage },
});

const line = (product_id: number, qty: number, over: Partial<RequestLine> = {}): RequestLine =>
  ({ product_id, qty, preview_key: `${product_id}:${over.bundle_id ?? ""}`, ...over });

const preview = (p: PosPack, lines: RequestLine[], over: Partial<LocalOfferInput> = {}) => localOfferPreviews({
  pack: p, lines, now: "2026-12-25T10:00:00", customerId: null, declined: [],
  cartRate: () => 10, base: (pid) => Number(p.product_prices[String(pid)]), ...over,
});

describe("localOfferPreviews", () => {
  it("prices a percentage offer on the whole row, with its terms on the part", () => {
    const [row] = preview(pack([campaign()]), [line(1, 3)]);
    expect(row).toMatchObject({ applies: true, campaign_id: 5, campaign_name: "TEST Xmas 20", normal_rate: 10,
      offer_rate: 8, offer_percent: 20, price_fixed: true, eligible_qty: 3, normal_qty: 0, reason: "ok" });
    expect(row.segments).toHaveLength(1);
    expect(row.segments[0]).toMatchObject({ qty: 3, rate: 10, discount_pct: 20, offer_priced: true });
    expect(row.segments[0].campaigns[0]).toMatchObject({ campaign_id: 5, campaign_item_id: 51,
      promotion_type: "PRICE_DISCOUNT", discount_ledger_id: 7, return_note_available: false,
      discount_type: "PERCENTAGE", discount_value: 20, normal_rate: 10, gross_value: 30, discount_amount: 6,
      applied_rate: 8, net_value: 24 });
  });

  it("gives nothing outside the offer's dates", () => {
    const [row] = preview(pack([campaign()]), [line(1, 1)], { now: "2027-01-01T00:00:00" });
    expect(row).toMatchObject({ applies: false, price_fixed: false, normal_rate: 10, segments: [] });
    expect(matchingCampaigns(pack([campaign()]), 1, "2026-12-19T23:59:59")).toEqual([]);
  });

  it("asks for a customer for an offer limited per customer", () => {
    const capped = campaign({ items: [{ ...campaign().items[0], max_qty_per_customer: 2 }] });
    const [row] = preview(pack([capped]), [line(1, 1)]);
    expect(row).toMatchObject({ applies: false, price_fixed: true, reason: "customer_required",
      message: CUSTOMER_REQUIRED_MESSAGE, normal_rate: 10 });
  });

  it("splits a row at the customer's allowance", () => {
    const capped = campaign({ items: [{ ...campaign().items[0], max_qty_per_customer: 2 }] });
    const [row] = preview(pack([capped]), [line(1, 5)], { customerId: 9 });
    expect(row.segments.map((s) => [s.qty, s.discount_pct, s.campaigns?.length])).toEqual([[2, 20, 1], [3, 0, 0]]);
    expect(row).toMatchObject({ applies: true, reason: "partial_limit", offer_rate: 9.2, eligible_qty: 5 });
    expect(row.message).toBe("Offer limit: 2 unit(s) at offer price, 3 unit(s) at normal price "
      + "(offer allowance for this customer is now used up).");
  });

  it("counts what the customer used, and what bills saved offline took", () => {
    const capped = campaign({ items: [{ ...campaign().items[0], max_qty_per_customer: 2 }] });
    const p = pack([capped], [{ campaign_id: 5, product_id: 1, customer_id: 9, qty: 1 }]);
    const [one] = preview(p, [line(1, 3)], { customerId: 9 });
    expect(one.segments.map((s) => [s.qty, s.discount_pct])).toEqual([[1, 20], [2, 0]]);
    const [none] = preview(p, [line(1, 1)], { customerId: 9, pendingUsage: new Map([["5:1:9", 1]]) });
    expect(none).toMatchObject({ applies: false, price_fixed: true, reason: "limit_exhausted",
      message: LIMIT_EXHAUSTED_MESSAGE, remaining_allowance: 0 });
  });

  it("shares one customer's allowance between two rows of the product", () => {
    const capped = campaign({ items: [{ ...campaign().items[0], max_qty_per_customer: 3 }] });
    const rows = preview(pack([capped]), [line(1, 2), line(1, 2, { bundle_id: 4, preview_key: "1:4" })],
      { customerId: 9, declined: [-4] });
    expect(rows[0].segments.map((s) => [s.qty, s.discount_pct])).toEqual([[2, 20]]);
    expect(rows[1].segments.map((s) => [s.qty, s.discount_pct])).toEqual([[1, 20], [1, 0]]);
  });

  it("adds offers together, never past the line's value", () => {
    const rate = campaign({ id: 6, name: "Rate 9", items: [{ id: 61, product_id: 1, discount_type: "RATE",
      discount_value: 9, max_qty_per_customer: null }] });
    const [both] = preview(pack([campaign(), rate]), [line(1, 1)]);
    expect(both.segments[0].discount_pct).toBeCloseTo(30, 10);
    expect(both.campaign_id).toBeNull();
    expect(both.campaign_name).toBe("TEST Xmas 20, Rate 9");

    const big = campaign({ items: [{ ...campaign().items[0], discount_value: 80 }] });
    const half = campaign({ id: 6, name: "Half", items: [{ id: 61, product_id: 1, discount_type: "PERCENTAGE",
      discount_value: 50, max_qty_per_customer: null }] });
    const [capped] = preview(pack([big, half]), [line(1, 1)]);
    expect(capped.segments[0].campaigns.map((c) => c.discount_amount)).toEqual([6.1538, 3.8462]);
    expect(capped.segments[0].discount_pct).toBeCloseTo(100, 10);
  });

  it("drops an offer the cashier removed; the price then is the normal one", () => {
    const [row] = preview(pack([campaign()]), [line(1, 2)], { declined: [5], normal: () => 9.5 });
    expect(row).toMatchObject({ applies: false, price_fixed: false, normal_rate: 9.5, segments: [] });
  });

  it("keeps a combo line at its combo price", () => {
    const [row] = preview(pack([campaign()]), [line(1, 1, { bundle_id: 4, bundle_instance_id: "x", preview_key: "1:4" })],
      { cartRate: () => 9 });
    expect(row).toMatchObject({ applies: true, price_fixed: false, normal_rate: 9, offer_rate: 9 });
    expect(row.segments).toEqual([{ qty: 1, rate: 9, discount_pct: 0, is_free: false, offer_priced: true, campaigns: [] }]);
  });

  it("sells a removed combo's line as an ordinary one, with its own offers", () => {
    const [row] = preview(pack([campaign()]), [line(1, 1, { bundle_id: 4, preview_key: "1:4" })],
      { declined: [-4], cartRate: () => 9, comboRate: () => 9 });
    expect(row).toMatchObject({ applies: true, price_fixed: false, removed_combo_rate: 9, offer_rate: 8 });
    const [plain] = preview(pack([]), [line(1, 1, { bundle_id: 4, preview_key: "1:4" })],
      { declined: [-4], cartRate: () => 11, comboRate: () => 9, normal: () => 10 });
    expect(plain).toMatchObject({ applies: false, removed_combo_rate: 9, normal_rate: 10 });
  });

  it("uses an all-products offer's own terms, and ignores an offer price above the price", () => {
    const all = campaign({ id: 8, scope: "ALL_PRODUCTS", items: [], default_discount_type: "PERCENTAGE",
      default_discount_value: 10 });
    const [row] = preview(pack([all]), [line(2, 1)], { base: () => 40 });
    expect(row).toMatchObject({ applies: true, offer_rate: 36, offer_percent: 10 });
    const above = campaign({ items: [{ id: 51, product_id: 1, discount_type: "RATE", discount_value: 12,
      max_qty_per_customer: null }] });
    expect(preview(pack([above]), [line(1, 1)])[0]).toMatchObject({ applies: false, price_fixed: true });
  });

  it("rounds amounts as the server does (half up, 4 places)", () => {
    expect(round4(1.00005)).toBe(1.0001);
    expect(round4(2.675)).toBe(2.675);
    expect(round4(0.33333)).toBe(0.3333);
  });
});
