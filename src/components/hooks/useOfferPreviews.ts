import { useEffect, useRef, useState } from "react";
import { resolveOffersBatch, type OfferPreview } from "../../services/billing/offerResolutionService";

type PreviewLine = { product_id?: number | null; qty?: number | null };

/**
 * Display-only Offer Campaigns preview for a POS cart. Debounce-calls the
 * backend's own resolve_offer() (via POST /offers/resolve/batch) so the
 * cart can show the SAME price/eligibility/cap logic the server applies
 * authoritatively at create_invoice/create_kot time -- see
 * services/billing/offerResolutionService.py's module docstring. This
 * hook computes nothing itself; it only relays what the backend already
 * decided, keyed by product_id.
 *
 * Never sent back to the server as part of the actual sale, and the
 * server always re-resolves every line from scratch at submission
 * (apply_offer_pricing_to_items ignores whatever the client last saw) --
 * so a stale or failed preview here can only momentarily mis-inform the
 * cashier, never mis-price an actual sale.
 *
 * Lines sharing the same product_id (e.g. two batches of one product in
 * one cart) are combined into a single qty before resolving, so the
 * preview reflects the combined-cap picture rather than one entry per
 * line independently claiming the same allowance -- the safer, more
 * conservative direction for a display estimate (see this session's
 * report for the corresponding note about the resolver's own per-line
 * independence within one request).
 */
export function useOfferPreviews(
  lines: PreviewLine[],
  customerId: number | null | undefined,
): Record<number, OfferPreview> {
  const [previews, setPreviews] = useState<Record<number, OfferPreview>>({});
  const requestSeq = useRef(0);

  const qtyByProduct = new Map<number, number>();
  for (const line of lines) {
    const productId = line.product_id;
    const qty = Number(line.qty || 0);
    if (!productId || qty <= 0) continue;
    qtyByProduct.set(productId, (qtyByProduct.get(productId) || 0) + qty);
  }

  // Stable dependency key -- avoids re-fetching on every render when the
  // cart array is a new reference but the same (product_id, combined qty)
  // pairs, while still refetching when any of them actually change.
  const key = Array.from(qtyByProduct.entries())
    .map(([productId, qty]) => `${productId}:${qty}`)
    .sort()
    .join(",");

  useEffect(() => {
    if (qtyByProduct.size === 0) {
      setPreviews({});
      return;
    }

    const requestLines = Array.from(qtyByProduct.entries()).map(([product_id, qty]) => ({
      product_id,
      qty,
    }));

    const seq = ++requestSeq.current;
    const timer = setTimeout(() => {
      resolveOffersBatch(requestLines, customerId ?? undefined)
        .then((res) => {
          if (seq !== requestSeq.current) return; // stale -- cart/customer changed again since
          const rows: OfferPreview[] = res?.data?.data ?? res?.data ?? [];
          const next: Record<number, OfferPreview> = {};
          requestLines.forEach((line, i) => {
            if (rows[i]) next[line.product_id] = rows[i];
          });
          setPreviews(next);
        })
        .catch(() => {
          // Display-only -- a failed preview just means no badge shows;
          // never blocks the cart or falls back to a client-computed guess.
          if (seq === requestSeq.current) setPreviews({});
        });
    }, 300);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, customerId]);

  return previews;
}
