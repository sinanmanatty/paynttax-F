import { useState } from "react";
import {
  Printer,
  ChevronDown,
  ChevronUp,
  CreditCard,
} from "lucide-react";
import React from "react";
import { addProductData } from "../../data/productData";
import { transactionData } from "../../data/transactionData";
import { stockData } from "../../data/stockData";
import { purchaseHistoryData } from "../../data/purchaseHistoryData";
interface Props {
  type?: string;
}

export default function ProductTable({ type = "billing" }: Props) {
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [tab, setTab] = useState<"info" | "details">("info");



  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);



  // ================= TRANSACTION HISTORY =================
  if (type === "transaction_history") {
    return (
      <div className="border border-gray-300 rounded-lg overflow-hidden">

        <table className="w-full text-sm">

          {/* HEADER */}
          <thead className="bg-[#0146AD] text-white text-xs">
            <tr>
              <th className="th">INVOICE NO</th>
              <th className="th">DATE & TIME</th>
              <th className="th">CUSTOMER</th>
              <th className="th">METHOD</th>
              <th className="th">TOTAL</th>
              <th className="th">DISCOUNT</th>
              <th className="th">VAT</th>
              <th className="th">NET TOTAL</th>
              <th className="th">STATUS</th>
              <th className="th text-center">ACTIONS</th>
            </tr>
          </thead>

          <tbody>

            {transactionData.map((row, i) => {

              // ✅ pagination per row
              const start = (page - 1) * limit;
              const end = start + limit;

              const paginatedDetails = row.details?.slice(start, end);

              return (
                <React.Fragment key={row.id}>               {/* MAIN ROW */}
                  <tr key={row.id} className="border-t border-gray-300 hover:bg-gray-50">

                    <td className="td text-blue-600 font-medium">{row.invoice}</td>
                    <td className="td text-gray-500">{row.date}</td>

                    <td className="td flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                        {row.initials}
                      </div>
                      {row.customer}
                    </td>

                    <td className="td text-center">
                      <CreditCard className="w-4 h-4 text-gray-500" />
                    </td>

                    <td className="td">{row.total}</td>
                    <td className="td">{row.discount}</td>
                    <td className="td">{row.vat}</td>
                    <td className="td font-semibold">{row.net}</td>

                    <td className="td">
                      <span className="badge-blue">{row.status}</span>
                    </td>

                    <td className="td flex  items-center gap-3">

                      <Printer className="icon cursor-pointer" />

                      <button
                        onClick={() =>
                          setOpenRow(openRow === i ? null : i)
                        }
                      >
                        {openRow === i ? (
                          <ChevronUp className="icon cursor-pointer" />
                        ) : (
                          <ChevronDown className="icon cursor-pointer" />
                        )}
                      </button>

                    </td>
                  </tr>

                  {/* EXPAND ROW */}
                  {openRow === i && (
                    <tr className="bg-[#ebf2fe]">
                      <td colSpan={10} className="p-4">

                        {/* TABS */}
                        <div className="flex gap-6 border-b border-gray-300 mb-3 text-sm">
                          <button
                            onClick={() => setTab("info")}
                            className={tab === "info"
                              ? "border-b-2 border-blue-600 text-blue-600 pb-1"
                              : "text-gray-500"}
                          >
                            TRANSACTION INFO
                          </button>

                          <button
                            onClick={() => setTab("details")}
                            className={tab === "details"
                              ? "border-b-2 border-blue-600 text-blue-600 pb-1"
                              : "text-gray-500"}
                          >
                            TRANSACTION DETAILS
                          </button>
                        </div>

                        {/* INFO */}
                        {tab === "info" && (
                          <div className="grid grid-cols-4 gap-6 text-xs">
                            {row.info.map((item, idx) => (
                              <Info key={idx} label={item.label} value={item.value} />
                            ))}
                          </div>
                        )}

                        {/* DETAILS */}
                        {tab === "details" && (
                          <div className="mt-2">

                            {/* TABLE */}
                            <div className="border border-gray-300 rounded-lg overflow-hidden">
                              <table className="w-full text-xs">

                                <thead className="bg-[#0146AD] text-white">
                                  <tr>
                                    <th className="th">DATE & TIME</th>
                                    <th className="th">PRODUCT NAME</th>
                                    <th className="th">QUANTITY</th>
                                    <th className="th">UNIT</th>
                                    <th className="th">RATE</th>
                                    <th className="th">TOTAL PRICE</th>
                                    <th className="th">DISCOUNT</th>
                                    <th className="th">VAT</th>
                                    <th className="th">TOTAL W/ VAT</th>
                                    <th className="th">CREDIT NOTE</th>
                                  </tr>
                                </thead>

                                <tbody>
                                  {paginatedDetails?.map((d, idx) => (
                                    <tr key={idx} className="border-t bg-white border-gray-300">
                                      <td className="td">{d.date}</td>
                                      <td className="td">{d.product}</td>
                                      <td className="td">{d.qty}</td>
                                      <td className="td">{d.unit}</td>
                                      <td className="td">{d.rate}</td>
                                      <td className="td">{d.total}</td>
                                      <td className="td">{d.discount}</td>
                                      <td className="td">{d.vat}</td>
                                      <td className="td">{d.net}</td>
                                      <td className="td">{d.credit}</td>
                                    </tr>
                                  ))}

                                  <tr className="border-t bg-white border-gray-300">
                                    <td
                                      colSpan={10}
                                      className="bg-white border-t border-gray-300 px-3 py-2"
                                    >

                                      <div className="flex items-center justify-end gap-3 text-xs">

                                        {/* ITEMS */}
                                        <div className="flex items-center gap-2">
                                          <span className="text-gray-500">Items</span>

                                          <select
                                            value={limit}
                                            onChange={(e) => {
                                              setLimit(Number(e.target.value));
                                              setPage(1);
                                            }}
                                            className="h-7 px-2 border border-gray-300 rounded text-xs"
                                          >
                                            <option value={10}>10</option>
                                            <option value={20}>20</option>
                                            <option value={50}>50</option>
                                          </select>
                                        </div>

                                        {/* PREVIOUS */}
                                        <button
                                          onClick={() => setPage((p) => Math.max(p - 1, 1))}
                                          className="px-2 py-1 text-gray-500 hover:text-black"
                                        >
                                          &lt; Previous
                                        </button>

                                        {/* PAGE */}
                                        <span className="px-2 py-1 bg-[#0146AD] text-white rounded text-xs">
                                          {page}
                                        </span>

                                        {/* NEXT */}
                                        <button
                                          onClick={() => setPage((p) => p + 1)}
                                          className="px-2 py-1 text-gray-500 hover:text-black"
                                        >
                                          Next &gt;
                                        </button>

                                      </div>

                                    </td>
                                  </tr>
                                </tbody>

                              </table>
                            </div>

                            {/* PAGINATION */}


                          </div>
                        )}
                      </td>
                    </tr>
                  )}

                </React.Fragment>
              )
            })}

          </tbody>
        </table>
      </div>
    );
  }

  // ================= ADD PRODUCT =================
  if (type === "add_product") {
    return (
      <div className="border border-gray-300 rounded-lg overflow-hidden">

        <table className="w-full text-xs">

          {/* HEADER */}
          <thead className="bg-[#0146AD] text-white">
            <tr>
              <th className="th">PRODUCT</th>
              <th className="th">CODE</th>
              <th className="th">CATEGORY</th>
              <th className="th">LANDING COST</th>
              <th className="th">SELLING PRICE</th>
              <th className="th">OPENING</th>
              <th className="th">CURRENT</th>
              <th className="th text-center">ACTION</th>
            </tr>
          </thead>

          <tbody>

            {addProductData.map((row, i) => (
              <React.Fragment key={row.id}>

                {/* MAIN ROW */}
                <tr className="border-t border-gray-300 hover:bg-gray-50">

                  <td className="td">{row.name}</td>
                  <td className="td">{row.code}</td>
                  <td className="td">{row.category}</td>
                  <td className="td">{row.landingCost}</td>
                  <td className="td">{row.sellingPrice}</td>
                  <td className="td">{row.openingStock}</td>
                  <td className="td">{row.currentStock}</td>

                  {/* ACTION */}
                  <td className="td flex justify-center items-center gap-3">

                    <Printer className="icon cursor-pointer" />
                    <span className="icon cursor-pointer">✏</span>
                    <span className="icon text-red-500 cursor-pointer">🗑</span>

                    <button
                      onClick={() =>
                        setOpenRow(openRow === i ? null : i)
                      }
                    >
                      {openRow === i ? (
                        <ChevronUp className="icon" />
                      ) : (
                        <ChevronDown className="icon" />
                      )}
                    </button>

                  </td>
                </tr>

                {/* EXPAND ROW */}
                {openRow === i && (
                  <tr className="bg-[#ebf2fe]">
                    <td colSpan={8} className="p-4">

                      {/* HEADER */}
                      <div className="flex items-center mb-3 border-b border-gray-300 pb-2">
                        <p className="text-sm font-semibold text-[#0146AD]">
                          PRODUCT INFO
                        </p>
                      </div>

                      {/* INFO GRID */}
                      <div className="grid grid-cols-4 gap-6 text-xs">
                        {row.info?.map((item, idx) => (
                          <Info key={idx} {...item} />
                        ))}
                      </div>

                    </td>
                  </tr>
                )}

              </React.Fragment>
            ))}

          </tbody>

        </table>

      </div>
    );
  }


  // ================= STOCK =================
  if (type === "stock") {
    return (
      <div className="border border-gray-300 rounded-lg overflow-hidden">

        <table className="w-full text-xs">

          {/* HEADER */}
          <thead className="bg-[#0146AD] text-white">
            <tr>
              <th className="th">PRODUCT</th>
              <th className="th">CODE</th>
              <th className="th">CATEGORY</th>
              <th className="th">TOTAL</th>
              <th className="th">RESERVED</th>
              <th className="th">AVAILABLE</th>
              <th className="th">STATUS</th>
              <th className="th text-center">ACTION</th>
            </tr>
          </thead>

          <tbody>

            {stockData.map((row, i) => (
              <React.Fragment key={row.id}>

                {/* MAIN ROW */}
                <tr className="border-t border-gray-300 hover:bg-gray-50">

                  <td className="td">{row.product}</td>
                  <td className="td">{row.code}</td>
                  <td className="td">{row.category}</td>
                  <td className="td">{row.total}</td>
                  <td className="td">{row.reserved}</td>
                  <td className="td">{row.available}</td>

                  <td className="td">
                    <span className={`px-2 py-1 rounded text-xs ${row.status === "IN STOCK"
                      ? "bg-green-100 text-green-600"
                      : row.status === "LOW STOCK"
                        ? "bg-orange-100 text-orange-600"
                        : "bg-red-100 text-red-600"
                      }`}>
                      {row.status}
                    </span>
                  </td>

                  {/* ACTION */}
                  <td className="td flex justify-center items-center gap-3">

                    {/* PRINT */}
                    <Printer className="icon cursor-pointer" />

                    {/* EXPAND */}
                    <button
                      onClick={() =>
                        setOpenRow(openRow === i ? null : i)
                      }
                    >
                      {openRow === i ? (
                        <ChevronUp className="icon" />
                      ) : (
                        <ChevronDown className="icon" />
                      )}
                    </button>

                  </td>
                </tr>

                {/* EXPAND */}
                {openRow === i && (
                  <tr className="bg-[#ebf2fe]">
                    <td colSpan={8} className="p-4">

                      <div className="flex items-center mb-3 border-b border-gray-300 pb-2">
                        <p className="text-sm font-semibold text-[#0146AD]">
                          STOCK INFO
                        </p>
                      </div>

                      <div className="grid grid-cols-4 gap-6 text-xs">
                        {row.info?.map((item, idx) => (
                          <Info key={idx} {...item} />
                        ))}
                      </div>

                    </td>
                  </tr>
                )}

              </React.Fragment>
            ))}

          </tbody>

        </table>

      </div>
    );
  }


  // ================= PURCHASE HISTORY =================
  if (type === "purchase_history") {
    return (
      <div className="border border-gray-300 rounded-lg overflow-hidden">

        <table className="w-full text-sm">

          {/* HEADER */}
          <thead className="bg-[#0146AD] text-white text-xs">
            <tr>
              <th className="th">INVOICE NO</th>
              <th className="th">DATE & TIME</th>
              <th className="th">SUPPLIER</th>
              <th className="th">METHOD</th>
              <th className="th">TOTAL</th>
              <th className="th">VAT</th>
              <th className="th">GRAND TOTAL</th>
              <th className="th">STATUS</th>
              <th className="th text-center">ACTIONS</th>
            </tr>
          </thead>

          <tbody>

            {purchaseHistoryData.map((row, i) => {

              const start = (page - 1) * limit;
              const end = start + limit;

              const paginatedDetails = row.details?.slice(start, end);

              return (
                <React.Fragment key={row.id}>

                  {/* MAIN ROW */}
                  <tr className="border-t border-gray-300 hover:bg-gray-50">

                    <td className="td text-blue-600 font-medium">{row.invoice}</td>
                    <td className="td text-gray-500">{row.date}</td>

                    <td className="td">{row.supplier}</td>

                    <td className="td text-center">
                      <CreditCard className="w-4 h-4 text-gray-500" />
                    </td>

                    <td className="td">{row.total}</td>
                    <td className="td">{row.vat}</td>
                    <td className="td font-semibold">{row.grand}</td>

                    <td className="td">
                      <span className="badge-blue">{row.status}</span>
                    </td>

                    <td className="td flex items-center gap-3">

                      <Printer className="icon cursor-pointer" />

                      <button
                        onClick={() =>
                          setOpenRow(openRow === i ? null : i)
                        }
                      >
                        {openRow === i ? (
                          <ChevronUp className="icon" />
                        ) : (
                          <ChevronDown className="icon" />
                        )}
                      </button>

                    </td>
                  </tr>

                  {/* EXPAND ROW */}
                  {openRow === i && (
                    <tr className="bg-[#ebf2fe]">
                      <td colSpan={9} className="p-4">

                        {/* TABS */}
                        <div className="flex gap-6 border-b border-gray-300 mb-3 text-sm">

                          <button
                            onClick={() => setTab("info")}
                            className={tab === "info"
                              ? "border-b-2 border-blue-600 text-blue-600 pb-1"
                              : "text-gray-500"}
                          >
                            PURCHASE INFO
                          </button>

                          <button
                            onClick={() => setTab("details")}
                            className={tab === "details"
                              ? "border-b-2 border-blue-600 text-blue-600 pb-1"
                              : "text-gray-500"}
                          >
                            PURCHASE DETAILS
                          </button>

                        </div>

                        {/* INFO */}
                        {tab === "info" && (
                          <div className="grid grid-cols-4 gap-6 text-xs">
                            {row.info.map((item, idx) => (
                              <Info key={idx} label={item.label} value={item.value} />
                            ))}
                          </div>
                        )}

                        {/* DETAILS */}
                        {tab === "details" && (
                          <div className="mt-2">

                            <div className="border border-gray-300 rounded-lg overflow-hidden">
                              <table className="w-full text-xs">

                                <thead className="bg-[#0146AD] text-white">
                                  <tr>
                                    <th className="th">DATE & TIME</th>
                                    <th className="th">PRODUCT NAME</th>
                                    <th className="th">QTY</th>
                                    <th className="th">UNIT</th>
                                    <th className="th">RATE</th>
                                    <th className="th">TOTAL</th>
                                    <th className="th">VAT</th>
                                    <th className="th">NET</th>
                                  </tr>
                                </thead>

                                <tbody>
                                  {paginatedDetails?.map((d, idx) => (
                                    <tr key={idx} className="border-t border-gray-300 bg-white">
                                      <td className="td">{d.date}</td>
                                      <td className="td">{d.product}</td>
                                      <td className="td">{d.qty}</td>
                                      <td className="td">{d.unit}</td>
                                      <td className="td">{d.rate}</td>
                                      <td className="td">{d.total}</td>
                                      <td className="td">{d.vat}</td>
                                      <td className="td">{d.net}</td>
                                    </tr>
                                  ))}

                                   <tr className="border-t bg-white border-gray-300">
                                    <td
                                      colSpan={10}
                                      className="bg-white border-t border-gray-300 px-3 py-1"
                                    >

                                      <div className="flex items-center justify-end gap-3 text-xs">

                                        {/* ITEMS */}
                                        <div className="flex items-center gap-2">
                                          <span className="text-gray-500">Items</span>

                                          <select
                                            value={limit}
                                            onChange={(e) => {
                                              setLimit(Number(e.target.value));
                                              setPage(1);
                                            }}
                                            className="h-6 px-2 border border-gray-300 rounded text-xs"
                                          >
                                            <option value={10}>10</option>
                                            <option value={20}>20</option>
                                            <option value={50}>50</option>
                                          </select>
                                        </div>

                                        {/* PREVIOUS */}
                                        <button
                                          onClick={() => setPage((p) => Math.max(p - 1, 1))}
                                          className="px-2 py-1 text-gray-500 hover:text-black"
                                        >
                                          &lt; Previous
                                        </button>

                                        {/* PAGE */}
                                        <span className="px-2 py-1 bg-[#0146AD] text-white rounded text-xs">
                                          {page}
                                        </span>

                                        {/* NEXT */}
                                        <button
                                          onClick={() => setPage((p) => p + 1)}
                                          className="px-2 py-1 text-gray-500 hover:text-black"
                                        >
                                          Next &gt;
                                        </button>

                                      </div>

                                    </td>
                                  </tr>
                                </tbody>

                              </table>
                            </div>

                          </div>
                        )}

                      </td>
                    </tr>
                  )}

                </React.Fragment>
              );
            })}

          </tbody>
        </table>
      </div>
    );
  }

  return null;
}

// ================= HELPER =================
function Info({ label, value }: any) {
  return (
    <div>
      <p className="text-gray-400">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}