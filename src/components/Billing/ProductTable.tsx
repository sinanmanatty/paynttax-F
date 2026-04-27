// // components/billing/ProductTable.tsx

// import { Trash2 } from "lucide-react";
// import type { PageType } from "../../types/pageTypes";

// export default function ProductTable({
//   type = "billing",
// }: {
//   type?: PageType;
// }) {

//   // ================= HEADERS =================

//   const billingHeaders = [
//     "DESCRIPTION", "QTY", "UNIT", "RATE", "EXCL. RATE", "DISCOUNT",
//     "TAX (%)", "TAX AMT", "NET RATE", "TOTAL AMT", "TOTAL W/O DISC", "ACT",
//   ];

//   const returnHeaders = [
//     "TRANSACTION ID", "DESCRIPTION", "TOTAL QTY", "RETURN QTY", "UNIT",
//     "RATE", "INCLUSIVE RATE", "TAX (%)", "TOTAL TAX AMOUNT", "NET RATE",
//     "DISCOUNT (%)", "TOTAL AMOUNT", "TOTAL AMOUNT W/O DISCOUNT", "ACTION",
//   ];

//   const quotationHeaders = [
//     "DESCRIPTION", "QTY", "UNIT", "RATE", "INC. RATE",
//     "DISC (%)", "TAX (%)", "TOTAL TAX", "NET RATE", "AMOUNT", "ACTION",
//   ];

//   const salesOrderHeaders = [
//     "PRODUCT", "QTY", "UNIT", "RATE", "INCLUSIVE RATE", "DISCOUNT (%)",
//     "VAT (%)", "VAT AMOUNT", "NET RATE", "TOTAL AMOUNT", "TOTAL W/O DISC", "ACTIONS",
//   ];

//   const deliveryHeaders = [
//     "DESCRIPTION", "QTY", "UNIT", "RATE", "INCL. RATE", "DISC (%)",
//     "VAT (%)", "TOTAL VAT", "NET RATE", "TOTAL AMT", "TOTAL W/O DISC", "ACTION",
//   ];

//   const proformaHeaders = [
//     "PRODUCT", "QTY", "UNIT", "RATE", "INCLUSIVE RATE", "DISCOUNT (%)",
//     "VAT (%)", "VAT AMOUNT", "NET RATE", "TOTAL AMOUNT", "TOTAL W/O DISC", "ACTIONS",
//   ];

//   const creditNoteHeaders = [
//     "TOTAL QTY", "DESCRIPTION", "QTY", "UNIT", "PREV. RATE", "RATE",
//     "VAT(%)", "TOTAL VAT", "NET RATE", "DISCOUNT", "TOTAL AMT", "W/O DISC", "CN AMT", "ACTION",
//   ];

//   const purchaseHeaders = [
//     "SL NO", "PRODUCT", "BUY COST", "VAT(%)", "RATE", "SELLING COST", "MODE",
//     "QUANTITY", "UNIT", "TOTAL W/O VAT", "TOTAL W VAT", "ACTION",
//   ];

//   const purchaseReturnHeaders = [
//     "RECEIPT NO", "TOTAL QTY", "COMMENT", "PRODUCT", "QTY", "UNIT", "BUY COST", "VAT(%)",
//     "RATE", "AMT (EX-VAT)", "AMT (INC-VAT)", "SUPPLIER NAME", "ACTION",
//   ];

//   const purchaseOrderHeaders = [
//     "SL NO", "PRODUCT", "BUY COST", "VAT(%)", "RATE", "SELLING COST",
//     "MODE", "QUANTITY", "UNIT", "TOTAL W/O VAT", "TOTAL W VAT", "ACTION",
//   ];

//   const debitNoteHeaders = [
//     "TOTAL QTY", "DESCRIPTION", "QTY", "UNIT", "PREV. RATE", "RATE",
//     "VAT(%)", "TOTAL VAT", "NET RATE", "DISCOUNT", "TOTAL AMT", "W/O DISC", "DN AMT", "ACTION",
//   ];

