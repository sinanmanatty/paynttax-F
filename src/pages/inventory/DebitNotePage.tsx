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
  moduleTabs: "accounting",
  reportRoute: "/report/debit-note-report",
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
  return <VoucherPage config={config} />;
}
