// A KOT round may only be sent when it carries something for the kitchen
// ledger: an unsent product, open item or combo. Packaging / delivery /
// manual additional-charge lines (isFeeLine) are order-level charges, never
// KOT content -- they stay in the cart and on the bill, but on their own they
// must not enable "Send to KOT" or reach the API.
export type EligibilityLine = { sentToKot?: boolean; isFeeLine?: boolean };

// Unsent product / open-item / combo lines. Fee lines never count. Kitchen and
// direct-service products both count: the line itself is what is pending.
export function countUnsentKitchenLines(cart: EligibilityLine[]): number {
  return cart.filter((l) => !l.sentToKot && !l.isFeeLine).length;
}

export function hasSendableUnsentLines(cart: EligibilityLine[]): boolean {
  return countUnsentKitchenLines(cart) > 0;
}
