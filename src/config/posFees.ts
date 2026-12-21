// Fallback Packaging / Delivery charge for RestaurantCafePOS.tsx's mode switcher (Takeaway/Delivery auto-add a
// Packaging Fee, Delivery also adds a Delivery Fee -- see OrderModeModal.tsx's onConfirm handlers).
//
// Zero on purpose: the real amounts come from the tenant's POS Settings (packaging_fee / delivery_fee). A tenant
// that has not configured them must never be billed an invented amount, and these fallbacks carry no tax and no
// revenue ledger, so they are not a safe default for a real bill.
export const PACKAGING_FEE_RATE = 0;
export const DELIVERY_FEE_RATE = 0;
