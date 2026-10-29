import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";

const config: VoucherPageConfig = {
  voucherType: "payment",
  breadcrumbType: "payment",
  title: "Payment Voucher",
  subtitle: "To manage all Payment Vouchers",
  defaultSeries: "PAYMENT",
  seriesOptions: ["PAYMENT", "CONTRA", "JOURNAL"],
  initialRowType: "Debit",
  grandTotalSource: "debit",
};

export default function PaymentPage() {
  return <VoucherPage config={config} />;
}
