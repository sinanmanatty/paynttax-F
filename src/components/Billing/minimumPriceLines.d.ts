// Types for minimumPriceLines.js (UOM v3 audit F2: net-price minimum check lines).

export interface ApprovalItem {
  product_id?: number | null;
  sales_unit_id?: number | null;
  batch_id?: number | null;
  rate?: number | string | null;
  qty?: number | string | null;
  discount_pct?: number | string | null;
  package_content_qty?: number | string | null;
  min_check?: boolean;
  offer_priced?: boolean;
  offer_segments?: { qty: number; rate: number; discount_pct: number; is_free: boolean; offer_priced?: boolean }[];
}

export interface MinimumCheckLine {
  product_id: number;
  unit_id: number | null;
  batch_id: number | null;
  rate: string;
  content: string | null;
  qty?: string;
  discount_pct?: string;
  header_discount_amt?: string;
  offer_priced?: boolean;
}

export interface MinimumCheckSource {
  qty: number | null;
  discount_pct: number;
  header_discount_amt: string | null;
}

export function toScaled(value: unknown): bigint;
export function units4ToString(units: bigint): string;
export function headerDiscountBaseUnits(item: ApprovalItem): bigint;
export function allocateHeaderDiscountUnits(bases: bigint[], discount: unknown): bigint[];
export function isFreeOfferLine(line: any): boolean;
export function expandOfferSegments(items: ApprovalItem[] | null | undefined): ApprovalItem[];
export function posPaymentApprovalItems(cart: any[] | null | undefined): ApprovalItem[];
export function restaurantApprovalItems(cart: any[] | null | undefined): ApprovalItem[];
export function buildMinimumCheckLines(items: ApprovalItem[] | null | undefined, headerDiscount?: unknown):
  { lines: MinimumCheckLine[]; sources: MinimumCheckSource[] };
