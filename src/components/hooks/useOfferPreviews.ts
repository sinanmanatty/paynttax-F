import { useEffect, useRef, useState } from "react";
import { resolveOffersBatch, type OfferPreview } from "../../services/billing/offerResolutionService";
import { promotionRequestLines, type PromotionLine } from "../../services/billing/promotionSelection";
import { isNetworkFailure } from "../../offline/offlineBilling";
import { outOfReach } from "../../offline/serverReach";

export type RequestLines = ReturnType<typeof promotionRequestLines>;
/** The same previews worked out on this computer, for when the server cannot be reached (retail POS). */
export type LocalOfferPreviews = (lines: RequestLines, customerId: number | null | undefined,
  declinedCampaignIds: number[]) => Promise<OfferPreview[]>;

const EMPTY: Record<string, OfferPreview> = {};
export function useOfferPreviews(
  lines: PromotionLine[], customerId: number | null | undefined,
  declinedCampaignIds: number[] = [], selectedBundleIds: number[] = [], taxMode = "exclusive",
  local?: LocalOfferPreviews,
): Record<string, OfferPreview> {
  const [result, setResult] = useState<{ key: string; linesKey: string; cartKey: string; rows: Record<string, OfferPreview> }>({ key: "", linesKey: "", cartKey: "", rows: {} });
  const requestSeq = useRef(0);
  const localRef = useRef(local);
  localRef.current = local;
  const linesKey = JSON.stringify(promotionRequestLines(lines));
  const declinedKey = JSON.stringify([...declinedCampaignIds].sort((a, b) => a - b));
  const bundleKey = JSON.stringify([...selectedBundleIds].sort((a, b) => a - b));
  const cartKey = `${linesKey}|${customerId ?? ""}|${taxMode}`;
  const key = `${cartKey}|${declinedKey}|${bundleKey}`;
  useEffect(() => {
    const seq = ++requestSeq.current;
    let cancelled = false;
    const requestLines = JSON.parse(linesKey);
    if (!requestLines.length) return;
    // Customer/checkbox toggles keep existing lines identical; re-resolve immediately.
    const delayMs = result.linesKey === linesKey ? 0 : 300;
    const timer = setTimeout(() => {
      resolveOffersBatch(requestLines, customerId, JSON.parse(declinedKey), JSON.parse(bundleKey), taxMode)
        .then((response) => (response?.data?.data ?? response?.data ?? []) as OfferPreview[])
        .catch(async (error) => {
          const offline = localRef.current;
          if (!offline || !isNetworkFailure(error) || !(await outOfReach())) throw error;
          return offline(requestLines, customerId, JSON.parse(declinedKey));
        })
        .then((rows) => {
          if (cancelled || requestSeq.current !== seq) return;
          const next: Record<string, OfferPreview> = {};
          requestLines.forEach((line: { preview_key: string }, i: number) => {
            if (rows[i]) next[line.preview_key] = rows[i];
          });
          setResult({ key, linesKey, cartKey, rows: next });
        })
        .catch(() => { if (!cancelled && requestSeq.current === seq) setResult({ key, linesKey, cartKey, rows: {} }); });
    }, delayMs);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [linesKey, customerId, taxMode, declinedKey, bundleKey, cartKey, key, result.linesKey]);
  // Keep the last authoritative price during checkbox repricing. A price is the customer's own (price list), so a
  // changed customer or tax mode never shows the previous one's price while the new one loads.
  return result.cartKey === cartKey ? result.rows : EMPTY;
}