//   const headers =
//     type === "billing"
//       ? billingHeaders
//       : type === "sales_return"
//         ? returnHeaders
//         : type === "quotation"
//           ? quotationHeaders
//           : type === "sales_order"
//             ? salesOrderHeaders
//             : type === "delivery_note"
//               ? deliveryHeaders
//               : type === "proforma_invoice"
//                 ? proformaHeaders
//                 : type === "credit_note"
//                   ? creditNoteHeaders
//                   : type === "purchase"
//                     ? purchaseHeaders
//                     : type === "purchase_return"
//                       ? purchaseReturnHeaders
//                       : type === "purchase_order"
//                         ? purchaseOrderHeaders
//                         : type === "debit_note"
//                           ? debitNoteHeaders
//                           : [];




//   return (
//     <div className="border border-gray-300 overflow-hidden">
//       <table className="w-full text-xs border-collapse">

//         {/* HEADER */}
//         <thead className="bg-[#0146AD] text-white">
//           <tr>
//             {headers.map((h, i) => (
//               <th key={i} className="th">{h}</th>
//             ))}
//           </tr>
//         </thead>

//         <tbody>

//           {/* ================= INPUT ROW ================= */}

//           {type === "billing" && (
//             <tr className="border-t border-gray-300">
//               {/* ✅ DESCRIPTION (BIG + NICE UI) */}
//               <td className="td w-[260px]">
//                 <input
//                   className="table-input"
//                   placeholder="Search product..."
//                 />
//               </td>
//               {/* ✅ QTY (SMALL) */}
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               {/* UNIT */}
//               <td className="td text-gray-400 w-[60px]">PCS</td>
//               {/* RATE */}
//               <td className="td text-gray-400 w-[80px]">0</td>
//               {/* EXCL RATE */}
//               <td className="td text-gray-400 w-[90px]">0.00</td>
//               {/* ✅ DISCOUNT (MEDIUM SMALL) */}
//               <td className="td">
//                 <input className="table-input-md" defaultValue="0.00" />
//               </td>
//               {/* TAX */}
//               <td className="td text-gray-400 w-[60px]">0</td>
//               {/* TAX AMT */}
//               <td className="td text-gray-400 w-[80px]">0.00</td>
//               {/* NET */}
//               <td className="td text-gray-400 w-[90px]">0.00</td>
//               {/* TOTAL */}
//               <td className="td text-gray-400 w-[100px]">0.00</td>
//               {/* W/O DISC */}
//               <td className="td text-gray-400 w-[110px]">0.00</td>
//               {/* ACTION */}
//               <td className="td text-center w-[60px]">
//                 <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
//                   +
//                 </button>
//               </td>
//             </tr>
//           )}

//           {type === "sales_return" && (
//             <tr className="border-t border-gray-300">
//               <td className="td"><input className="table-input" placeholder="Transaction ID" /></td>
//               <td className="td w-[200px]"><input className="table-input" placeholder="Product" /></td>
//               <td className="td text-gray-400">0</td>
//               <td className="td"><input className="table-input" defaultValue="1" /></td>
//               <td className="td text-gray-400">PCS</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
//             </tr>
//           )}

//           {type === "quotation" && (
//             <tr className="border-t border-gray-300">
//               <td className="td w-[250px]"><input className="table-input" placeholder="Select Product" /></td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td text-gray-400">PCS</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0.00" /></td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0.00" /></td>
//               <td className="td text-gray-400">0</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
//             </tr>
//           )}

//           {type === "sales_order" && (
//             <tr>
//               <td className="td w-[250px]"><input className="table-input" placeholder="Select Product" /></td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">PCS</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">0.00</td>
//               <td className="td">0</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
//             </tr>
//           )}

//           {type === "delivery_note" && (
//             <tr>
//               <td className="td w-[230px]">
//                 <input className="table-input " placeholder="Select Product" />
//               </td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">PCS</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">0.00</td>
//               <td className="td">0%</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
//             </tr>
//           )}


