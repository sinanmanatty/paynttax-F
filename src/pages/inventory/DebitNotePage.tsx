import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import { createDebitNote, getNextVoucherNo } from "../../services/inventory/debitNoteService";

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
    getNextVoucherNo().then((res) => res.data?.data?.voucher_no ?? 1),
  saveFn: (payload) => createDebitNote(payload),
};

export default function DebitNotePage() {
  return <VoucherPage config={config} />;
}
