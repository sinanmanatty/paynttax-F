import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";

const config: VoucherPageConfig = {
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
  return <VoucherPage config={config} />;
}
