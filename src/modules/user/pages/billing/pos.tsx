import Layout from "../../../../components/layout/Layout";
import { useState } from "react";

const products = [
  { id: 1, name: "Cola", price: 35 },
  { id: 2, name: "Chips", price: 20 },
  { id: 3, name: "Milk", price: 25 },
  { id: 4, name: "Juice", price: 40 },
  { id: 5, name: "Cake", price: 60 },
];

export default function POS() {
  const [cart, setCart] = useState([]);

  const addToCart = (product) => {
    const exist = cart.find((item) => item.id === product.id);

    if (exist) {
      setCart(
        cart.map((item) =>
          item.id === product.id
            ? { ...item, qty: item.qty + 1 }
            : item
        )
      );
    } else {
      setCart([...cart, { ...product, qty: 1 }]);
    }
  };

  const updateQty = (id, type) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQty = type === "inc" ? item.qty + 1 : item.qty - 1;
            return { ...item, qty: newQty };
          }
          return item;
        })
        .filter((item) => item.qty > 0)
    );
  };

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <Layout>
      <div className="flex h-[calc(100vh-64px)] bg-gray-100">

        {/* LEFT SIDE */}
        <div className="flex-1 p-2 overflow-y-auto">

          {/* SEARCH */}
          <div className="flex gap-2 mb-2">
            <input
              placeholder="Item Name..."
              className="flex-1 border border-gray-300 rounded-md px-3 py-1 text-sm"
            />
            <button className="border border-gray-300 gap-2 px-10 flex items-center  text-gray-700 rounded-md text-sm">
              <p>Select category</p> 
              <p >▼</p>
            </button>
            <button className="bg-[#0146AD] text-white px-3 rounded-md text-sm">
              Add Item
            </button>
          </div>

          {/* PRODUCTS */}
          <div className="grid grid-cols-6 gap-2">
            {products.map((p) => (
              <div
                key={p.id}
                onClick={() => addToCart(p)}
                className="bg-white rounded-lg p-2 text-center shadow-sm cursor-pointer"
              >
                <div className="h-16 flex items-center justify-center text-lg font-bold">
                  {p.name[0]}
                </div>

                <p className="text-[11px] text-gray-500">₹{p.price}</p>
                <p className="text-[10px] font-medium uppercase">
                  {p.name}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div className="w-[400px] bg-gray-100 p-2">
          <div className="bg-white rounded-lg p-2 h-full flex flex-col">

            {/* HEADER */}
            <div className="text-xs mb-2">
              <div className="flex justify-between">
                <span>Invoice No : <b>2</b></span>
                <span>Date : 18-04-2026</span>
              </div>

              <p className="mt-1">
                Customer Name : <b>Cash Sale</b>
              </p>

              <div className="flex gap-2 mt-2">
                <button className="bg-[#0146AD] text-white px-2 py-1 rounded text-xs">
                  Customer
                </button>
                <button className="bg-[#0146AD] text-white px-2 py-1 rounded text-xs">
                  Employee
                </button>
                <button className="ml-auto bg-[#0146AD] text-white px-2 py-1 rounded text-xs">
                  More Info
                </button>
              </div>
            </div>

            {/* CART */}
            <div className="flex-1 overflow-y-auto space-y-2">
              {cart.map((item, i) => (
                <div key={item.id} className="border border-gray-300 rounded p-2 text-xs">

                  <div className="flex justify-between   mt-1">
                    <div className="flex flex-col justify-between  gap-1">
                      <p>#{i + 1}. {item.name}</p>

                      <div className="flex items-center gap-1">
                        <div className="border border-gray-300 rounded-sm p-1 bg-gray-200">
                          <button
                            onClick={() => updateQty(item.id, "dec")}
                            className="bg-red-500  text-white w-5 h-5 rounded-full"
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

                    <div className="text-right">
                      <p>INR {item.price * item.qty}</p>
                      <p className="text-green-600 text-[10px]">
                        {item.qty} x {item.price}
                      </p>
                      <div className="flex items-center gap-1">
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
              ))}
            </div>

            {/* TOTAL */}
            <div className="mt-2 border-t pt-2 text-sm flex justify-between">
              <span>Grand Total:</span>
              <span className="font-bold">INR {total}</span>
            </div>

            {/* ACTIONS */}
            <div className="flex gap-2 mt-2">
              <button className="bg-orange-500 text-white flex-1 py-2 rounded">
                Hold
              </button>
              <button className="bg-blue-500 text-white flex-1 py-2 rounded">
                Recall
              </button>
              <button className="bg-green-600 text-white flex-1 py-2 rounded">
                Pay
              </button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
