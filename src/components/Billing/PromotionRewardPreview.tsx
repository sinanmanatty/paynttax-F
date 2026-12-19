import type { CartPromotionRewardLine } from "../../services/billing/offerResolutionService";
import { currencyCode, formatMoney } from "../../utils/currency";

export type RewardPreviewDisplay = {
  line: CartPromotionRewardLine;
  taxAmount: number;
  total: number;
};

const money = (value: number) => formatMoney(value);

export function BillingRewardRow({ line, taxAmount, total }: RewardPreviewDisplay) {
  return (
    <tr className="bg-emerald-50/70 text-slate-700" data-preview-reward={line.preview_key}>
      <td className="border-b border-r border-gray-200 px-3 py-1.5 text-[11px] text-emerald-700">Gift</td>
      <td className="border-b border-r border-gray-200 px-3 py-1.5">
        <span className="font-medium">{line.name}</span>
        {line.is_free && <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">FREE</span>}
        <div className="text-[10px] text-slate-500">{line.product_code} · {String(line.promotion_snapshot.campaign_name || "")} · Preview only</div>
      </td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right">{line.qty}</td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5">{line.unit}</td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right">
        <span className="line-through text-slate-400">{money(line.normal_rate)}</span>
        <div>{money(line.qty ? line.final_amount / line.qty : 0)}</div>
      </td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right">
        <span className="line-through text-slate-400">{money(line.original_amount)}</span>
        <div>{money(line.final_amount)}</div>
      </td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right">{money(line.discount_pct)}</td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right">{money(line.promotion_discount_amount)}</td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right">{money(line.tax_pct)}</td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right">{money(taxAmount)}</td>
      <td className="border-b border-r border-gray-200 px-2 py-1.5 text-right font-semibold">{money(total)}</td>
      <td className="border-b border-gray-200 px-2 py-1.5" />
    </tr>
  );
}

export function POSRewardCard({ line, taxAmount, total }: RewardPreviewDisplay) {
  return (
    <div data-preview-reward={line.preview_key}
      className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-slate-700">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="font-semibold">{line.name}</span>
          {line.is_free && <span className="ml-2 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">FREE</span>}
          <div className="text-[10px] text-slate-500">{line.product_code} · {line.unit} · Preview only</div>
        </div>
        <span className="shrink-0 font-semibold">{currencyCode()} {money(total)}</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 text-[11px]">
        <span>Qty {line.qty}</span>
        <span>Rate <s className="text-slate-400">{currencyCode()} {money(line.normal_rate)}</s> {currencyCode()} {money(line.qty ? line.final_amount / line.qty : 0)}</span>
        <span>Original <s className="text-slate-400">{currencyCode()} {money(line.original_amount)}</s></span>
        <span>Discount {currencyCode()} {money(line.promotion_discount_amount)}</span>
        <span>Tax {currencyCode()} {money(taxAmount)}</span>
      </div>
    </div>
  );
}
