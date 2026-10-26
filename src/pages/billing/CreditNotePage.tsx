import { useMemo, useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import NoteVoucherHistory from "../../components/Accounting/NoteVoucherHistory";
import { createCreditNote, getNextVoucherNo } from "../../services/billing/creditNoteService";
import { getAllSalesReturns } from "../../services/billing/salesReturnService";

const baseConfig: VoucherPageConfig = {
  voucherType: "credit_note",
  breadcrumbType: "credit_note",
  title: "Credit Note",
  subtitle: "To manage all Credit Notes",
  defaultSeries: "CN-Series",
  seriesOptions: ["CN-Series"],
  initialRowType: "Credit",
  grandTotalSource: "credit",
  moduleTabs: "billing",
  nextVoucherNoFn: () =>
    getNextVoucherNo().then((res) => res.data?.data?.voucher_no ?? ""),
  saveFn: (payload) =>
    createCreditNote({
      ...payload,
      source_type: payload.source_type === "sales_return" ? "sales_return" : undefined,
    }),
  returnLinking: {
    sourceType: "sales_return",
    fetchReturns: getAllSalesReturns,
  },
};

export default function CreditNotePage() {
  // History list sits under the form; refreshed after each save so a new
  // note can be reprinted immediately.
  const [refreshKey, setRefreshKey] = useState(0);
  const config = useMemo<VoucherPageConfig>(
    () => ({
      ...baseConfig,
      onSaved: () => setRefreshKey((key) => key + 1),
      afterForm: <NoteVoucherHistory kind="credit" refreshKey={refreshKey} />,
    }),
    [refreshKey],
  );
  return <VoucherPage config={config} />;
}
