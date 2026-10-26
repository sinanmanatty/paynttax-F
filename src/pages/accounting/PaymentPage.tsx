import { useMemo, useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import AccountingVoucherHistory from "../../components/Accounting/AccountingVoucherHistory";

const baseConfig: VoucherPageConfig = {
  voucherType: "payment",
  breadcrumbType: "payment",
  title: "Payment Voucher",
  subtitle: "To manage all Payment Vouchers",
  defaultSeries: "PAYMENT",
  seriesOptions: ["PAYMENT", "CONTRA", "JOURNAL"],
  initialRowType: "Debit",
  grandTotalSource: "debit",
};

export default function PaymentPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const config = useMemo<VoucherPageConfig>(
    () => ({
      ...baseConfig,
      onSaved: () => setRefreshKey((k) => k + 1),
      afterForm: <AccountingVoucherHistory voucherType="payment" refreshKey={refreshKey} />,
    }),
    [refreshKey],
  );
  return <VoucherPage config={config} />;
}
