import { Minus, Plus, Trash2 } from "lucide-react";

type Props = {
  item: any;
  index: number;
  updateQty: (id: number, type: string) => void;
};

export default function CartItemCard({ item, index, updateQty }: Props) {
  const name = item.name || item.product_name || "Item";
  const qty = Number(item.qty || 0);
  const price = Number(item.price || 0);

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3 text-sm shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-[#081b3f]">
            #{index + 1}. {name}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#0146AD]">
            {qty} x {price.toFixed(2)}
          </p>
        </div>

        <div className="text-right font-bold text-[#081b3f]">
          INR {(price * qty).toFixed(2)}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateQty(item.id, "dec")}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white transition hover:bg-red-600"
            aria-label="Decrease quantity"
          >
            <Minus size={15} />
          </button>
          <span className="min-w-6 text-center font-bold text-[#081b3f]">
            {qty}
          </span>
          <button
            type="button"
            onClick={() => updateQty(item.id, "inc")}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0146AD] text-white transition hover:bg-[#003f98]"
            aria-label="Increase quantity"
          >
            <Plus size={15} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => updateQty(item.id, "remove")}
          className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-100 text-red-500 transition hover:bg-red-50"
          aria-label="Remove item"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
