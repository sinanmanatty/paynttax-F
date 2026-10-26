import { useMemo, useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import NoteVoucherHistory from "../../components/Accounting/NoteVoucherHistory";
import { createDebitNote, getNextVoucherNo } from "../../services/inventory/debitNoteService";
import { getAllPurchaseReturns } from "../../services/inventory/purchaseReturnService";

const baseConfig: VoucherPageConfig = {
  voucherType: "debit_note",
  breadcrumbType: "debit_note",
  title: "Debit Note",
  subtitle: "To manage all Debit Notes",
  defaultSeries: "DN-Series",
  seriesOptions: ["DN-Series"],
  initialRowType: "Debit",
  grandTotalSource: "debit",
  moduleTabs: "inventory",
  nextVoucherNoFn: () =>
    getNextVoucherNo().then((res) => res.data?.data?.voucher_no ?? ""),
  saveFn: (payload) =>
    createDebitNote({
      ...payload,
      source_type: payload.source_type === "purchase_return" ? "purchase_return" : undefined,
    }),
  returnLinking: {
    sourceType: "purchase_return",
    fetchReturns: getAllPurchaseReturns,
  },
};

export default function DebitNotePage() {
  // History list sits under the form; refreshed after each save so a new
  // note can be reprinted immediately.
  const [refreshKey, setRefreshKey] = useState(0);
  const config = useMemo<VoucherPageConfig>(
    () => ({
      ...baseConfig,
      onSaved: () => setRefreshKey((key) => key + 1),
      afterForm: <NoteVoucherHistory kind="debit" refreshKey={refreshKey} />,
    }),
    [refreshKey],
  );
  return <VoucherPage config={config} />;
}
