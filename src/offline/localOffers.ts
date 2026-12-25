// The product offers (PRICE_DISCOUNT) of a POS sale when the server cannot be reached (2026-12-25): the answer
// POST /offers/resolve/batch gives, worked out from the POS pack by the server's own rules
// (offerResolutionService.resolve_offer, _apply_product_discounts and resolve_cart_offer_previews):
//   * every running offer on the product counts, and together they take at most the line's value;
//   * an offer limited per customer needs a customer and gives only what the customer has left, less what bills
//     saved offline and not yet sent already took;
//   * an offer the cashier removed does not count; a combo line keeps its combo price.
// Free item offers (Buy X Get Y), bill offers and combos made in the Offers menu need the server: offline the
// sale has none of them. The server keeps the prices of an offline bill as printed (offlineSyncService).
import type { OfferPreview } from "../services/billing/offerResolutionService";
import { wallClock, type PackCampaign, type PackCampaignItem, type PosPack } from "./posPack";

export const LIMIT_EXHAUSTED_MESSAGE =
  "Offer limit reached. You have already purchased the maximum quantity available under this offer.";
export const CUSTOMER_REQUIRED_MESSAGE = "Select a customer to use this offer (limit applies per customer).";

export type OfferEntry = {
  campaign_id: number;
  campaign_name: string;
  campaign_item_id: number | null;
  promotion_type: "PRICE_DISCOUNT";
  discount_ledger_id: number | null;
  return_note_available: boolean;
  discount_type: string;
  discount_value: number;
  rate_scale: number;
  normal_rate: number;
  gross_value: number;
  discount_amount: number;
  applied_rate: number;
  net_value: number;
  is_reward: false;
  is_free: false;
};

export type LocalSegment = { qty: number; rate: number; discount_pct: number; is_free: boolean; offer_priced: boolean;
  campaigns: OfferEntry[] };
export type LocalPreview = OfferPreview & { segments: LocalSegment[]; campaigns: OfferEntry[] };

export type RequestLine = { product_id: number; qty: number; bundle_id?: number; bundle_instance_id?: string;
  sales_unit_id?: number; preview_key: string };

export type LocalOfferInput = {
  pack: PosPack | null;
  lines: RequestLine[];
  customerId?: number | null;
  declined?: number[];
  /** Company-local wall clock now (posPack.companyNow). */
  now: string;
  /** The price a line is sold at now, per preview key: a combo line keeps it. */
  cartRate: (line: RequestLine) => number;
  /** Base price an offer starts from (posPack.packOfferBase). */
  base: (productId: number) => number | null;
  /** The price without offers, as the POS shows it (posPack.packNormalPrice); the base price when not given. */
  normal?: (productId: number) => number | null;
  /** The combo's price of a line whose combo the cashier removed (posPack.removedComboRate); its rate when not given. */
  comboRate?: (line: RequestLine) => number | null;
  /** Quantity of a capped offer bills saved offline already took, by `${campaign}:${product}:${customer}`. */
  pendingUsage?: Map<string, number>;
};

/** Decimal.quantize(0.0001, ROUND_HALF_UP) for the amounts here (never negative). */
export const round4 = (value: number) => Math.round(Number((value * 10_000).toPrecision(15))) / 10_000;
const g = (value: number) => String(Number(value.toPrecision(6)));
const usageKey = (campaignId: number, productId: number, customerId: number) => `${campaignId}:${productId}:${customerId}`;

type Resolution = {
  campaign: PackCampaign;
  itemId: number | null;
  discountType: string;
  discountValue: number;
  offerRate: number;
  applies: boolean;
  eligible: number;
  reason: string;
  message: string;
  remaining: number | null;
};

/** _matching_price_campaigns: running offers on this product, oldest first, each with its item for it (if any). */
export function matchingCampaigns(pack: PosPack | null, productId: number, now: string) {
  const out: { campaign: PackCampaign; item: PackCampaignItem | null }[] = [];
  for (const campaign of [...(pack?.offers?.campaigns ?? [])].sort((a, b) => a.id - b.id)) {
    if (campaign.promotion_type !== "PRICE_DISCOUNT") continue;
    if (now < wallClock(campaign.start_at) || now > wallClock(campaign.end_at)) continue;
    const item = (campaign.items || []).find((row) => Number(row.product_id) === Number(productId)) ?? null;
    if (campaign.scope === "ALL_PRODUCTS" || item) out.push({ campaign, item });
  }
  return out;
}

