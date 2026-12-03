import { useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import BillWiseSettlementDrawer from "../../components/Accounting/BillWiseSettlementDrawer";
import { useAuthStore } from "../../store/authStore";

const baseConfig: VoucherPageConfig = {
  voucherType: "payment",
  breadcrumbType: "payment",
  title: "Payment Voucher",
  subtitle: "To manage all Payment Vouchers",
  defaultSeries: "PAYMENT",
  seriesOptions: ["PAYMENT", "CONTRA", "JOURNAL"],
  initialRowType: "Debit",
  grandTotalSource: "debit",
  reportRoute: "/report/payment-report",
};

export default function PaymentPage() {
  const [settleOpen, setSettleOpen] = useState(false);
  // Laundry shops have no purchases or suppliers (the supplier list is refused for them), so there
  // is no supplier bill to settle. Other categories are unchanged.
  const noSupplierBills = useAuthStore((s) => s.businessCategory) === "LAUNDRY";

  return (
    <>
      <VoucherPage
        config={{
          ...baseConfig,
          headerAction: noSupplierBills ? undefined : (
            <button
              type="button"
              onClick={() => setSettleOpen(true)}
              className="rounded-md border border-[#0146AD] bg-white px-4 py-2 text-sm font-semibold text-[#0146AD] hover:bg-blue-50"
            >
              Settle Supplier Bill
            </button>
          ),
        }}
      />
      <BillWiseSettlementDrawer
        open={settleOpen && !noSupplierBills}
        mode="supplier"
        onClose={() => setSettleOpen(false)}
      />
    </>
  );
}
