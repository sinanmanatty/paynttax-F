type Props = {
  products: any[];
  addToCart: (product: any) => void;
};

export default function ProductGrid({ products, addToCart }: Props) {
  if (products.length === 0) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white text-sm text-slate-400">
        No items found
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
      {products.map((product) => {
        const name = product.name || product.product_name || "Item";

        return (
          <button
            type="button"
            key={product.id}
            onClick={() => addToCart(product)}
            className="rounded-lg bg-white p-2 text-center shadow-sm transition hover:shadow-md"
          >
            <div className="flex h-16 items-center justify-center text-lg font-bold text-gray-700">
              {String(name).charAt(0)}
            </div>

            <p className="text-[11px] text-gray-500">
              INR {Number(product.price || 0).toFixed(2)}
            </p>

            <p className="truncate text-[10px] font-medium uppercase">{name}</p>
          </button>
        );
      })}
    </div>
  );
}
