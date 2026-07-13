import { getPurchaseFromSource, type PurchaseSourceType } from "./purchaseService";

export interface PurchaseSourceItem {
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit: string;
  rate: number;
  discount_pct: number;
  tax_pct: number;
}

export interface PurchaseSourcePrefill {
  supplier_id: number;
  supplier_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number;
  stock_location_id?: number;
  branch_name?: string;
  currency?: string;
  tax_mode?: string;
  source_type: PurchaseSourceType;
  source_id: number;
  source_no?: string;
  items: PurchaseSourceItem[];
}

/**
 * Fetches a single source document (Purchase Order, GRN, or Purchase
 * Quotation) and returns it in the shape the Purchase form/table expects.
 * Single-select only — no merging across multiple documents.
 */
export async function loadPurchaseFromSource(
  sourceType: PurchaseSourceType,
  sourceId: number
): Promise<PurchaseSourcePrefill | null> {
  const res = await getPurchaseFromSource(sourceType, sourceId);
  const data = res?.data?.data;
  if (!data) return null;
  return {
    supplier_id: data.supplier_id,
    supplier_name: data.supplier_name,
    trn_no: data.trn_no,
    phone: data.phone,
    email: data.email,
    employee_id: data.employee_id,
    stock_location_id: data.stock_location_id,
    branch_name: data.branch_name,
    currency: data.currency,
    tax_mode: data.tax_mode,
    source_type: data.source_type,
    source_id: data.source_id,
    source_no: data.source_no,
    items: data.items,
  };
}