//           {type === "proforma_invoice" && (
//             <tr>
//               <td className="td w-[230px]"><input className="table-input" placeholder="Select Product" /></td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">PCS</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">0.00</td>
//               <td className="td">0</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td">0.00</td>
//               <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
//             </tr>
//           )}

//           {type === "credit_note" && (
//             <tr>
//               <td className="td">-</td>
//               <td className="td w-[230px]"><input className="table-input" placeholder="Search or Enter Product..." /></td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">-</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">0%</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td text-center">
//                 <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button>
//               </td>
//             </tr>
//           )}

//           {type === "purchase" && (
//             <tr className="border-t border-gray-300">
//               <td className="td">1</td>
//               <td className="td w-[220px]">
//                 <input className="table-input" placeholder="Select Product" />
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0.00" />
//               </td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td">
//                 <select className="table-input-sm">
//                   <option>Quantity</option>
//                   <option>Items in box</option>
//                 </select>
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               <td className="td">PCS</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-center">
//                 <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
//                   +
//                 </button>
//               </td>
//             </tr>
//           )}

//           {type === "purchase_return" && (
//             <tr className="border-t">
//               <td className="td">
//                 <input className="table-input" placeholder="REC..." />
//               </td>
//               <td className="td text-gray-400">0</td>
//               <td className="td">
//                 <input className="table-input" placeholder="Note..." />
//               </td>
//               <td className="td">
//                 <input className="table-input" placeholder="Item name" />
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               <td className="td">PCS</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">15</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td">
//                 <input className="table-input" placeholder="Supplier..." />
//               </td>
//               <td className="td text-center">
//                 <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
//                   +
//                 </button>
//               </td>
//             </tr>
//           )}

//           {(type === "purchase" || type === "purchase_order") && (
//             <tr className="border-t border-gray-300">
//               <td className="td">1</td>
//               <td className="td w-[220px]">
//                 <input className="table-input" placeholder="Select Product" />
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0.00" />
//               </td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td">
//                 <select className="table-input-sm">
//                   <option>Quantity</option>
//                   <option>Items in box</option>
//                 </select>
//               </td>
//               <td className="td">
//                 <input className="table-input-sm" defaultValue="0" />
//               </td>
//               <td className="td">PCS</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-gray-400">0.00</td>
//               <td className="td text-center">
//                 <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
//                   +
//                 </button>
//               </td>
//             </tr>
//           )}

//           {type === "debit_note" && (
//             <tr>
//               <td className="td">-</td>
//               <td className="td w-[230px]"><input className="table-input" placeholder="Search or Enter Product..." /></td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td">-</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">0%</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td">$0.00</td>
//               <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
//               <td className="td text-center">
//                 <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button>
//               </td>
//             </tr>
//           )}

//           {/* LABEL */}
//           <tr className="border-t border-gray-300 bg-[#ebf2fe]">
//             <td colSpan={headers.length} className="px-3 py-1 text-[11px] text-gray-600">
//               ▾ {
//                 type === "billing"
//                   ? "BILL"
//                   : type === "sales_return"
//                     ? "RETURN ITEMS"
//                     : type === "credit_note"
//                       ? "BILL"
//                       : "ITEMS"
//               }            </td>
//           </tr>

//           {/* ================= DATA ROW ================= */}

