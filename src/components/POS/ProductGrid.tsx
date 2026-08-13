type Props = {
  products: any[];
  addToCart: (product: any) => void | Promise<void>;
  layout: "compact" | "normal" | "large";
};

export default function ProductGrid({ products, addToCart, layout }: Props) {
  const layoutClass = {
    compact: {
      grid: "grid-cols-[repeat(auto-fill,minmax(124px,124px))]",
      card: "h-[166px]",
      image: "h-[72px] text-xl",
      button: "h-8 text-xs",
    },
    normal: {
      grid: "grid-cols-[repeat(auto-fill,minmax(148px,148px))]",
      card: "h-[194px]",
      image: "h-[92px] text-2xl",
      button: "h-9 text-sm",
    },
    large: {
      grid: "grid-cols-[repeat(auto-fill,minmax(176px,176px))]",
      card: "h-[224px]",
      image: "h-[112px] text-3xl",
      button: "h-10 text-sm",
    },
  }[layout];

  if (products.length === 0) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-md border border-dashed border-slate-200 bg-white text-sm text-slate-400">
        No items found
      </div>
    );
  }

  return (
    <div className={`grid ${layoutClass.grid} gap-2`}>
      {products.map((product) => {
        const name = product.name || product.product_name || "Item";
        const initial = String(name).charAt(0).toUpperCase();

        return (
          <div
            key={product.id}
            className={`flex ${layoutClass.card} flex-col overflow-hidden rounded-md border border-slate-200 bg-white text-center shadow-[0_2px_4px_rgba(15,23,42,0.18)]`}
          >
            <div className={`flex ${layoutClass.image} items-center justify-center bg-[#f2f2f2] font-bold text-[#1e7592]`}>
              {initial}
            </div>

            <div className="flex flex-1 flex-col justify-between border-t border-slate-100 p-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {Number(product.price || 0).toFixed(2)}
                </p>

                <p className="mt-1 truncate text-[11px] font-bold uppercase text-[#081b3f]">
                  {name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => addToCart(product)}
                className={`flex ${layoutClass.button} items-center justify-center gap-2 rounded-md bg-[#0146AD] font-bold text-white transition hover:bg-[#003f98]`}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-sm font-bold leading-none text-[#0146AD]">
                  +
                </span>
                CART
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
