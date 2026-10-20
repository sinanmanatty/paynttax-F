import { useEffect, useRef, useState } from "react";
import { previewCartPromotions, type CartPromotionPreview } from "../../services/billing/offerResolutionService";
import { promotionRequestLines, type PromotionLine } from "../../services/billing/promotionSelection";

const EMPTY: CartPromotionPreview[] = [];
export function useCartPromotionPreviews(
  lines: PromotionLine[], customerId: number | null | undefined, taxMode = "exclusive",
  declinedCampaignIds: number[] = [], selectedBundleIds: number[] = [],
): CartPromotionPreview[] {
  const [result, setResult] = useState<{ key: string; cartKey: string; previews: CartPromotionPreview[] }>({ key: "", cartKey: "", previews: [] });
  const requestSeq = useRef(0);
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
    const timer = setTimeout(() => {
      previewCartPromotions(requestLines, customerId, taxMode, JSON.parse(declinedKey), JSON.parse(bundleKey))
        .then((response) => {
          if (cancelled || requestSeq.current !== seq) return;
          const data = response?.data?.data ?? response?.data ?? [];
          setResult({ key, cartKey, previews: Array.isArray(data) ? data : [] });
        })
        .catch(() => { if (!cancelled && requestSeq.current === seq) setResult({ key, cartKey, previews: [] }); });
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [linesKey, customerId, taxMode, declinedKey, bundleKey, cartKey, key]);
  // A checkbox change must not hide the other offers while repricing.
  // Changed cart/customer/tax still discards stale qualification immediately.
  return result.cartKey === cartKey ? result.previews : EMPTY;
}
