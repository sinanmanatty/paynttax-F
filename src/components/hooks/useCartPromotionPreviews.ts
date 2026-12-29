import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import toast from "react-hot-toast";
import { previewCartPromotions, type CartPromotionPreview } from "../../services/billing/offerResolutionService";
import { promotionRequestLines, type PromotionLine } from "../../services/billing/promotionSelection";
import { comboEndedMessage, comboShortMessage } from "../../services/inventory/bundleCart";

const EMPTY: CartPromotionPreview[] = [];
/** `setSelectedBundleIds`: a combo ticked in the Offers menu loses its tick once the cart does not hold its parts.
 *  The server refuses the whole sale for such a tick, and the menu shows it as off, so the cashier cannot take it off. */
export function useCartPromotionPreviews(
  lines: PromotionLine[], customerId: number | null | undefined, taxMode = "exclusive",
  declinedCampaignIds: number[] = [], selectedBundleIds: number[] = [],
  setSelectedBundleIds?: Dispatch<SetStateAction<number[]>>,
): CartPromotionPreview[] {
  const [result, setResult] = useState<{ key: string; cartKey: string; previews: CartPromotionPreview[] }>({ key: "", cartKey: "", previews: [] });
  const requestSeq = useRef(0);
  const linesKey = JSON.stringify(promotionRequestLines(lines));
  const declinedKey = JSON.stringify([...declinedCampaignIds].sort((a, b) => a - b));
  const bundleKey = JSON.stringify(selectedBundleIds);   // in the order they were ticked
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
          if (!setSelectedBundleIds || !Array.isArray(data)) return;
          const combo = (id: number) => (data as CartPromotionPreview[]).find((offer) => offer.campaign_id === -id);
          const refused = (JSON.parse(bundleKey) as number[]).filter((id) => !combo(id)?.selected);
          const incomplete = refused.filter((id) => !combo(id)?.eligible);
          // Each has its parts, but the cart cannot fill them all (two combos share an item): the one ticked last goes.
          const lost = incomplete.length ? incomplete : refused.slice(-1);
          if (!lost.length) return;
          setSelectedBundleIds((ids) => ids.filter((id) => !lost.includes(id)));
          const name = lost.map(combo).find(Boolean)?.campaign_name;
          if (name) toast(incomplete.length ? comboEndedMessage(name) : comboShortMessage(name), { id: "combo-change", icon: "ℹ️" });
        })
        .catch(() => { if (!cancelled && requestSeq.current === seq) setResult({ key, cartKey, previews: [] }); });
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [linesKey, customerId, taxMode, declinedKey, bundleKey, cartKey, key, setSelectedBundleIds]);
  // A checkbox change must not hide the other offers while repricing.
  // Changed cart/customer/tax still discards stale qualification immediately.
  return result.cartKey === cartKey ? result.previews : EMPTY;
}
