import { useLanguage } from "../../i18n";

export type SalesParts = { tax: number; fees: number; roundOff: number; billed: number };

type Props = SalesParts & { money: (value: number) => string };

/**
 * What stands between net sales and the money the customers were asked for: sales + tax + fees + rounding = total billed.
 * Tax and fees collected for others are owed, never sales; the total is what a till is reconciled with.
 */
export default function SalesBreakdown({ tax, fees, roundOff, billed, money }: Props) {
  const { t } = useLanguage();
  const lines: [string, number][] = [["Tax Collected", tax]];
  if (fees) lines.push(["Collected Fees", fees]);
  if (roundOff) lines.push(["Round Off", roundOff]);
  lines.push(["Total Billed", billed]);
  return (
    <dl className="mt-3 space-y-0.5 border-t border-slate-100 pt-2 text-xs" data-testid="sales-breakdown">
      {lines.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-slate-500">{t(label)}</dt>
          <dd className="font-semibold tabular-nums text-slate-700">{money(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
