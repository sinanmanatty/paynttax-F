export type HoldItem = {
  id: string;
  invoiceNo: number | string;
  customerName: string;
  description: string;
  heldAt: string;
  total: number;
  cart: any[];
  customer?: any;
  employee?: any;
  salesInfo?: any;
  // Active KOT Context (Phase 2/3) — ids only, same identifier-only rule.
  // Without this, holding then resuming a KOT-linked cart would silently
  // drop the KOT linkage and Pay would produce an orphan walk-in invoice
  // even though the cart still visually shows the same items.
  kotIds?: number[];
  // Set on a sale with a minimum-price request: the checkout key the request is bound to, and the offer choices
  // its prices were requested with.
  approvalKey?: string;
  declinedOfferCampaignIds?: number[];
  selectedBundleIds?: number[];
};

type Props = {
  open: boolean;
  onClose: () => void;
  holds: HoldItem[];
  onRecall: (item: HoldItem) => void;
  onDelete: (item: HoldItem) => void;
};

import CommonModal from "./CommonModal";
import { currencyCode, formatMoney } from "../../utils/currency";

export function RecallHoldModal({
  open,
  onClose,
  holds,
  onRecall,
  onDelete,
}: Props) {

  return (
    <CommonModal
      open={open}
      onClose={onClose}
      title="Hold List"
      width="max-w-3xl"
      scale={0.8}
    >
      {/* DATE FILTERS */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <input
          type="date"
          className="border border-gray-300 rounded-lg px-3 py-2"
        />

        <input
          type="date"
          className="border border-gray-300 rounded-lg px-3 py-2"
        />
      </div>

      <div className="space-y-3 min-h-[250px]">
        {holds.length === 0 && (
          <div className="flex min-h-[250px] items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-400">
            No held invoices
          </div>
        )}

        {holds.map((hold) => (
          <div key={hold.id} className="flex gap-3">
            <div className="flex-1 border border-gray-300 rounded-lg px-4 py-3">
              <div className="text-base font-semibold text-[#081b3f]">
                {hold.invoiceNo} - {hold.customerName}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {hold.description} | {currencyCode()} {formatMoney(Number(hold.total || 0))}
              </div>
            </div>

            <button
              onClick={() => onRecall(hold)}
              className="bg-blue-500 text-white px-6 rounded-lg"
            >
              Recall
            </button>

            <button
              onClick={() => onDelete(hold)}
              className="bg-red-500 text-white px-6 rounded-lg"
            >
              Delete
            </button>
          </div>
        ))}
      </div>

      {/* FOOTER */}
      <div className="flex justify-end mt-6">
        <button
          onClick={onClose}
          className="bg-red-500 text-white px-6 py-2 rounded-lg"
        >
          Close
        </button>
      </div>
    </CommonModal>
  );
}
