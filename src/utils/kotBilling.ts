// Shared billability logic for a KOT (Kitchen Order Ticket) — used by every
// screen that needs to know whether an existing KOT can still be billed:
// the POS billing picker (KotBillingPickerModal.tsx, POSPaymentPage.tsx,
// pages/billing/pos.tsx) and the KOT list's merge-candidate picker
// (pages/billing/kot-masters/KotListPage.tsx).
//
// Mirrors the backend exactly (repository/billing/KotRepository.py —
// assert_kots_billable / get_billable_kots_by_customer /
// get_kot_billing_state). A KOT is billable when:
//   - the kitchen has finished it       (status === "completed")
//   - it hasn't been cancelled          (is_cancelled === false)
//   - it hasn't been merged away        (merged_into_kot_id === null)
//   - it isn't already fully billed     (billing_state !== "fully_billed")
//
// Before the 2026-08 KOT status collapse, this was a hardcoded array of
// billable status strings —
//   const KOT_BILLABLE_STATUSES = ["ready", "served", "partially_billed"];
// — hand-copied between POSPaymentPage.tsx and pages/billing/pos.tsx with a
// code comment warning to keep the two in sync. KOT.status is now only ever
// "pending" or "completed" (see models/billing/KotModel.py on the backend),
// so that encoding doesn't exist anymore — this is the single shared
// replacement both files (and anywhere else that needs the same check) call
// instead of re-deriving it locally.

export type KotBillingState = "not_billed" | "partially_billed" | "fully_billed";

/** The subset of a KOT's fields this check needs — any KOT-shaped object
 * from any of the callers' local row/type definitions satisfies this. */
export interface KotBillabilityFields {
  status?: string | null;
  is_cancelled?: boolean | null;
  merged_into_kot_id?: number | null;
  billing_state?: KotBillingState | string | null;
}

export function isKotBillable(kot: KotBillabilityFields | null | undefined): boolean {
  if (!kot) return false;
  if (kot.is_cancelled) return false;
  if (kot.merged_into_kot_id != null) return false;
  if (String(kot.status || "").toLowerCase() !== "completed") return false;
  return kot.billing_state !== "fully_billed";
}
