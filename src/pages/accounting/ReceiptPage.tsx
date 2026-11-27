import { useState } from "react";
import VoucherPage, { type VoucherPageConfig } from "../../components/Accounting/VoucherPage";
import BillWiseSettlementDrawer from "../../components/Accounting/BillWiseSettlementDrawer";

const baseConfig: VoucherPageConfig = {
  voucherType: "receipt",
  breadcrumbType: "receipt",
  title: "Receipt Voucher",
  subtitle: "To manage all Receipt Vouchers",
  defaultSeries: "RECEIPT",
  seriesOptions: ["RECEIPT", "CONTRA", "JOURNAL"],
  initialRowType: "Credit",
  grandTotalSource: "credit",
  reportRoute: "/report/receipt-report",
};

export default function ReceiptPage() {
  const [settleOpen, setSettleOpen] = useState(false);

  return (
    <>
      <VoucherPage
        config={{
          ...baseConfig,
          headerAction: (
            <button
              type="button"
              onClick={() => setSettleOpen(true)}
              className="rounded-md border border-[#0146AD] bg-white px-4 py-2 text-sm font-semibold text-[#0146AD] hover:bg-blue-50"
            >
              Settle Customer Invoice
            </button>
          ),
        }}
      />
      <BillWiseSettlementDrawer
        open={settleOpen}
        mode="customer"
        onClose={() => setSettleOpen(false)}
      />
    </>
  );
}