//           {type === "billing" && (
//             <tr className="border-t border-gray-300">
//               <td className="td">Premium Glossy Printing Paper A4</td>
//               <td className="td">10</td>
//               <td className="td">BOX</td>
//               <td className="td">45.00</td>
//               <td className="td">42.86</td>
//               <td className="td">0.00</td>
//               <td className="td">5</td>
//               <td className="td">2.14</td>
//               <td className="td">45.00</td>
//               <td className="td font-medium">450.00</td>
//               <td className="td">450.00</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className=" cursor-pointer  text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//           {type === "sales_return" && (
//             <tr className="border-t border-gray-300">
//               <td className="td">QSR101</td>
//               <td className="td">HP Laptop 15</td>
//               <td className="td">1</td>
//               <td className="td">1</td>
//               <td className="td">PCS</td>
//               <td className="td">14000</td>
//               <td className="td">16100</td>
//               <td className="td">15</td>
//               <td className="td">2100</td>
//               <td className="td">14000</td>
//               <td className="td">0</td>
//               <td className="td font-medium">14000</td>
//               <td className="td">14000</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//           {type === "quotation" && (
//             <tr className="border-t border-gray-300">
//               <td className="td">Steel Reinforcement Bars - 12mm</td>
//               <td className="td">150</td>
//               <td className="td">KG</td>
//               <td className="td">45.00</td>
//               <td className="td">47.25</td>
//               <td className="td">5.00</td>
//               <td className="td">0</td>
//               <td className="td">320.63</td>
//               <td className="td">42.75</td>
//               <td className="td font-medium">6,412.50</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//           {type === "sales_order" && (
//             <tr>
//               <td className="td">Premium Office Chair</td>
//               <td className="td">0</td>
//               <td className="td">PCS</td>
//               <td className="td">450.00</td>
//               <td className="td">472.50</td>
//               <td className="td">5%</td>
//               <td className="td">5%</td>
//               <td className="td">112.50</td>
//               <td className="td">427.50</td>
//               <td className="td">2,250.00</td>
//               <td className="td">2,362.50</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//           {type === "delivery_note" && (
//             <tr>
//               <td className="td">Premium Office Chair</td>
//               <td className="td">5</td>
//               <td className="td">Unit</td>
//               <td className="td">450.00</td>
//               <td className="td">472.50</td>
//               <td className="td text-red-500">5%</td>
//               <td className="td">5%</td>
//               <td className="td">106.88</td>
//               <td className="td">427.50</td>
//               <td className="td font-medium">2,362.50</td>
//               <td className="td">2,480.63</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//           {type === "proforma_invoice" && (
//             <tr>
//               <td className="td">Premium Office Chair</td>
//               <td className="td">0</td>
//               <td className="td">PCS</td>
//               <td className="td">450.00</td>
//               <td className="td">472.50</td>
//               <td className="td">5%</td>
//               <td className="td">5%</td>
//               <td className="td">112.50</td>
//               <td className="td">427.50</td>
//               <td className="td">2,250.00</td>
//               <td className="td">2,362.50</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//           {type === "credit_note" && (
//             <tr>
//               <td className="td">10</td>
//               <td className="td">Samsung Galaxy S24 Ultra</td>
//               <td className="td">2</td>
//               <td className="td">PCS</td>
//               <td className="td">$1,200.00</td>
//               <td className="td">$1,150.00</td>
//               <td className="td">5%</td>
//               <td className="td">$115.00</td>
//               <td className="td">$1,265.00</td>
//               <td className="td">$50.00</td>
//               <td className="td font-medium">$2,480.00</td>
//               <td className="td">$2,530.00</td>
//               <td className="td text-blue-600">$2,480.00</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//           {type === "purchase" && (
//             <tr className="border-t border-gray-300">
//               <td className="td">1</td>
//               <td className="td">Premium Office Chair</td>
//               <td className="td">12,000</td>
//               <td className="td text-blue-600">3%</td>
//               <td className="td">12,360.00</td>
//               <td className="td">14,000.00</td>
//               <td className="td">Quantity</td>
//               <td className="td">11.00</td>
//               <td className="td">PCS</td>
//               <td className="td">132000</td>
//               <td className="td font-medium">135960</td>
//               <td className="td flex justify-center text-red-500">
//                 <Trash2 className="text-red-500 w-5 h-5 cursor-pointer" />
//               </td>
//             </tr>
//           )}

