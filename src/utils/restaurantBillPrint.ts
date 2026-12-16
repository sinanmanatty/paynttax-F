import type { InvoiceOut } from "../services/billing/invoiceService";
import { buildSavedInvoicePrintSnapshotWithoutParty } from "./savedInvoicePrint";
import { getKotById } from "../services/creations/kotMasterService";

type PrintableBanks = Parameters<typeof buildSavedInvoicePrintSnapshotWithoutParty>[1];

/** Saved invoice as returned by /sale: InvoiceOut plus the order-mode blob. */
export type RestaurantInvoice = InvoiceOut & {
  order_meta_json?: Record<string, unknown> | null;
};

/**
 * Restaurant bill = billed from a KOT. Both settle paths persist
 * source_type "kot" (+ source_ids): V2 posOrderRepository.settle_pos_order
 * forces it, and the legacy path sends it whenever a KOT exists (Settle Bill
 * always sends to KOT first). KOTs exist only in the restaurant module.
 */
export function isRestaurantInvoice(invoice: { source_type?: string | null }): boolean {
  return invoice.source_type === "kot";
}

export type RestaurantOrderModeLabel = "Dine In" | "Takeaway" | "Delivery" | "Online";

/**
 * Screen-only context that is NOT persisted on the invoice (order_meta_json
 * carries no order_mode and no table name -- see docs/BATCH_4B notes). Only
 * ever supplied on the just-settled print, captured before the order resets.
 * Never carries amounts: every amount on the bill comes from the invoice.
 */
export type RestaurantLiveMeta = {
  orderMode?: string | null;
  tableName?: string | null;
  tokenNumber?: string | null;
  coverCount?: number | null;
  deliveryAddress?: string | null;
  aggregatorPlatform?: string | null;
  platformOrderId?: string | null;
  driverName?: string | null;
  isCod?: boolean | null;
};

/** Bank id -> the Payment Mode cashiers know it by (GPay, PhonePe, Bank). Built from Settings > Payment Modes. */
export type PayModeNames = Record<number, string>;

type BillPayment = { mode: string; amount: number; bank_id?: number | null };

/**
 * A bank payment prints as the Payment Mode it was taken with (GPay, PhonePe...) instead of a bare "BANK". The mode is
 * not stored on the invoice, only its bank, so the name is found through the bank; an unknown bank keeps "BANK".
 */
export function relabelBankPayments<T extends BillPayment>(
  payments: T[] | undefined,
  invoiceBankId: number | null | undefined,
  names: PayModeNames | undefined,
): T[] | undefined {
  if (!payments || !names) return payments;
  return payments.map((p) => {
    if (String(p.mode).trim().toUpperCase() !== "BANK") return p;
    const id = p.bank_id ?? invoiceBankId;
    const name = id != null ? names[id] : undefined;
    return name ? { ...p, mode: name } : p;
  });
}

const MODE_LABELS: RestaurantOrderModeLabel[] = ["Dine In", "Takeaway", "Delivery", "Online"];

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

/**
 * Order type for the bill. Live mode (just-settled print) wins; a saved
 * invoice only has order_meta_json, whose keys are written per mode by
 * RestaurantCafePOS.buildOrderMetaJson, so the mode is inferred from them.
 * Returns null when nothing identifies a restaurant order (e.g. a retail
 * invoice) -- the bill then prints exactly like any other invoice.
 */
export function resolveRestaurantOrderMode(
  meta?: Record<string, unknown> | null,
  live?: RestaurantLiveMeta,
): RestaurantOrderModeLabel | null {
  const liveMode = MODE_LABELS.find((m) => m === live?.orderMode);
  if (liveMode) return liveMode;
  if (!meta) return null;
  if (text(meta.aggregator_platform) || text(meta.platform_order_id)) return "Online";
  if (text(meta.delivery_address) || text(meta.driver_id) || text(meta.driver_name) || meta.is_cod != null) {
    return "Delivery";
  }
  if (text(meta.token_number)) return "Takeaway";
  if (meta.cover_count != null) return "Dine In";
  return null;
}

type SourceKot = { table_name?: string | null; order_meta_json?: Record<string, unknown> | null };

/**
 * Read-only GET of the KOTs this invoice was billed from (source_ids) -- the
 * only persisted home of the table name. Failures return [] (nothing invented).
 */
