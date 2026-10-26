import { useMemo, useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import AccountingVoucherHistory from "../../components/Accounting/AccountingVoucherHistory";

const baseConfig: VoucherPageConfig = {
  voucherType: "journal",
  breadcrumbType: "journal",
  title: "Journal",
  subtitle: "To manage all Journals",
  defaultSeries: "JOURNAL",
  seriesOptions: ["JOURNAL"],
  initialRowType: "Debit",
  grandTotalSource: "debit",
};

export default function JournalPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const config = useMemo<VoucherPageConfig>(
    () => ({
      ...baseConfig,
      onSaved: () => setRefreshKey((k) => k + 1),
      afterForm: <AccountingVoucherHistory voucherType="journal" refreshKey={refreshKey} />,
    }),
    [refreshKey],
  );
  return <VoucherPage config={config} />;
}
