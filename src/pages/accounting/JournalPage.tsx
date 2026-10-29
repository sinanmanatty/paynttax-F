import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";

const config: VoucherPageConfig = {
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
  return <VoucherPage config={config} />;
}