//           {type === "purchase_return" && (
//             <>
//               <tr className="border-t border-gray-300">
//                 <td className="td">REC-2023-044</td>
//                 <td className="td">500</td>
//                 <td className="td">Defective batch</td>
//                 <td className="td">Steel Rebar 16mm</td>
//                 <td className="td">120</td>
//                 <td className="td">Units</td>
//                 <td className="td">1,240.00</td>
//                 <td className="td">15%</td>
//                 <td className="td">1,426.00</td>
//                 <td className="td">148,800.00</td>
//                 <td className="td text-blue-600">171,120.00</td>
//                 <td className="td">IronWorks Foundry Ltd.</td>
//                 <td className="td text-center text-red-500">
//                   <Trash2 className="w-5 h-5" />
//                 </td>
//               </tr>

//               <tr className="border-t border-gray-300">
//                 <td className="td">REC-2023-058</td>
//                 <td className="td">200</td>
//                 <td className="td">Wrong specifications</td>
//                 <td className="td">Insulated Glass Unit</td>
//                 <td className="td">45</td>
//                 <td className="td">m²</td>
//                 <td className="td">450.00</td>
//                 <td className="td">15%</td>
//                 <td className="td">517.50</td>
//                 <td className="td">20,250.00</td>
//                 <td className="td text-blue-600">23,287.50</td>
//                 <td className="td">Crystal Glazing Solutions</td>
//                 <td className="td text-center text-red-500">
//                   <Trash2 className="w-5 h-5" />
//                 </td>
//               </tr>
//             </>
//           )}

//           {type === "purchase_order" && (
//             <tr className="border-t border-gray-300">
//               <td className="td">1</td>
//               <td className="td">Premium Office Chair</td>
//               <td className="td">12,000</td>
//               <td className="td text-blue-600">3%</td>
//               <td className="td">12,360.00</td>
//               <td className="td">14,000.00</td>
//               <td className="td">Quantity</td>
//               <td className="td">11.00</td>
//               <td className="td">PCS</td>
//               <td className="td">132000</td>
//               <td className="td font-medium">135960</td>
//               <td className="td flex justify-center text-red-500">
//                 <Trash2 className="w-5 h-5" />
//               </td>
//             </tr>
//           )}

//           {type === "debit_note" && (
//             <tr>
//               <td className="td">10</td>
//               <td className="td">Samsung Galaxy S24 Ultra</td>
//               <td className="td">2</td>
//               <td className="td">PCS</td>
//               <td className="td">$1,200.00</td>
//               <td className="td">$1,150.00</td>
//               <td className="td">5%</td>
//               <td className="td">$115.00</td>
//               <td className="td">$1,265.00</td>
//               <td className="td">$50.00</td>
//               <td className="td font-medium">$2,480.00</td>
//               <td className="td">$2,530.00</td>
//               <td className="td text-blue-600">$2,480.00</td>
//               <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
//             </tr>
//           )}

//         </tbody>
//       </table>
//     </div>
//   );
// }



// // ProductTable.tsx

import { tableHeaders } from "../../config/tableHeaders";
import { InputRows } from "../table/InputRow";
import { DataRows } from "../table/DataRows";
import type { PageType } from "../../types/pageTypes";

export default function ProductTable({ type = "billing" }: { type?: PageType }) {

  const headers = tableHeaders[type] || [];
  const InputRow = InputRows[type];
  const DataRow = DataRows[type];

  return (
    <div className="border border-gray-300 overflow-hidden">
      <table className="w-full text-xs border-collapse">

        {/* HEADER */}
        <thead className="bg-[#0146AD] text-white">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className="th">{h}</th>
            ))}
          </tr>
        </thead>

        <tbody>

          {/* INPUT */}
          {InputRow && <InputRow />}

          {/* LABEL */}
          <tr className="border-t border-b border-gray-300  bg-[#ebf2fe]">
            <td colSpan={headers.length} className="px-3 py-1 text-[11px]">
              ▾ ITEMS
            </td>
          </tr>

          {/* DATA */}
          {DataRow && <DataRow />}

        </tbody>
      </table>
    </div>
  );
}