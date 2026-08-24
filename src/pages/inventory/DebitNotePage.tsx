import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import { createDebitNote, getNextVoucherNo } from "../../services/inventory/debitNoteService";
import { getAllPurchaseReturns } from "../../services/inventory/purchaseReturnService";

const config: VoucherPageConfig = {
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
  saveFn: (payload) => createDebitNote(payload),
  returnLinking: {
    sourceType: "purchase_return",
    fetchReturns: getAllPurchaseReturns,
  },
};

export default function DebitNotePage() {
  return <VoucherPage config={config} />;
}
