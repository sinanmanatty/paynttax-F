// What a retail POS answers from when the server cannot be reached (2026-12-25). Online, the POS asks the server for
// an item's batch, a combo or batch barcode, the price-list price and the offers. Offline it answers the same
// questions from what it kept while online, by the server's own rules:
//   * the POS pack (GET /offline/pos-pack, offlinePackService.py): price-list prices per pricing group, the product
//     offers with their terms and what each customer used of a capped one, and the company's time zone;
//   * the in-stock batches and the combos (the copies the POS screen keeps, offlineCopy.ts).
// Every answer here is the screen's; the server posts an offline bill at the prices printed on its receipt.
import api from "../api/api";
import type { Batch, BatchByBarcodeResponse, ResolveBatchForSaleResponse } from "../services/inventory/batchService";
import type { Bundle, BundleScanResponse } from "../services/inventory/bundleService";
import { listPriceFrom } from "../components/Billing/usePriceListResolver";
import { keepCopy, readCopy } from "./offlineCopy";

export type PackListAnswer = Record<string, unknown> & {
  source?: string;
  price?: number | string;
  engine_price?: number | string | null;
};

export type PackCampaignItem = {
  id: number;
  product_id: number;
  discount_type: "PERCENTAGE" | "RATE";
  discount_value: number | null;
  max_qty_per_customer: number | null;
};

export type PackCampaign = {
  id: number;
  name: string;
  promotion_type: string;
  scope: string;
  start_at: string;
  end_at: string;
  default_discount_type: "PERCENTAGE" | "RATE" | null;
  default_discount_value: number | null;
  default_max_qty_per_customer: number | null;
  return_note_available: boolean;
  discount_ledger_id: number | null;
  items: PackCampaignItem[];
};

export type PosPack = {
  /** Fingerprint of the content (offlinePackService.pack_version): sent back so an unchanged pack is not resent. */
  version?: string;
  generated_at: string;
  company_now: string;
  timezone: string | null;
  product_prices: Record<string, string | number>;
  list_prices: {
    enabled: boolean;
    on_date?: string;
    groups: Record<string, Record<string, PackListAnswer>>;
    customers: Record<string, string>;
    walk_in: string;
  };
  offers: {
    campaigns: PackCampaign[];
    usage: { campaign_id: number; product_id: number; customer_id: number; qty: number }[];
  };
};

const PACK = "pos-pack";

/** Asks the server for a new pack and keeps it. Throws when the server cannot give one. */
export async function refreshPosPack(): Promise<void> {
  // The version kept is sent along: when nothing changed the server answers {unchanged: true} instead of the whole
  // pack (megabytes in a big shop), and a changed pack comes compressed.
  const version = (await readPosPack())?.version;
  const res = await api.get("/offline/pos-pack", version ? { params: { version } } : undefined);
  const pack = res?.data?.data;
  if (!pack || typeof pack !== "object" || pack.unchanged) return;
  await keepCopy(PACK, pack);
}

export async function readPosPack(): Promise<PosPack | null> {
  const kept = await readCopy<PosPack>(PACK);
  return kept?.value ?? null;
}

