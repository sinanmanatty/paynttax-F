import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, CircleDollarSign, CreditCard, Download, Plus, Save } from "lucide-react";

import {
  DiscountModal,
  AdditionalChargeModal,
  NarrationModal,
  PaymentModeModal,
} from "../POS/modals";
import type { PaymentEntry } from "./MultiplePaymentModal";
import {
  createInvoice,
  getNextInvoiceNo,
  type InvoiceCreate,
} from "../../services/billing/invoiceService";
import { getProductById } from "../../services/creations/productService";

type Props = {
  total: number;
  customerName?: string;
  customer?: any;
  employee?: any;
  salesInfo?: {
    date?: string;
    series?: string;
    salesLedger?: string;
    pricelist?: string;
    stockLocation?: string;
    storeLocation?: string;
  };
  cart?: any[];
  onBack: () => void;
  onSaved?: () => void;
};

type SinglePaymentMode = "Cash" | "Credit";

const normalizeSinglePaymentMode = (mode: string): SinglePaymentMode =>
  mode.trim().toLowerCase() === "credit" ? "Credit" : "Cash";

const round4 = (value: number) => Math.round((value + Number.EPSILON) * 10000) / 10000;

const calculateCartTotals = (cart: any[], discountAmount: number, adjustmentAmount: number) => {
  const rows = cart.map((item) => {
    const qty = Number(item.qty || 0);
    const rate = Number(item.price || item.rate || 0);
    const discountPct = Number(item.discount_pct || 0);
    const taxPct = Number(item.tax_pct || 0);
    const amount = round4(qty * rate);
    const discountAmt = round4((amount * discountPct) / 100);
    const net = round4(amount - discountAmt);
    const taxAmt = round4((net * taxPct) / 100);

    return {
      amount,
      net,
      taxAmt,
      total: round4(net + taxAmt),
    };
  });

  const subTotal = round4(rows.reduce((sum, row) => sum + row.net, 0));
  const taxAmount = round4(rows.reduce((sum, row) => sum + row.taxAmt, 0));
  const lineTotal = round4(rows.reduce((sum, row) => sum + row.total, 0));
  const grandTotal = round4(lineTotal - discountAmount + adjustmentAmount);

  return { subTotal, taxAmount, grandTotal };
};

