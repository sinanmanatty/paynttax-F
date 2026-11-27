import { Printer, X } from "lucide-react";
import { formatMoney, type SubscriptionPayment } from "../../services/subscriptionService";
import {
  buildSubscriptionReceiptView,
  printSubscriptionReceipt,
  type ReceiptBuyerInfo,
} from "../../utils/subscriptionReceipt";

type Props = {
  payment: SubscriptionPayment;
  buyer?: ReceiptBuyerInfo | null;
  fallbackSellerName?: string | null;
  onClose: () => void;
};

export default function SubscriptionReceiptModal({
  payment,
  buyer,
  fallbackSellerName,
  onClose,
}: Props) {
  const view = buildSubscriptionReceiptView({ payment, buyer, fallbackSellerName });

  const handlePrintPdf = () => {
    printSubscriptionReceipt({ payment, buyer, fallbackSellerName });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-receipt-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Modal Toolbar */}
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3.5">
          <div>
            <h2 id="sub-receipt-title" className="text-base font-bold text-gray-900">
              {view.title}
            </h2>
            <p className="text-xs text-gray-500">
              {view.receiptNo} · {payment.reference}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="flex items-center gap-1.5 rounded-lg bg-[#0146AD] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print / Save PDF
            </button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Document Preview */}
        <div className="overflow-y-auto bg-slate-50 p-5">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs text-sm text-gray-800">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0146AD] pb-4">
              <div>
                <p className="text-lg font-bold text-[#0146AD]">{view.sellerName}</p>
                {payment.seller_tax_number && (
                  <p className="text-xs text-gray-500">Tax ID: {payment.seller_tax_number}</p>
                )}
              </div>
              <div className="text-right">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    payment.voided
                      ? "bg-red-100 text-red-800 ring-1 ring-red-200"
                      : "bg-green-100 text-green-800 ring-1 ring-green-200"
                  }`}
                >
                  {payment.voided ? "Voided" : "Paid"}
                </span>
                <p className="mt-1.5 text-xs text-gray-500">
                  Receipt No: <strong className="text-gray-900">{view.receiptNo}</strong>
                </p>
                <p className="text-xs text-gray-500">
                  Paid On: <strong className="text-gray-900">{view.paidDate}</strong>
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Billed To</p>
                <p className="mt-1 font-semibold text-gray-900">{view.buyerName}</p>
                {view.buyerAddress && <p className="text-xs text-gray-600">{view.buyerAddress}</p>}
                {buyer?.tax_number && <p className="text-xs text-gray-600">Tax ID: {buyer.tax_number}</p>}
                {buyer?.email && <p className="text-xs text-gray-600">{buyer.email}</p>}
                {buyer?.phone && <p className="text-xs text-gray-600">{buyer.phone}</p>}
              </div>

              <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Payment Details</p>
                <p className="mt-1 text-xs text-gray-600">
                  Reference: <strong className="font-mono text-gray-900">{payment.reference}</strong>
                </p>
                <p className="text-xs text-gray-600">
                  Method: <strong className="text-gray-900">{view.methodLabel}</strong>
                </p>
                <p className="text-xs text-gray-600">
                  Currency: <strong className="text-gray-900">{payment.currency}</strong>
                </p>
                {payment.recorded_by_name && (
                  <p className="text-xs text-gray-600">Processed by: {payment.recorded_by_name}</p>
                )}
              </div>
            </div>

            <div className="mt-5 overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Description</th>
                    <th className="px-4 py-2.5 font-semibold">Period</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Qty</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{payment.plan_name} Subscription</p>
                      <p className="text-xs capitalize text-gray-500">{payment.billing_interval} billing</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600">{view.periodRange}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-gray-600">
                      {payment.periods} × {payment.billing_interval}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-gray-900 tabular-nums">
                      {formatMoney(payment.amount, payment.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <dl className="w-full max-w-xs space-y-1.5 text-xs">
                {view.hasDiscount && (
                  <>
                    <div className="flex justify-between text-gray-600">
                      <dt>List Price</dt>
                      <dd className="tabular-nums">{formatMoney(payment.list_amount, payment.currency)}</dd>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <dt>{view.discountLabel}</dt>
                      <dd className="tabular-nums">- {formatMoney(view.discountAmount, payment.currency)}</dd>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-gray-600">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums">{formatMoney(payment.amount, payment.currency)}</dd>
                </div>
                {view.hasTax && (
                  <div className="flex justify-between text-gray-600">
                    <dt>{view.taxText}</dt>
                    <dd className="tabular-nums">{formatMoney(payment.tax_amount, payment.currency)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-gray-300 pt-2 text-sm font-bold text-gray-900">
                  <dt>Total Paid</dt>
                  <dd className="tabular-nums">{formatMoney(payment.total_amount, payment.currency)}</dd>
                </div>
              </dl>
            </div>

            {payment.note && (
              <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-600">
                <strong>Note:</strong> {payment.note}
              </div>
            )}

            {payment.voided && payment.void_reason && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <strong>Void Reason:</strong> {payment.void_reason}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
