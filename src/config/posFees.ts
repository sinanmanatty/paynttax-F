// Packaging / Delivery charge rates for RestaurantCafePOS.tsx's mode
// switcher (Takeaway/Delivery auto-add Packaging Fee, Delivery also adds
// Delivery Fee -- see OrderModeModal.tsx's onConfirm handlers).
//
// PLACEHOLDER: there's no POS Settings screen yet for an admin to edit
// these per-tenant (unlike, say, Print Settings -- see
// Print-Settings-Audit.md -- which does have one). Flat constants for now,
// same currency as everywhere else in POS (INR, no tax). When a real
// settings surface exists, replace this file's exports with a fetch from
// it instead of hand-editing the numbers here.
export const PACKAGING_FEE_RATE = 15;
export const DELIVERY_FEE_RATE = 40;
