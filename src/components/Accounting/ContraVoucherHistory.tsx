import AccountingVoucherHistory from "./AccountingVoucherHistory";

/** Contra voucher history: Posted/Reversed status, reprinting, and confirmed cancellation. */
export default function ContraVoucherHistory({ refreshKey = 0 }: { refreshKey?: number }) {
  return <AccountingVoucherHistory voucherType="contra" refreshKey={refreshKey} />;
}
