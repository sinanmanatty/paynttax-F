import { useCallback, useRef } from "react";
import toast from "react-hot-toast";

import { reprintKot } from "../services/creations/kotMasterService";
import { leftForBrowser } from "../utils/kitchenPrint";
import type { KotPrintData } from "../utils/kotPrint";
import { newKey } from "../utils/retryKey";

/**
 * A sent KOT again on paper: out of the kitchen printers of the outlet's print PC, and for the other stations out of this
 * browser. `live: false` (known from the floor state) means that there is no such PC, so the browser prints at once.
 */
export function useKotReprint(printKot: (kot: KotPrintData) => void, live?: boolean) {
  // The key of a reprint that got no answer: pressing print again repeats it instead of making another slip.
  const unanswered = useRef<Record<string, string>>({});
  return useCallback(async (kotId: number, slip: KotPrintData, kitchenId?: number | null) => {
    const items = slip.items ?? [];
    if (items.length === 0) {
      toast.error("No kitchen items to print (direct-service items only)");
      return;
    }
    if (live === false) {
      printKot(slip);
      return;
    }
    const what = `${kotId}/${kitchenId ?? ""}`;
    let answer;
    try {
      answer = (await reprintKot(kotId, (unanswered.current[what] ??= newKey()), kitchenId)).data?.data;
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      if (err?.response?.status < 500) delete unanswered.current[what]; // refused, so nothing was printed
      toast.error(typeof detail === "string" ? detail : "Not printed. Check the connection and press print again.");
      return;
    }
    delete unanswered.current[what];
    const left = leftForBrowser(items, answer);
    if (left.length < items.length) toast.success("Sent to the kitchen printer");
    if (left.length > 0) printKot({ ...slip, items: left });
  }, [printKot, live]);
}
