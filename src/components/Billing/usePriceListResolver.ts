// UOM v3 S7 + ERP extensions: client path to GET /pricing/resolve.
// Supports sales & purchase lists, quantity tiers (qty), branch/currency scope, and cross-tax conversion.
import { useEffect, useMemo, useState } from "react";
import { getInventoryFeatures, resolvePrice } from "../../services/inventory/uomV3Service";

const LIST_SOURCES = new Set([
  "customer_price_list",
  "supplier_price_list",
  "scoped_price_list",
  "default_price_list",
]);

export type ListPriceResolver = (args: {
  product_id: number;
  unit_id: number | null;
  tax_mode: "exclusive" | "inclusive";
  qty?: number;
}) => Promise<{ price?: number; price_list_id?: number; skipped?: "tax_basis" } | null>;

export type PriceListResolverOptions = {
  supplierId?: unknown;
  branchId?: unknown;
  currency?: string | null;
  listType?: "sales" | "purchase";
  convertTax?: boolean;
};

export function listPriceFrom(
  found: any,
  taxMode: "exclusive" | "inclusive",
): { price: number; price_list_id?: number } | null {
  if (!found || !LIST_SOURCES.has(found.source)) return null;
  if (!found.tax_converted && Boolean(found.tax_inclusive) !== (taxMode === "inclusive")) return null;
  const price = Number(found.price);
  if (!Number.isFinite(price) || price < 0) return null;
  const listId = Number(found.price_list_id);
  return Number.isFinite(listId) && listId > 0 ? { price, price_list_id: listId } : { price };
}

/** A list applies but its tax basis differs and was not converted: no price is taken from it. */
export function listPriceSkippedFrom(found: any, taxMode: "exclusive" | "inclusive"): boolean {
  if (!found || !LIST_SOURCES.has(found.source)) return false;
  if (found.tax_converted) return false;
  return Boolean(found.tax_inclusive) !== (taxMode === "inclusive");
}

export function usePriceListResolver(
  customerId: unknown,
  onDate?: string | null,
  disabled = false,
  options?: PriceListResolverOptions,
): ListPriceResolver | undefined {
  const [enabled, setEnabled] = useState(false);
  const supplierId = options?.supplierId;
  const branchId = options?.branchId;
  const currency = options?.currency;
  const listType = options?.listType || "sales";
  const convertTax = options?.convertTax ?? true;

  useEffect(() => {
    let alive = true;
    getInventoryFeatures()
      .then((res: any) => {
        const row = (res.data?.data || []).find((f: any) => f.feature === "PRICE_LISTS");
        if (alive) setEnabled(Boolean(row?.effective));
      })
      .catch(() => { if (alive) setEnabled(false); });
    return () => { alive = false; };
  }, []);

  return useMemo(() => {
    if (!enabled || disabled) return undefined;
    const customer = listType === "sales" && Number(customerId) > 0 ? Number(customerId) : undefined;
    const supplier = listType === "purchase" && Number(supplierId) > 0 ? Number(supplierId) : undefined;
    const branch = Number(branchId) > 0 ? Number(branchId) : undefined;
    const curr = currency && String(currency).trim() ? String(currency).trim() : undefined;
    return async ({ product_id, unit_id, tax_mode, qty }) => {
      const res = await resolvePrice({
        product_id,
        unit_id: unit_id || undefined,
        tax_mode,
        customer_id: customer,
        ...(supplier ? { supplier_id: supplier } : {}),
        ...(branch ? { branch_id: branch } : {}),
        ...(curr ? { currency: curr } : {}),
        list_type: listType,
        qty: qty && Number(qty) > 0 ? Number(qty) : 1,
        convert_tax: convertTax,
        on_date: onDate || undefined,
      });
      const found = res.data?.data;
      return listPriceFrom(found, tax_mode) ?? (listPriceSkippedFrom(found, tax_mode) ? { skipped: "tax_basis" as const } : null);
    };
  }, [enabled, disabled, customerId, supplierId, branchId, currency, listType, convertTax, onDate]);
}