export default function POSPaymentPage({
  total,
  customerName = "Cash Sale",
  customer,
  employee,
  salesInfo,
  cart = [],
  onBack,
  onSaved,
}: Props) {
  const [discount, setDiscount] = useState({
    percent: 0,
    amount: 0,
  });
  const [charges, setCharges] = useState<any[]>([]);
  const [narration, setNarration] = useState("");
  const [multiMode, setMultiMode] = useState(false);
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<SinglePaymentMode>("Cash");
  const [payments, setPayments] = useState<PaymentEntry[]>([
    {
      id: 1,
      mode: "Cash",
      amount: 0,
    },
  ]);
  const [invoiceNo, setInvoiceNo] = useState("2");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [showDiscount, setShowDiscount] = useState(false);
  const [showCharges, setShowCharges] = useState(false);
  const [showNarration, setShowNarration] = useState(false);
  const [showPaymentMode, setShowPaymentMode] = useState(false);

  const adjustmentTotal = useMemo(() => {
    return charges.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  }, [charges]);

  const cartTotals = useMemo(
    () => calculateCartTotals(cart, Number(discount.amount || 0), adjustmentTotal),
    [adjustmentTotal, cart, discount.amount],
  );
  const taxableSubTotal = cart.length ? cartTotals.subTotal : total;
  const taxAmount = cart.length ? cartTotals.taxAmount : 0;
  const grandTotal = cart.length
    ? cartTotals.grandTotal
    : total - discount.amount + adjustmentTotal;
  const paidTotal = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const balance = Math.max(paidTotal - grandTotal, 0);
  const invoiceDate = salesInfo?.date || new Date().toISOString().slice(0, 10);
  const displayDate = invoiceDate.split("-").reverse().join("-");

  useEffect(() => {
    getNextInvoiceNo()
      .then((response) => {
        const nextNo = response?.data?.data?.invoice_no;
        if (nextNo) setInvoiceNo(String(nextNo));
      })
      .catch(() => setInvoiceNo("2"));
  }, []);

  useEffect(() => {
    if (!multiMode && selectedPaymentMode === "Credit") {
      setPayments([{ id: 1, mode: "Credit", amount: Number(grandTotal.toFixed(2)) }]);
    }
  }, [grandTotal, multiMode, selectedPaymentMode]);

  const buildPaymentSplits = () => {
    const roundedGrandTotal = Number(grandTotal.toFixed(2));
    const validPayments = payments
      .filter((payment) => Number(payment.amount || 0) > 0)
      .map((payment) => ({
        mode: payment.mode,
        amount: Number(Number(payment.amount || 0).toFixed(2)),
      }));

    if (multiMode) {
      const splitTotal = validPayments.reduce((sum, payment) => sum + payment.amount, 0);
      if (Math.abs(splitTotal - roundedGrandTotal) > 0.01) {
        throw new Error("Multiple payment total must match the grand total.");
      }
      return validPayments;
    }

    if (selectedPaymentMode === "Cash" && paidTotal <= 0 && roundedGrandTotal > 0) {
      throw new Error("Enter the cash tendered amount before saving.");
    }

    if (selectedPaymentMode === "Cash" && paidTotal + 0.01 < roundedGrandTotal) {
      throw new Error("Cash tendered is less than the grand total.");
    }

    return roundedGrandTotal > 0
      ? [{
          mode: selectedPaymentMode,
          amount: selectedPaymentMode === "Cash"
            ? Number(Math.min(paidTotal, roundedGrandTotal).toFixed(2))
            : roundedGrandTotal,
        }]
      : [];
  };

  const selectSinglePaymentMode = (mode: SinglePaymentMode) => {
    setMultiMode(false);
    setSelectedPaymentMode(mode);
    setPayments([
      {
        id: 1,
        mode,
        amount: mode === "Credit" ? Number(grandTotal.toFixed(2)) : 0,
      },
    ]);
  };

  const handleMultiplePaymentsDone = (nextPayments: PaymentEntry[]) => {
    const validPayments = nextPayments.filter((payment) => Number(payment.amount || 0) > 0);

    if (validPayments.length <= 1) {
      const mode = normalizeSinglePaymentMode(validPayments[0]?.mode || selectedPaymentMode);
      selectSinglePaymentMode(mode);
      return;
    }

    setMultiMode(true);
    setPayments(validPayments);
  };

  const buildPayload = (): InvoiceCreate => ({
    customer_id: customer?.id && Number(customer.id) > 0 ? Number(customer.id) : undefined,
    customer_name:
      customer?.name ??
      customer?.customer_name ??
      customer?.ledger_name ??
      customerName,
    trn_no: customer?.trn_no ?? customer?.trn ?? undefined,
    phone: customer?.phone ?? customer?.mobile ?? customer?.phone_number ?? undefined,
    email: customer?.email ?? undefined,
    employee_id: employee?.id ? Number(employee.id) : undefined,
    invoice_date: invoiceDate,
    series: salesInfo?.series || "BL-SALE",
    sales_ledger: salesInfo?.salesLedger || "SALE",
    pricelist: salesInfo?.pricelist || "Default",
    stock_location: salesInfo?.stockLocation,
    store_location: salesInfo?.storeLocation,
    currency: "INR",
    tax_mode: "exclusive",
    payment_method: multiMode ? "MULTIPLE" : selectedPaymentMode,
    payments: buildPaymentSplits(),
    discount_amount: Number(discount.amount || 0),
    adjustment_amount: Number(adjustmentTotal || 0),
    narration,
    items: cart.map((item) => ({
      product_id: item.id ? Number(item.id) : undefined,
      product_name: item.product_name || item.name || "Item",
      product_code: item.product_code || item.code || "",
      qty: Number(item.qty || 0),
      unit: item.unit || "Nos",
      rate: Number(item.price || item.rate || 0),
      discount_pct: Number(item.discount_pct || 0),
      tax_pct: Number(item.tax_pct || 0),
    })),
  });

  const handleSave = async (printAfterSave = false) => {
    setSaveError("");

    if (cart.length === 0) {
      setSaveError("Add at least one item before saving.");
      return;
    }

    try {
      setIsSaving(true);
      const missingProduct = await findMissingCartProduct(cart);
      if (missingProduct) {
        throw new Error(
          `${missingProduct.product_name || missingProduct.name || "Selected item"} no longer exists. Remove it and add the item again.`,
        );
      }
      await createInvoice(buildPayload());
      if (printAfterSave) window.print();
      onSaved?.();
    } catch (error: any) {
      const message =
        error?.response?.data?.detail ||
        error?.message ||
        "Could not save the POS invoice.";
      setSaveError(String(message));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-[#eef2f6] p-5">
      <div className="h-[calc(100vh-40px)] w-full">
        <section className="flex min-h-[calc(100vh-40px)] flex-col rounded-md bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.2)]">
          <button
            type="button"
            onClick={onBack}
            className="mb-4 flex h-7 w-9 items-center justify-center rounded-lg bg-[#0146AD] text-white transition hover:bg-[#003f98]"
            aria-label="Back to POS"
          >
            <ArrowLeft size={20} strokeWidth={3} />
          </button>

          <InfoPanel
            date={displayDate}
            customerName={customerName}
            invoiceNo={invoiceNo}
            billSeries={salesInfo?.series || "BL-SALE"}
            employee={employee?.name || employee?.employee_name || "Default"}
          />

          <SummaryPanel
            total={taxableSubTotal}
            discount={discount}
            adjustmentTotal={adjustmentTotal}
            taxAmount={taxAmount}
            grandTotal={grandTotal}
            onDiscountClick={() => setShowDiscount(true)}
            onAdjustmentClick={() => setShowCharges(true)}
          />

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowNarration(true)}
              className="inline-flex h-9 w-[110px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
            >
              <Plus size={16} strokeWidth={3} />
              Narration
            </button>
          </div>

          <div className="mt-6 flex flex-1 flex-col">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#263955]">Payment Mode:</h2>

              <button
                type="button"
                onClick={() => {
                  setMultiMode(true);
                  setShowPaymentMode(true);
                }}
                className="inline-flex h-9 w-[160px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
              >
                <Plus size={16} strokeWidth={3} />
                {multiMode ? "Edit Multiple" : "Multiple Mode ON"}
              </button>
            </div>

            <div className="mt-6 flex flex-1 items-end justify-between gap-6">
              <div className="min-w-[565px]">
                <div className="mb-2.5 flex gap-3">
                  <PaymentModeTile
                    label="CASH"
                    active={!multiMode && selectedPaymentMode === "Cash"}
                    disabled={multiMode}
                    icon={<CircleDollarSign size={20} />}
                    onClick={() => selectSinglePaymentMode("Cash")}
                  />
                  <PaymentModeTile
                    label="CREDIT"
                    active={!multiMode && selectedPaymentMode === "Credit"}
                    disabled={multiMode}
                    icon={<CreditCard size={20} />}
                    onClick={() => selectSinglePaymentMode("Credit")}
                  />
                </div>

                {multiMode ? (
                  <div className="grid grid-cols-2 gap-3.5">
                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Paid Amount
                      </span>
                      <input
                        readOnly
                        value={paidTotal.toFixed(2)}
                        className="h-[53px] w-full rounded-md border border-slate-300 px-3.5 text-base font-bold text-slate-900 outline-none"
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Balance
                      </span>
                      <input
                        readOnly
                        value={(grandTotal - paidTotal).toFixed(2)}
                        className="h-[53px] w-full rounded-md border border-slate-400 px-3.5 text-base font-bold text-slate-400 outline-none"
                      />
                    </label>
                  </div>
                ) : selectedPaymentMode === "Cash" ? (
                  <div className="grid grid-cols-2 gap-3.5">
                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Cash Tendered
                      </span>
                      <input
                        type="number"
                        value={paidTotal.toFixed(2)}
                        onChange={(event) =>
                          setPayments([
                            {
                              id: 1,
                              mode: "Cash",
                              amount: Number(event.target.value) || 0,
                            },
                          ])
                        }
                        className="h-[53px] w-full rounded-md border border-slate-300 px-3.5 text-base font-bold text-slate-900 outline-none focus:border-[#0146AD]"
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Balance Cash
                      </span>
                      <input
                        readOnly
                        value={balance.toFixed(2)}
                        className="h-[53px] w-full rounded-md border border-slate-400 px-3.5 text-base font-bold text-slate-400 outline-none"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3.5">
                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Credit Amount
                      </span>
                      <input
                        readOnly
                        value={grandTotal.toFixed(2)}
                        className="h-[53px] w-full rounded-md border border-slate-300 px-3.5 text-base font-bold text-slate-900 outline-none"
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Balance Cash
                      </span>
                      <input
                        readOnly
                        value="0.00"
                        className="h-[53px] w-full rounded-md border border-slate-400 px-3.5 text-base font-bold text-slate-400 outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 pb-1">
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={isSaving}
                  className="inline-flex h-[45px] w-[90px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
                >
                  <Save size={18} />
                  {isSaving ? "Saving" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={isSaving}
                  className="inline-flex h-[45px] w-[132px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
                >
                  <Download size={19} />
                  Save & Print
                </button>
              </div>
            </div>

            {saveError && (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">
                {saveError}
              </div>
            )}
          </div>
        </section>
      </div>

      <DiscountModal
        open={showDiscount}
        onClose={() => setShowDiscount(false)}
        onDone={(pct, amt) =>
          setDiscount({
            percent: pct,
            amount: amt,
          })
        }
        subTotal={taxableSubTotal}
      />

      <AdditionalChargeModal
        open={showCharges}
        onClose={() => setShowCharges(false)}
        onDone={setCharges}
      />

      <NarrationModal
        open={showNarration}
        onClose={() => setShowNarration(false)}
        onDone={setNarration}
        initialValue={narration}
      />

      <PaymentModeModal
        open={showPaymentMode}
        onClose={() => setShowPaymentMode(false)}
        onDone={handleMultiplePaymentsDone}
        saleTotal={grandTotal}
        initialPayments={multiMode ? payments : []}
      />
    </div>
  );
}

async function findMissingCartProduct(cart: any[]) {
  for (const item of cart) {
    const productId = item.id ?? item.product_id;
    if (!productId) continue;

    try {
      await getProductById(Number(productId));
    } catch {
      return item;
    }
  }

  return null;
}

function PaymentModeTile({
  label,
  icon,
  active,
  disabled,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex h-[66px] w-[78px] flex-col items-center justify-center rounded-lg border text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
        active
          ? "border-slate-900 bg-[#0146AD]"
          : "border-[#0146AD] bg-white text-[#0146AD] hover:bg-blue-50"
      }`}
    >
      {icon}
      <span className="mt-1 text-[10px] font-bold">{label}</span>
    </button>
  );
}

function InfoPanel({
  date,
  customerName,
  invoiceNo,
  billSeries,
  employee,
}: {
  date: string;
  customerName: string;
  invoiceNo: string;
  billSeries: string;
  employee: string;
}) {
  return (
    <div className="rounded-lg border border-[#0146AD] px-4 py-2 text-[15px] text-[#263955]">
      <div className="grid grid-cols-2 gap-16">
        <div className="space-y-0.5">
          <InfoRow label="Date" value={date} />
          <InfoRow label="Customer Name" value={customerName} />
          <InfoRow label="Currency" value="INR" />
        </div>
        <div className="space-y-0.5">
          <InfoRow label="Invoice No" value={invoiceNo} />
          <InfoRow label="Bill Series" value={billSeries} />
          <InfoRow label="Employee" value={employee} />
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[176px_1fr]">
      <span>{label}</span>
      <span>: {value}</span>
    </div>
  );
}

function SummaryPanel({
  total,
  discount,
  adjustmentTotal,
  taxAmount,
  grandTotal,
  onDiscountClick,
  onAdjustmentClick,
}: {
  total: number;
  discount: { percent: number; amount: number };
  adjustmentTotal: number;
  taxAmount: number;
  grandTotal: number;
  onDiscountClick: () => void;
  onAdjustmentClick: () => void;
}) {
  return (
    <div className="mt-6 rounded-lg border border-[#0146AD] px-4 py-3 text-sm text-[#263955]">
      <SummaryRow label="Sub Total:" value={total} bold />
      <SummaryActionRow
        label={`Discount: ${discount.percent.toFixed(2)} %`}
        value={discount.amount}
        onClick={onDiscountClick}
      />
      <SummaryActionRow
        label="Adjustments:"
        value={adjustmentTotal}
        onClick={onAdjustmentClick}
      />
      <SummaryRow label="Sub Total before TAX:" value={total - discount.amount + adjustmentTotal} />
      <SummaryRow label="Total TAX:" value={taxAmount} />
      <SummaryRow label="Grand Total:" value={grandTotal} bold />
    </div>
  );
}

function SummaryRow({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: number;
  bold?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between py-[3px] ${bold ? "font-bold" : "font-semibold"}`}>
      <span>{label}</span>
      <span>INR {value.toFixed(2)}</span>
    </div>
  );
}

function SummaryActionRow({
  label,
  value,
  onClick,
}: {
  label: string;
  value: number;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center justify-between py-[3px] font-semibold">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClick}
          className="flex h-6 w-[68px] items-center justify-center rounded-md bg-[#0146AD] text-white"
        >
          <Plus size={16} strokeWidth={3} />
        </button>
        <span>{label}</span>
      </div>
      <span>INR {value.toFixed(2)}</span>
    </div>
  );
}
