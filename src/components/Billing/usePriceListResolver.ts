// UOM v3 S7: the one client path to the server's price-list resolution (GET /pricing/resolve).
// Billing, Quotation and Sales Order pass the returned function to ProductTable's resolveListPrice prop.
// It returns a price only when a customer or default price list applies AND that list's tax basis matches the
// document's tax mode (no tax conversion is done here). Otherwise null: the line keeps its normal price.
import { useEffect, useMemo, useState } from "react";
import { getInventoryFeatures, resolvePrice } from "../../services/inventory/uomV3Service";

export type ListPriceResolver = (args: { product_id: number; unit_id: number | null; tax_mode: "exclusive" | "inclusive" })
  => Promise<{ price: number } | null>;

export function listPriceFrom(found: any, taxMode: "exclusive" | "inclusive"): { price: number } | null {
  if (!found || (found.source !== "customer_price_list" && found.source !== "default_price_list")) return null;
  if (Boolean(found.tax_inclusive) !== (taxMode === "inclusive")) return null;
  const price = Number(found.price);
  return Number.isFinite(price) && price >= 0 ? { price } : null;
}

export function usePriceListResolver(customerId: unknown, onDate?: string | null, disabled = false): ListPriceResolver | undefined {
  const [enabled, setEnabled] = useState(false);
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
    const customer = Number(customerId) > 0 ? Number(customerId) : undefined;
    return async ({ product_id, unit_id, tax_mode }) => {
      const res = await resolvePrice({ product_id, unit_id: unit_id || undefined, tax_mode, customer_id: customer,
                                       on_date: onDate || undefined });
      return listPriceFrom(res.data?.data, tax_mode);
    };
  }, [enabled, disabled, customerId, onDate]);
}