async function loadSourceKots(full: RestaurantInvoice): Promise<SourceKot[]> {
  if (!isRestaurantInvoice(full)) return [];
  const ids = (full.source_ids?.length ? full.source_ids : full.source_id != null ? [full.source_id] : []) as number[];
  const settled = await Promise.allSettled(ids.map((id) => getKotById(id)));
  return settled.flatMap((r) => {
    if (r.status !== "fulfilled") return [];
    const kot = r.value?.data?.data ?? r.value?.data;
    return kot && typeof kot === "object" ? [kot as SourceKot] : [];
  });
}

/** One unambiguous persisted table, else undefined (never guess among several). */
function singleTableName(kots: SourceKot[]): string | undefined {
  const names = Array.from(new Set(kots.map((k) => text(k.table_name)).filter(Boolean)));
  return names.length === 1 ? names[0] : undefined;
}

/**
 * Print snapshot for a restaurant customer bill, fresh or saved. Builds on the
 * shared saved-invoice snapshot (company profile, currency, payments, bank,
 * persisted totals) and only ADDS restaurant presentation fields. Nothing is
 * recalculated and no charge is introduced: charge lines are the invoice's own
 * product-less lines (product_id null), combo lines keep their persisted
 * bundle_name, discounts are the persisted line discounts.
 */
export async function buildRestaurantBillPrintSnapshot(
  full: RestaurantInvoice,
  banks: PrintableBanks,
  live?: RestaurantLiveMeta,
  modeNames?: PayModeNames,
) {
  const base = await buildSavedInvoicePrintSnapshotWithoutParty(full, banks);
  const needsKot = !live?.tableName || !full.order_meta_json;
  const kots = needsKot ? await loadSourceKots(full) : [];
  const kotMeta = kots.map((k) => k.order_meta_json).find((m) => m && Object.keys(m).length > 0) ?? null;
  const meta = full.order_meta_json ?? kotMeta;
  const tableName = text(live?.tableName) || singleTableName(kots);
  // A table is only ever assigned to dine-in orders, so a persisted table
  // identifies the mode when order_meta_json carries no cover count.
  const mode = resolveRestaurantOrderMode(meta, live) ?? (tableName ? "Dine In" : null);
  const isDineIn = mode === "Dine In";

  const items = base.items.map((line, idx) => {
    const src = full.items?.[idx];
    const discountAmt = Number(src?.discount_amt ?? 0);
    const discountPct = Number(src?.discount_pct ?? 0);
    return {
      ...line,
      isCharge: Boolean((src as { pos_order_charge_id?: number | null } | undefined)?.pos_order_charge_id),
      comboName: text(src?.bundle_name) || undefined,
      ...(discountAmt > 0 ? { discountAmount: discountAmt } : {}),
      ...(discountPct > 0 ? { discountPercent: discountPct } : {}),
    };
  });

  const deliveryAddress = text(meta?.delivery_address) || text(live?.deliveryAddress);
  const tokenNumber = text(meta?.token_number) || text(live?.tokenNumber);
  const coverCount = meta?.cover_count ?? live?.coverCount;
  const platformName = text(meta?.aggregator_platform) || text(live?.aggregatorPlatform);
  const platformOrderId = text(meta?.platform_order_id) || text(live?.platformOrderId);
  const driverName = text(meta?.driver_name) || text(live?.driverName);
  const isCod = (meta?.is_cod ?? live?.isCod) === true;

  return {
    ...base,
    items,
    payments: relabelBankPayments(base.payments, full.bank_id, modeNames),
    customerPhone: base.customerPhone || text(meta?.customer_phone),
    // A4 "Bill To" prints customerAddress; thermal prints deliveryAddress.
    customerAddress: mode === "Delivery" ? deliveryAddress : base.customerAddress,
    orderTypeLabel: mode ?? undefined,
    tableName: isDineIn ? tableName : undefined,
    tokenNumber: mode === "Takeaway" ? tokenNumber || undefined : undefined,
    coverCount: isDineIn && coverCount != null && Number(coverCount) > 0 ? Number(coverCount) : undefined,
    deliveryAddress: mode === "Delivery" ? deliveryAddress || undefined : undefined,
    platformName: mode === "Online" ? platformName || undefined : undefined,
    platformOrderId: mode === "Online" ? platformOrderId || undefined : undefined,
    driverName: mode === "Delivery" ? driverName || undefined : undefined,
    isCod: mode === "Delivery" && isCod ? true : undefined,
  };
}
