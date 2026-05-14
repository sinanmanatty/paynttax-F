import { useMemo, useState } from "react";
import Layout from "../../components/layout/Layout";

import {
    DiscountModal,
    AdditionalChargeModal,
    NarrationModal,
    PaymentModeModal,
} from "../POS/modals";

type Props = {
    total: number;
    customerName?: string;
    onBack: () => void;
};

export default function POSPaymentPage({
    total,
    customerName = "Cash Sale",
    onBack,
}: Props) {

    // STATES
    const [discount, setDiscount] = useState({
        percent: 0,
        amount: 0,
    });

    const [charges, setCharges] = useState<any[]>([]);
    const [narration, setNarration] = useState("");

    const [multiMode, setMultiMode] = useState(false);

    const [payments, setPayments] = useState<any[]>([
        {
            mode: "Cash",
            amount: total,
        },
    ]);

    // MODALS
    const [showDiscount, setShowDiscount] = useState(false);
    const [showCharges, setShowCharges] = useState(false);
    const [showNarration, setShowNarration] = useState(false);
    const [showPaymentMode, setShowPaymentMode] = useState(false);
    const [showCashInput, setShowCashInput] = useState(false);

    // TOTALS
    const adjustmentTotal = useMemo(() => {
        return charges.reduce((sum, item) => sum + item.amount, 0);
    }, [charges]);

    const grandTotal =
        total - discount.amount + adjustmentTotal;

    const paidTotal = payments.reduce(
        (sum, p) => sum + p.amount,
        0
    );

    const balance = grandTotal - paidTotal;


    return (
        <Layout>
            <div className=" bg-gray-100 p-2 overflow-hidden flex flex-col">

                {/* TOP */}
                <div className="bg-white rounded-xl border border-[#abbaf6] p-3">

                    {/* BACK BUTTON */}
                    <button
                        onClick={onBack}
                        className="w-8  rounded bg-[#0146AD] text-white text-lg mb-2"
                    >
                        ←
                    </button>

                    {/* DETAILS */}
                    <div className="grid grid-cols-2 gap-24 text-[15px] text-[#22355B]">

                        {/* LEFT SIDE */}
                        <div className="space-y-1">

                            <div className="grid grid-cols-[180px_20px_1fr] items-center">
                                <span>Date</span>
                                <span>:</span>
                                <span>14-05-2026</span>
                            </div>

                            <div className="grid grid-cols-[180px_20px_1fr] items-center">
                                <span>Customer Name</span>
                                <span>:</span>
                                <span>{customerName}</span>
                            </div>

                            <div className="grid grid-cols-[180px_20px_1fr] items-center">
                                <span>Currency</span>
                                <span>:</span>
                                <span>INR</span>
                            </div>

                        </div>

                        {/* RIGHT SIDE */}
                        <div className="space-y-3">

                            <div className="grid grid-cols-[180px_20px_1fr] items-center">
                                <span>Invoice No</span>
                                <span>:</span>
                                <span>2</span>
                            </div>

                            <div className="grid grid-cols-[180px_20px_1fr] items-center">
                                <span>Bill Series</span>
                                <span>:</span>
                                <span>POS-SALE</span>
                            </div>

                            <div className="grid grid-cols-[180px_20px_1fr] items-center">
                                <span>Employee</span>
                                <span>:</span>
                                <span>Default</span>
                            </div>

                        </div>

                    </div>

                </div>

                {/* BODY */}
                <div className="flex-1 overflow-hidden flex flex-col ">

                    {/* TOTAL BOX */}
                    <div className="bg-white rounded-xl border border-[#abbaf6] p-3 mt-3">

                        <div className="space-y-2 text-sm">

                            <div className="flex justify-between font-semibold">
                                <span>Sub Total</span>
                                <span>INR {total.toFixed(2)}</span>
                            </div>

                            {/* DISCOUNT */}
                            <div className="flex justify-between items-center">

                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => setShowDiscount(true)}
                                        className="bg-blue-600 text-white w-8  rounded"
                                    >
                                        +
                                    </button>

                                    <span>
                                        Discount: {discount.percent.toFixed(2)} %
                                    </span>
                                </div>

                                <span>
                                    INR {discount.amount.toFixed(2)}
                                </span>
                            </div>

                            {/* ADJUSTMENTS */}
                            <div className="flex justify-between items-center">

                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => setShowCharges(true)}
                                        className="bg-blue-600 text-white w-8 rounded"
                                    >
                                        +
                                    </button>

                                    <span>Adjustments</span>
                                </div>

                                <span>
                                    INR {adjustmentTotal.toFixed(2)}
                                </span>
                            </div>

                            <div className="flex justify-between">
                                <span>Sub Total before TAX</span>
                                <span>INR {grandTotal.toFixed(2)}</span>
                            </div>

                            <div className="flex justify-between">
                                <span>Total TAX</span>
                                <span>INR 0.00</span>
                            </div>

                            <div className="flex justify-between text-sm font-bold">
                                <span>Grand Total</span>
                                <span>INR {grandTotal.toFixed(2)}</span>
                            </div>

                        </div>
                    </div>

                    {/* NARRATION */}
                    <div className="mt-3 ">
                        <button
                            onClick={() => setShowNarration(true)}
                            className="bg-[#0146AD] text-white text-sm px-3 py-1.5 rounded-lg"
                        >
                            + Narration
                        </button>
                    </div>

                    {/* PAYMENT */}
                    <div className="flex-1 flex flex-col  ">

                        <div className="flex justify-between items-center mb-2">

                            <h2 className="text-md font-semibold">
                                Payment Mode
                            </h2>

                            <button
                                onClick={() => {
                                    setMultiMode(!multiMode);
                                    setShowPaymentMode(true);
                                }}
                                className={`px-3 h-9 text-sm rounded-lg text-white ${multiMode
                                    ? "bg-red-500"
                                    : "bg-[#0146AD]"
                                    }`}
                            >
                                {multiMode
                                    ? "- Multiple Mode OFF"
                                    : "+ Multiple Mode ON"}
                            </button>

                        </div>

                        {/* SINGLE PAYMENT */}

                        <div className="flex  justify-between">

                            {!multiMode && (

                                <div className="space-y-3 flex flex-1">

                                    {/* PAYMENT BOX */}
                                    <div
                                        className={`bg-white border border-gray-300 rounded-xl p-3 h-22  transition-all duration-300 overflow-hidden ${showCashInput
                                            ? "min-h-[90px]"
                                            : "w-[120px]"
                                            }`}
                                    >
                                        <div className="flex items-start gap-4">

                                            {/* CASH BOX */}
                                            <button
                                                onClick={() =>
                                                    setShowCashInput(!showCashInput)
                                                }
                                                className="w-15 h-15 bg-[#0146AD] rounded-xl flex flex-col items-center justify-center text-white text-sm font-bold shrink-0"
                                            >
                                                <span className="text-sm">$</span>

                                                <span className="text-sm">
                                                    CASH
                                                </span>
                                            </button>

                                            {/* RIGHT SIDE DRAWER */}
                                            <div
                                                className={`transition-all duration-300 overflow-hidden ${showCashInput
                                                    ? "w-full opacity-100"
                                                    : "w-0 opacity-0"
                                                    }`}
                                            >

                                                <div className="grid grid-cols-2 gap-4">

                                                    {/* CASH TENDER */}
                                                    <div>

                                                        <p className="text-sm font-semibold mb-1">
                                                            Cash Tendered
                                                        </p>

                                                        <input
                                                            type="number"
                                                            className="w-full border border-gray-300 rounded-xl px-4 py-1 text-lg font-semibold"
                                                            value={paidTotal}
                                                            onChange={(e) =>
                                                                setPayments([
                                                                    {
                                                                        mode: "Cash",
                                                                        amount:
                                                                            Number(e.target.value) || 0,
                                                                    },
                                                                ])
                                                            }
                                                        />
                                                    </div>
                                                    {/* BALANCE */}
                                                    <div>

                                                        <p className="text-sm font-semibold mb-1">
                                                            Balance Cash
                                                        </p>

                                                        <input
                                                            readOnly
                                                            value={balance.toFixed(2)}
                                                            className="w-full border border-gray-300 rounded-xl px-4 py-1 text-lg font-semibold bg-gray-100"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                            )}

                            {/* FOOTER BUTTONS */}
                            <div className="flex flex-1 justify-end gap-2 mt-auto pt-3 shrink-0">
                                <button className="bg-[#0146AD] text-white px-8 h-10 rounded-lg">
                                    Save
                                </button>

                                <button className="bg-[#0146AD] text-white px-8 h-10 rounded-lg">
                                    Save & Print
                                </button>

                            </div>

                        </div>

                    </div>
                </div>

                {/* MODALS */}

                <DiscountModal
                    open={showDiscount}
                    onClose={() => setShowDiscount(false)}
                    onDone={(pct, amt) =>
                        setDiscount({
                            percent: pct,
                            amount: amt,
                        })
                    }
                    subTotal={total}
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
                    onDone={setPayments}
                    saleTotal={grandTotal}
                />

            </div>
        </Layout>
    );
}