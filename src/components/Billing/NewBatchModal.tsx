import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { createBatch, type Batch } from "../../services/inventory/batchService";
import { todayLocalDate } from "../../utils/localDate";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { currencyDecimals } from "../../utils/money";

interface NewBatchModalProps {
  open: boolean;
  onClose: () => void;
  onBack?: () => void;
  productId?: number | null;
  productName?: string;
  taxPercent?: number;
  defaultPurchaseCost?: number;
  onCreated: (batch: Batch) => void;
}

const numOr0 = (v: string) => (v.trim() === "" ? 0 : Number(v) || 0);

export default function NewBatchModal({
  open,
  onClose,
  onBack,
  productId,
  productName,
  taxPercent = 0,
  defaultPurchaseCost = 0,
  onCreated,
}: NewBatchModalProps) {
  const [batchNo, setBatchNo] = useState("");
  const [packDate, setPackDate] = useState(todayLocalDate());
  const [enableExpiry, setEnableExpiry] = useState(true);
  const [expiryDate, setExpiryDate] = useState(todayLocalDate());
  const [barcode, setBarcode] = useState("");
  const [ean, setEan] = useState("");

  const [purchaseRate, setPurchaseRate] = useState(String(defaultPurchaseCost || ""));
  const [marginPercent, setMarginPercent] = useState("0");
  const [marginAmount, setMarginAmount] = useState("0");
  const [taxExclRate, setTaxExclRate] = useState("0");
  const [msp, setMsp] = useState("0");
  const [saving, setSaving] = useState(false);

  // Reset on open
  useEffect(() => {
    if (!open) return;
    setBatchNo("");
    setPackDate(todayLocalDate());
    setEnableExpiry(true);
    setExpiryDate(todayLocalDate());
    setBarcode("");
    setEan("");
    setPurchaseRate(String(defaultPurchaseCost || ""));
    setMarginPercent("0");
    setMsp("0");
  }, [open, defaultPurchaseCost]);

  // Margin Amount = Purchase Rate * Margin% / 100
  useEffect(() => {
    const amount = (numOr0(purchaseRate) * numOr0(marginPercent)) / 100;
    setMarginAmount(amount ? amount.toFixed(currencyDecimals()) : "0");
  }, [purchaseRate, marginPercent]);

  // Tax Excl Rate defaults to Purchase Rate + Margin Amount (selling price before tax)
  useEffect(() => {
    const excl = numOr0(purchaseRate) + numOr0(marginAmount);
    setTaxExclRate(excl ? excl.toFixed(currencyDecimals()) : "0");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchaseRate, marginAmount]);

  const taxInclRate = (numOr0(taxExclRate) * (1 + (taxPercent || 0) / 100)).toFixed(currencyDecimals());

  const handleSave = async () => {
    if (!batchNo.trim()) return toast.error("Enter a batch number");
    if (!productId) return toast.error("Select a product first");

    setSaving(true);
    try {
      const res = await createBatch({
        product_id: productId,
        batch_no: batchNo.trim(),
        pack_date: packDate || null,
        enable_expiry: enableExpiry,
        expiry_date: enableExpiry ? expiryDate || null : null,
        barcode: barcode || null,
        ean: ean || null,
        purchase_cost: numOr0(purchaseRate),
        margin_percent: numOr0(marginPercent),
        margin_amount: numOr0(marginAmount),
        tax_excl_rate: numOr0(taxExclRate),
        tax_incl_rate: numOr0(taxInclRate),
        msp: numOr0(msp),
      });
      const batch = res?.data?.data;
      toast.success("Batch created");
      if (batch) onCreated(batch);
      onClose();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to create batch");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const fieldCls = "w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#0146AD]";
  const readOnlyCls = `${fieldCls} bg-blue-50 border-[#0146AD] text-[#0146AD]`;
  const labelCls = "mb-1 block text-xs font-medium text-gray-600";

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-4xl mx-4 rounded-lg bg-white shadow-xl overflow-hidden max-h-[75vh] flex flex-col">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-5 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
            New Batch/Product{productName ? ` — ${productName}` : ""}
          </h2>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          <div className="rounded-md border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-4 py-2 text-xs font-semibold text-white">
              New Batch/Product details
            </div>
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Batch No</label>
                <input className={fieldCls} value={batchNo} onChange={(e) => setBatchNo(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Pack Date</label>
                <input type="date" className={fieldCls} value={packDate} onChange={(e) => setPackDate(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Enable Expiry</label>
                <label className="flex h-9 items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={enableExpiry}
                    onChange={(e) => setEnableExpiry(e.target.checked)}
                  />
                  Enable Expiry
                </label>
              </div>
              <div>
                <label className={labelCls}>Expiry Date</label>
                <input
                  type="date"
                  disabled={!enableExpiry}
                  className={`${fieldCls} disabled:opacity-50 disabled:bg-gray-50`}
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Barcode</label>
                <input className={fieldCls} value={barcode} onChange={(e) => setBarcode(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>EAN</label>
                <input className={fieldCls} value={ean} onChange={(e) => setEan(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="rounded-md border border-gray-200 overflow-hidden">
            <div className="bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-4 py-2 text-xs font-semibold text-white">
              Pricing Details
            </div>
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
              <div>
                <label className={labelCls}>Purchase Rate</label>
                <input
                  type="number"
                  className={fieldCls}
                  value={purchaseRate}
                  onChange={(e) => setPurchaseRate(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Margin %</label>
                <input
                  type="number"
                  className={fieldCls}
                  value={marginPercent}
                  onChange={(e) => setMarginPercent(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Margin Amount</label>
                <input type="number" className={readOnlyCls} value={marginAmount} readOnly />
              </div>
              <div>
                <label className={labelCls}>Tax Excl.Rate</label>
                <input
                  type="number"
                  className={fieldCls}
                  value={taxExclRate}
                  onChange={(e) => setTaxExclRate(e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Tax Incl.Rate ({taxPercent || 0}%)</label>
                <input type="number" className={readOnlyCls} value={taxInclRate} readOnly />
              </div>
              <div>
                <label className={labelCls}>M.S.P</label>
                <input type="number" className={fieldCls} value={msp} onChange={(e) => setMsp(e.target.value)} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-[#0146AD] px-5 py-2 text-sm font-medium text-white hover:bg-[#003f98] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
