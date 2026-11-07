// Retail POS saved-invoice browse mode: keeps the cashier's in-progress sale
// aside while a saved invoice is mirrored into the cart (search, Previous /
// Next, dropdown pick), and hands it back when browsing ends (New Sale, Next
// past the newest invoice).
//
// Without this, loading a saved invoice overwrote the cart and exiting reset
// it to empty, silently discarding an unfinished sale. Purely client state:
// nothing here saves, holds, posts or prints anything.

export type ActiveSaleSnapshot<Item = any, SalesInfo = any> = {
  cart: Item[];
  customer: any;
  employee: any;
  salesInfo: SalesInfo;
  declinedOfferCampaignIds: number[];
  selectedBundleIds: number[];
};

export type BrowseStash<Item = any, SalesInfo = any> = {
  /**
   * Called when a saved invoice has loaded. Captures the active sale only on
   * the first load of a browse session; moving between saved invoices never
   * replaces it with a saved invoice's mirrored cart. Returns true when the
   * active sale was captured now.
   */
  enter: (current: ActiveSaleSnapshot<Item, SalesInfo>) => boolean;
  /** Ends the browse session and returns the captured sale (null if none). */
  exit: () => ActiveSaleSnapshot<Item, SalesInfo> | null;
  /** True while a browse session holds an active sale aside. */
  isActive: () => boolean;
};

const copy = <Item, SalesInfo>(s: ActiveSaleSnapshot<Item, SalesInfo>): ActiveSaleSnapshot<Item, SalesInfo> => ({
  cart: [...s.cart],
  customer: s.customer,
  employee: s.employee,
  salesInfo: s.salesInfo && typeof s.salesInfo === "object" ? { ...s.salesInfo } : s.salesInfo,
  declinedOfferCampaignIds: [...s.declinedOfferCampaignIds],
  selectedBundleIds: [...s.selectedBundleIds],
});

export function createBrowseStash<Item = any, SalesInfo = any>(): BrowseStash<Item, SalesInfo> {
  let saved: ActiveSaleSnapshot<Item, SalesInfo> | null = null;
  return {
    enter(current) {
      if (saved !== null) return false;
      saved = copy(current);
      return true;
    },
    exit() {
      const out = saved;
      saved = null;
      return out;
    },
    isActive: () => saved !== null,
  };
}

/**
 * Grand total shown while a saved invoice is browsed: the SAVED grand_total (header discount,
 * signed adjustment, margin tax and bundle prices included), never a re-calculation from the
 * mirrored cart. Outside browse mode the live cart total is returned unchanged.
 */
export function browsedInvoiceTotal(saved: { grand_total?: number | string | null } | null | undefined, live: number): number {
  if (!saved || saved.grand_total == null || saved.grand_total === "") return live;
  const total = Number(saved.grand_total);
  return Number.isFinite(total) ? total : live;
}

export const BROWSE_READ_ONLY_MESSAGE =
  "Viewing a saved invoice is read-only. Click New Sale to return to the current sale.";

/**
 * Saved-invoice browse is strictly read-only: the cart mirrors a posted
 * invoice. Every cart / party edit path calls this first; it returns true
 * (and notifies once) when the edit must be refused.
 */
export function blockEditWhileBrowsing(stash: BrowseStash, notify: (message: string) => void): boolean {
  if (!stash.isActive()) return false;
  notify(BROWSE_READ_ONLY_MESSAGE);
  return true;
}
