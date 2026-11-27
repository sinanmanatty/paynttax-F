import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import { createCreditNote, getNextVoucherNo } from "../../services/billing/creditNoteService";
import { getAllSalesReturns } from "../../services/billing/salesReturnService";

const config: VoucherPageConfig = {
  voucherType: "credit_note",
  breadcrumbType: "credit_note",
  title: "Credit Note",
  subtitle: "To manage all Credit Notes",
  defaultSeries: "CN-Series",
  seriesOptions: ["CN-Series"],
  initialRowType: "Credit",
  grandTotalSource: "credit",
  moduleTabs: "accounting",
  reportRoute: "/report/credit-note-report",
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
  return <VoucherPage config={config} />;
}