/** resolve_offer for one campaign. */
function resolve(
  pack: PosPack | null, campaign: PackCampaign, item: PackCampaignItem | null, productId: number, base: number,
  qty: number, customerId: number | null | undefined, declined: Set<number>, reserved: number,
  pendingUsage?: Map<string, number>,
): Resolution {
  const discountType = String(item ? item.discount_type : campaign.default_discount_type ?? "PERCENTAGE");
  const discountValue = Number((item ? item.discount_value : campaign.default_discount_value) ?? 0);
  const maxQty = item ? item.max_qty_per_customer : campaign.default_max_qty_per_customer;
  const offerRate = discountType === "PERCENTAGE" ? round4(base * (1 - discountValue / 100)) : round4(discountValue);
  const result: Resolution = { campaign, itemId: item?.id ?? null, discountType, discountValue, offerRate,
    applies: false, eligible: 0, reason: "", message: "", remaining: null };
  if (offerRate < 0 || offerRate > base) return { ...result, reason: "invalid_resolved_rate" };
  if (declined.has(campaign.id)) return { ...result, reason: "declined", message: "Offer declined." };
  if (maxQty == null) return { ...result, applies: true, eligible: qty, reason: "ok" };
  if (!customerId) return { ...result, reason: "customer_required", message: CUSTOMER_REQUIRED_MESSAGE, remaining: maxQty };
  const used = (pack?.offers?.usage ?? [])
    .filter((row) => row.campaign_id === campaign.id && Number(row.product_id) === productId
      && Number(row.customer_id) === Number(customerId))
    .reduce((sum, row) => sum + Number(row.qty || 0), 0)
    + (pendingUsage?.get(usageKey(campaign.id, productId, Number(customerId))) ?? 0);
  const remaining = Math.max(0, maxQty - used - reserved);
  if (remaining <= 0) return { ...result, reason: "limit_exhausted", message: LIMIT_EXHAUSTED_MESSAGE, remaining: 0 };
  const eligible = Math.min(qty, remaining);
  const normalQty = qty - eligible;
  return { ...result, applies: true, eligible, remaining: round4(remaining - eligible),
    reason: normalQty <= 0 ? "ok" : "partial_limit",
    message: normalQty <= 0 ? "" : `Offer limit: ${g(eligible)} unit(s) at offer price, ${g(normalQty)} unit(s) at normal `
      + "price (offer allowance for this customer is now used up)." };
}

/** _capped_amounts: the offers on one part take at most its value, shared in proportion. */
function capped(amounts: number[], maximum: number): number[] {
  const total = amounts.reduce((sum, value) => sum + value, 0);
  if (total <= maximum) return amounts;
  if (maximum <= 0 || total <= 0) return amounts.map(() => 0);
  const out: number[] = [];
  for (const value of amounts.slice(0, -1)) {
    const room = Math.max(0, maximum - out.reduce((sum, v) => sum + v, 0));
    out.push(Math.min(room, round4((value * maximum) / total)));
  }
  out.push(round4(maximum - out.reduce((sum, v) => sum + v, 0)));
  return out;
}

const noOffer = (normalRate: number, qty: number, extra: Partial<LocalPreview> = {}): LocalPreview => ({
  applies: false, campaign_id: null, campaign_name: "", campaign_item_id: null, normal_rate: normalRate,
  offer_rate: normalRate, offer_percent: 0, discount_type: null, eligible_qty: 0, normal_qty: qty,
  remaining_allowance: null, reason: "no_selected_offer", message: "", segments: [], campaigns: [],
  removed_combo_rate: null, price_fixed: false, ...extra,
});

