type Props = {
  products: any[];
  addToCart: (product: any) => void;
};

export default function ProductGrid({ products, addToCart }: Props) {
  return (
    <div className="grid grid-cols-6 gap-2">
      {products.map((product) => (
        <div
          key={product.id}
          onClick={() => addToCart(product)}
          className="bg-white rounded-lg p-2 text-center shadow-sm cursor-pointer hover:shadow-md transition"
        >
          <div className="h-16 flex items-center justify-center text-lg font-bold text-gray-700">
            {product.name[0]}
          </div>

          <p className="text-[11px] text-gray-500">
            ₹{product.price}
          </p>

          <p className="text-[10px] font-medium uppercase">
            {product.name}
          </p>
        </div>
      ))}
    </div>
  );
}