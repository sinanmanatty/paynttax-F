type Props = {
  item: any;
  index: number;
  updateQty: (id: number, type: string) => void;
};

export default function CartItemCard({ item, index, updateQty }: Props) {
  return (
    <div className="border border-gray-300 rounded p-2 text-xs">
      <div className="flex justify-between mt-1">
        {/* LEFT */}
        <div className="flex flex-col justify-between gap-1">
          <p>
            #{index + 1}. {item.name}
          </p>

          <div className="flex items-center gap-1">
            <div className="border border-gray-300 rounded-sm p-1 bg-gray-200">
              <button
                onClick={() => updateQty(item.id, "dec")}
                className="bg-red-500 text-white w-5 h-5 rounded-full"
              >
                -
              </button>
            </div>

            <span>{item.qty}</span>

            <div className="border border-gray-300 rounded-sm p-1 bg-gray-200">
              <button
                onClick={() => updateQty(item.id, "inc")}
                className="bg-green-600 text-white w-5 h-5 rounded-full"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT */}
        <div className="text-right">
          <p>INR {item.price * item.qty}</p>

          <p className="text-green-600 text-[10px]">
            {item.qty} x {item.price}
          </p>

          <div className="flex items-center gap-1 mt-1">
            <button className="w-7 h-7 bg-gray-200 text-[#0146AD] rounded">
              ✏️
            </button>
            <button className="w-7 h-7 bg-gray-200 text-red-600 rounded">
              🗑
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