/** Now as the company's wall clock, "YYYY-MM-DDTHH:MM:SS": offers and combos are saved in that time. */
export function companyNow(timeZone?: string | null, at = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || undefined, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(at);
    const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
    return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}`;
  } catch {
    const local = new Date(at.getTime() - at.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 19);
  }
}

/** A saved company-local time, comparable with companyNow() as text. */
export const wallClock = (value?: string | null) => String(value ?? "").replace(" ", "T").slice(0, 19);

/** The answer GET /pricing/resolve gives this product for this customer (base unit, quantity 1, before tax), when a
 *  price list gives the price; null when the product keeps its own price. */
export function packListPrice(pack: PosPack | null, productId: number, customerId?: number | null): PackListAnswer | null {
  const lists = pack?.list_prices;
  if (!lists?.enabled) return null;
  const group = (customerId ? lists.customers?.[String(customerId)] : undefined) ?? lists.walk_in;
  return lists.groups?.[group]?.[String(productId)] ?? null;
}

/** The price an offer on this product is worked out from (offerResolutionService._unit_rates): the price list's
 *  price when the list is on the before-tax basis, else the product's own price before tax. */
export function packOfferBase(pack: PosPack | null, productId: number, customerId?: number | null): number | null {
  const listed = packListPrice(pack, productId, customerId)?.engine_price;
  if (listed != null && listed !== "") return Number(listed);
  const own = pack?.product_prices?.[String(productId)];
  return own == null || own === "" ? null : Number(own);
}

/** The price without offers the POS shows (base unit, before tax): the price list's, else the product's own. */
export function packNormalPrice(pack: PosPack | null, productId: number, customerId?: number | null): number | null {
  const listed = listPriceFrom(packListPrice(pack, productId, customerId), "exclusive");
  if (listed) return listed.price;
  const own = pack?.product_prices?.[String(productId)];
  return own == null || own === "" ? null : Number(own);
}

/** offerResolutionService._release_removed_combos: the combo's price of one of its products, in proportion to the
 *  products' own prices. Null when the combo or a price is not known here. */
export function removedComboRate(pack: PosPack | null, bundle: Bundle | undefined, productId: number): number | null {
  const own = (pid: number) => Number(pack?.product_prices?.[String(pid)] ?? NaN);
  if (!bundle || !Number.isFinite(own(productId))) return null;
  const standalone = (bundle.items || []).reduce((sum, item) => sum + own(Number(item.product_id)) * Number(item.qty), 0);
  return Number.isFinite(standalone) && standalone > 0 ? (own(productId) * Number(bundle.price)) / standalone : null;
}

/** A 404 answer, as the server gives it, for a code nothing here has. */
export function notFound(detail: string): Error {
  return Object.assign(new Error(detail), { response: { status: 404, data: { detail } } });
}

type KeptBatch = Batch & { quantity: number };

/** A batch's quantity less what offline bills still waiting to be sent took from it. */
const left = (batch: KeptBatch, pending: Map<number, number>) =>
  Number((Number(batch.quantity || 0) - (pending.get(Number(batch.id)) ?? 0)).toFixed(6));

const day = (value?: string | null) => String(value ?? "").slice(0, 10);

/** batchRepository.get_valid_batches_for_sale: in stock and not expired, first to expire first. */
export function validBatchesForSale(batches: KeptBatch[], productId: number, pending: Map<number, number>, today: string) {
  return batches
    .filter((batch) => Number(batch.product_id) === Number(productId) && left(batch, pending) > 0)
    .filter((batch) => !batch.enable_expiry || !batch.expiry_date || day(batch.expiry_date) >= today)
    .map((batch) => ({ ...batch, quantity: left(batch, pending) }))
    .sort((a, b) => {
      const ae = day(a.expiry_date), be = day(b.expiry_date);
      if (ae !== be) return !ae ? 1 : !be ? -1 : ae < be ? -1 : 1;
      return String(a.batch_no).localeCompare(String(b.batch_no));
    });
}

/** GET /batch/resolve-for-sale (batchRouteHandler.resolve_batch_for_sale_handler) from the kept batches. */
export function localBatchResolution(
  product: { id?: unknown; requires_batch?: unknown }, batches: KeptBatch[], pending: Map<number, number>, today: string,
): ResolveBatchForSaleResponse {
  const valid = validBatchesForSale(batches, Number(product.id), pending, today);
  const requiresBatch = Boolean(product.requires_batch);
  const action = !requiresBatch && !valid.length ? "none" : valid.length === 1 ? "auto" : !valid.length ? "block" : "prompt";
  return { requiresBatch, action, batches: valid };
}

const sameCode = (a?: string | null, b?: string | null) =>
  Boolean(a) && String(a).trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

/** GET /batch/by-barcode (batchRouteHandler.get_batch_by_barcode_handler) from the kept batches. */
export function localBatchByBarcode(
  code: string, batches: KeptBatch[], products: { id?: unknown; name?: unknown; code?: unknown; product_code?: unknown }[],
  pending: Map<number, number>, today: string,
): BatchByBarcodeResponse {
  const batch = batches.find((row) => sameCode(row.barcode, code));
  if (!batch) throw notFound("No batch found for this barcode");
  const product = products.find((row) => Number(row.id) === Number(batch.product_id));
  return {
    batch_id: batch.id,
    product_id: batch.product_id,
    product_name: product ? String(product.name ?? "") : null,
    product_code: product ? String(product.code ?? product.product_code ?? "") : null,
    batch_no: batch.batch_no,
    pack_date: batch.pack_date ?? null,
    expiry_date: batch.expiry_date ?? null,
    quantity: left(batch, pending),
    barcode: batch.barcode ?? null,
    isExpired: Boolean(batch.enable_expiry && batch.expiry_date && day(batch.expiry_date) < today),
    purchase_cost: batch.purchase_cost,
    tax_excl_rate: batch.tax_excl_rate,
    tax_incl_rate: batch.tax_incl_rate,
    msp: batch.msp,
  };
}

/** GET /bundle/by-barcode (bundleRepository.get_bundle_by_barcode) from the kept combos: an active combo inside its
 *  dates resolves; any other code is not found. */
export function localBundleByBarcode(code: string, bundles: Bundle[], now: string): BundleScanResponse {
  const bundle = bundles.find((row) => sameCode(row.barcode, code) && row.is_active
    && !(row.start_at && now < wallClock(row.start_at)) && !(row.end_at && now > wallClock(row.end_at)));
  if (!bundle) throw notFound("Barcode Not Found");
  return {
    id: bundle.id, name: bundle.name, barcode: bundle.barcode, price: bundle.price,
    items: (bundle.items || []).map((item) => ({ product_id: item.product_id, qty: item.qty })),
  };
}
