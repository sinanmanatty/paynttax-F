import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { createPortal } from "react-dom";
import CommonModal from "../POS/CommonModal";

type Saved = Record<string, unknown>;
export type HistoricalOffer = { snapshot?: Saved | null; combo?: Saved | null; unavailable?: boolean };

const fields: [string, string][] = [
  ["campaign_name", "Offer"], ["promotion_type", "Offer type"],
  ["buy_quantity", "Buy quantity"], ["reward_quantity", "Reward quantity per application"],
  ["qualifying_product_ids", "Qualifying product IDs"], ["reward_product_ids", "Reward product IDs"],
  ["applications", "Applications"], ["free_quantity", "Free quantity"],
  ["discount_type", "Discount type"], ["discount_value", "Configured discount value"],
  ["minimum_bill_amount", "Minimum bill amount"], ["gross_value", "Original value"],
  ["discount_amount", "Saved discount"], ["net_value", "Applied value"],
  ["is_reward", "Reward"], ["is_free", "FREE"],
  ["bundle_name", "Combo"], ["bundle_price", "Combo price"], ["bundle_instance_id", "Combo instance"],
];

export function HistoricalOfferContent({ value }: { value: HistoricalOffer }) {
  const snapshot = value.snapshot;
  const entries = snapshot && Array.isArray(snapshot.promotions) && snapshot.promotions.length
    ? snapshot.promotions as Saved[] : snapshot ? [snapshot] : [];
  const records = [...entries, ...(value.combo ? [value.combo] : [])];
  return <div className="max-h-[60vh] space-y-3 overflow-auto text-sm text-slate-700">
    <p className="text-xs text-slate-500">Saved at sale time. Only recorded details are shown.</p>
    {value.unavailable || !records.length ? <p>Historical offer details unavailable.</p> : records.map((record, index) =>
      <dl key={index} className="space-y-1 border-b border-slate-100 pb-2">
        {fields.filter(([key]) => record[key] !== undefined && record[key] !== null).map(([key, label]) =>
          <div key={key} className="flex flex-wrap justify-between gap-2">
            <dt>{label}</dt><dd className="font-medium break-words">{Array.isArray(record[key])
              ? (record[key] as unknown[]).join(", ") : typeof record[key] === "boolean"
                ? record[key] ? "Yes" : "No" : String(record[key])}</dd>
          </div>)}
      </dl>)}
  </div>;
}

export default function HistoricalOfferDetails({ value }: { value?: HistoricalOffer | null }) {
  const [open, setOpen] = useState(false);
  if (!value) return null;
  return <>
    <button type="button" aria-label="Historical offer details" aria-expanded={open}
      onClick={() => setOpen(true)} className="rounded p-1 text-[#0146AD] hover:bg-blue-100">
      <ChevronDown size={16} />
    </button>
    {open && createPortal(<CommonModal open onClose={() => setOpen(false)} title="Historical offer details">
      <HistoricalOfferContent value={value} />
    </CommonModal>, document.body)}
  </>;
}
