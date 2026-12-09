// Types for minimumPriceLines.js (UOM v3 audit F2: net-price minimum check lines).

export interface ApprovalItem {
  product_id?: number | null;
  sales_unit_id?: number | null;
  batch_id?: number | null;
  rate?: number | string | null;
  qty?: number | string | null;
  discount_pct?: number | string | null;
  package_content_qty?: number | string | null;
  included_tax_pct?: number | string | null;   // tax already inside rate (tax-inclusive invoice)
  min_check?: boolean;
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
  included_tax_pct?: string;
}

export interface MinimumCheckSource {
  qty: number | null;
  discount_pct: number;
  header_discount_amt: string | null;
  included_tax_pct?: number;
}

export function toScaled(value: unknown): bigint;
export function units4ToString(units: bigint): string;
export function headerDiscountBaseUnits(item: ApprovalItem): bigint;
export function allocateHeaderDiscountUnits(bases: bigint[], discount: unknown): bigint[];
export function posPaymentApprovalItems(cart: any[] | null | undefined): ApprovalItem[];
export function restaurantApprovalItems(cart: any[] | null | undefined): ApprovalItem[];
export function buildMinimumCheckLines(items: ApprovalItem[] | null | undefined, headerDiscount?: unknown):
  { lines: MinimumCheckLine[]; sources: MinimumCheckSource[] };
