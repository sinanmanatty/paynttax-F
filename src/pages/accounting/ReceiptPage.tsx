import { useMemo, useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import AccountingVoucherHistory from "../../components/Accounting/AccountingVoucherHistory";

const baseConfig: VoucherPageConfig = {
  voucherType: "receipt",
  breadcrumbType: "receipt",
  title: "Receipt Voucher",
  subtitle: "To manage all Receipt Vouchers",
  defaultSeries: "RECEIPT",
  seriesOptions: ["RECEIPT", "CONTRA", "JOURNAL"],
  initialRowType: "Credit",
  grandTotalSource: "credit",
};

export default function ReceiptPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const config = useMemo<VoucherPageConfig>(
    () => ({
      ...baseConfig,
      onSaved: () => setRefreshKey((k) => k + 1),
      afterForm: <AccountingVoucherHistory voucherType="receipt" refreshKey={refreshKey} />,
    }),
    [refreshKey],
  );
  return <VoucherPage config={config} />;
}