/** The previews POST /offers/resolve/batch would give these lines, in the same order. */
export function localOfferPreviews(input: LocalOfferInput): LocalPreview[] {
  const declined = new Set(input.declined ?? []);
  const reserved = new Map<string, number>();
  return input.lines.map((line) => {
    const productId = Number(line.product_id);
    const qty = Number(line.qty) || 0;
    const rate = input.cartRate(line);
    if (line.sales_unit_id) return noOffer(rate, qty);   // the retail POS sells the base unit only
    const comboKept = Boolean(line.bundle_id) && !declined.has(-Number(line.bundle_id));
    if (comboKept) {
      return noOffer(rate, qty, { applies: true, eligible_qty: qty, normal_qty: 0, reason: "ok",
        segments: [{ qty, rate, discount_pct: 0, is_free: false, offer_priced: true, campaigns: [] }] });
    }
    const base = input.base(productId);
    // A combo the cashier removed: its lines are ordinary lines, and one still at the combo price goes back to
    // the normal price (enteredRate).
    const removedCombo = line.bundle_id ? { removed_combo_rate: input.comboRate?.(line) ?? rate } : {};
    if (base == null || qty <= 0) return noOffer(input.normal?.(productId) ?? rate, qty, removedCombo);
    const matches = matchingCampaigns(input.pack, productId, input.now);
    const resolutions: Resolution[] = [];
    for (const { campaign, item } of matches) {
      const key = usageKey(campaign.id, productId, Number(input.customerId || 0));
      const found = resolve(input.pack, campaign, item, productId, base, qty, input.customerId, declined,
        reserved.get(key) ?? 0, input.pendingUsage);
      if (found.applies) {
        reserved.set(key, (reserved.get(key) ?? 0) + found.eligible);
        resolutions.push(found);
      }
    }
    // An offer on the product is on (a line of a removed combo excepted): the normal price, a typed one does not stay.
    const offerOn = matches.some(({ campaign }) => !declined.has(campaign.id));
    const priceFixed = !line.bundle_id && offerOn;
    const qualification = matches.map(({ campaign, item }) =>
      resolve(input.pack, campaign, item, productId, base, qty, input.customerId, declined, 0, input.pendingUsage));
    const limited = qualification.find((row) => ["limit_exhausted", "partial_limit", "customer_required"].includes(row.reason));
    const message = [...new Set(qualification.map((row) => row.message).filter(Boolean))].join(" ");
    const extra = { ...removedCombo, price_fixed: priceFixed, message,
      remaining_allowance: limited ? limited.remaining : null, reason: limited ? limited.reason : "no_selected_offer" };
    // An offer is on but gives nothing (limit used up, customer needed): the base price. No offer: the normal price.
    if (!resolutions.length) return noOffer(offerOn ? base : input.normal?.(productId) ?? base, qty, extra);
    const bounds = [...new Set([0, qty, ...resolutions.map((row) => row.eligible)])].sort((a, b) => a - b);
    const segments: LocalSegment[] = [];
    for (let i = 0; i + 1 < bounds.length; i += 1) {
      const part = Number((bounds[i + 1] - bounds[i]).toFixed(6));
      const chosen = resolutions.filter((row) => row.eligible >= bounds[i + 1]);
      const amounts = capped(chosen.map((row) => round4((base - row.offerRate) * part)), base * part);
      const campaigns: OfferEntry[] = chosen.map((row, j) => ({
        campaign_id: row.campaign.id, campaign_name: row.campaign.name, campaign_item_id: row.itemId,
        promotion_type: "PRICE_DISCOUNT", discount_ledger_id: row.campaign.discount_ledger_id,
        return_note_available: Boolean(row.campaign.return_note_available), discount_type: row.discountType,
        discount_value: row.discountValue, rate_scale: 1, normal_rate: base, gross_value: round4(base * part),
        discount_amount: round4(amounts[j]), applied_rate: round4(base - amounts[j] / part),
        net_value: round4(base * part - amounts[j]), is_reward: false, is_free: false,
      }));
      const total = amounts.reduce((sum, value) => sum + value, 0);
      segments.push({ qty: part, rate: base, discount_pct: campaigns.length && base ? (total * 100) / (base * part) : 0,
        is_free: false, offer_priced: total > 0, campaigns });
    }
    const entries = segments.flatMap((segment) => segment.campaigns);
    const gross = base * qty;
    const net = segments.reduce((sum, s) => sum + s.rate * s.qty * (1 - s.discount_pct / 100), 0);
    return {
      ...noOffer(base, qty, extra),
      applies: entries.length > 0,
      campaign_id: entries.length === 1 ? entries[0].campaign_id : null,
      campaign_name: [...new Set(entries.map((entry) => entry.campaign_name))].join(", "),
      offer_rate: qty ? net / qty : 0,
      offer_percent: gross > 0 ? ((gross - net) * 100) / gross : 0,
      eligible_qty: entries.length ? qty : 0,
      normal_qty: entries.length ? 0 : qty,
      reason: limited ? limited.reason : entries.length ? "ok" : "no_selected_offer",
      segments: entries.length ? segments : [],
      campaigns: entries,
    };
  });
}
