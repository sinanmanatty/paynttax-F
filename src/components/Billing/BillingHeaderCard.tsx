// // components/billing/BillingHeaderCard.tsx

// import type { PageType } from "../../types/pageTypes";
// interface Props {
//   type?: PageType;
//   onCreateClick?: () => void; // 👈 ADD THIS
// }
// import { Printer, Download, Upload, Send, Plus } from "lucide-react";

// export default function BillingHeaderCard({
//   type = "billing",
//   onCreateClick,
// }: Props) {
//   return (
//     <div className="flex justify-between items-start p-4  border-gray-200 r overflow-hidden border-b">

//       {/* LEFT */}
//       <div>
//         <h2 className="text-lg font-semibold">
//           {type === "billing"
//             ? "Billing"
//             : type === "transaction_history"
//               ? "Transaction History"
//               : type === "sales_return"
//                 ? "Sales Return"
//                 : type === "quotation"
//                   ? "Quotation"
//                   : type === "sales_order"
//                     ? "Sales Order"
//                     : type === "delivery_note"
//                       ? "Delivery Note"
//                       : type === "proforma_invoice"
//                         ? "Proforma Invoice"
//                         : type === "credit_note"
//                           ? "Credit Note"
//                           : type === "debit_note"
//                             ? "Debit Note"
//                             : type === "purchase"
//                               ? "Purchase"
//                               : type === "purchase_return"
//                                 ? "Purchase Return"
//                                 : type === "purchase_order"
//                                   ? "Purchase Order"
//                                   : type === "add_product"
//                                     ? "Add Product"
//                                     : type === "customer"
//                                       ? "Customer"
//                                       : type === "supplier"
//                                         ? "Supplier"
//                                         : type === "employee"
//                                           ? "Employee"
//                                           : type === "bank"
//                                             ? "Bank"
//                                             : type === "unit"
//                                               ? "Unit"
//                                               : type === "category"
//                                                 ? "Category"
//                                                 : type === "ledger"
//                                                   ? "Ledger"
//                                                   : type === "account_group"
//                                                     ? "Account Group"
//                                                     : type === "branch"
//                                                       ? "Branch"
//                                                       : type === "vehicle"
//                                                         ? "Vehicle"
//                                                         : type === "warehouse"
//                                                           ? "Warehouse"
//                                                           : type === "counter"
//                                                             ? "Counter"
//                                                             : type === "department"
//                                                               ? "Department"
//                                                               : "Billing"
//           }
//         </h2>

//         <p className="font-medium text-sm text-gray-600">ABC Trading Co.</p>

//         <p className="text-xs text-gray-500">
//           Branch: Dubai Main · +971 4 000 000 · billing@abctrading.com
//         </p>
//       </div>

//       {/* RIGHT */}
//       <div className="flex gap-2">

//         {/* billing */}
//         {type === "billing" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Drafts</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>
//           </>
//         )}

//         {/* sales_return */}
//         {type === "sales_return" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>

//           </>
//         )}

//         {/* quotation */}
//         {type === "quotation" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ New Product</button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Drafts</button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//           </>
//         )}

//         {/* sales_order */}
//         {type === "sales_order" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Drafts</button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>

//           </>
//         )}

//         {/* delivery_note */}
//         {type === "delivery_note" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Drafts</button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>

//           </>
//         )}

//         {/* proforma_invoice */}
//         {type === "proforma_invoice" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Drafts</button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>
//           </>
//         )}

//         {/* credit_note */}
//         {type === "credit_note" && (
//           <div className="flex gap-2">
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">History</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Customer Summary</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>
//           </div>
//         )}

//         {/* purchase */}
//         {type === "purchase" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ New Product</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Drafts</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>
//           </>
//         )}

//         {/* purchase_return */}
//         {type === "purchase_return" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>
//           </>
//         )}


//         {/* purchase_order */}
//         {type === "purchase_order" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>

//           </>
//         )}

//         {/* debit_note */}
//         {type === "debit_note" && (
//           <>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               History
//             </button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">
//               Supplier Summary
//             </button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>

//           </>
//         )}

//         {/* transaction_history */}
//         {type === "transaction_history" && (
//           <>
//             <div className="flex text-[#0146AD] gap-2">
//               <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Export</button>
//               <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Send</button>
//               <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>
//             </div>   </>
//         )}

//         {/* add_product */}
//         {type === "add_product" && (
//           <div className="flex text-[#0146AD] gap-2">
//             <button className="btn-blue text-xs">
//               + Create
//             </button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Drafts</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Export</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">+ Quick Create</button>
//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>

//           </div>
//         )}

//         {/* stock */}
//         {type === "stock" && (
//           <div className="flex gap-2">

//             {/* EXPORT */}
//             <button className="border border-[#0146AD] text-[#0146AD] px-3 py-1 rounded-md text-xs flex items-center gap-1">
//               Export
//             </button>

//             {/* PURCHASE */}
//             <button className="bg-[#0146AD] text-white px-3 py-1 rounded-md text-xs flex items-center gap-1">
//               + Purchase
//             </button>

//             <button className="border border-[#0146AD] text-[#0146AD] rounded-md px-2">Refresh</button>

//           </div>
//         )}

//         {/* customer */}
//         {type === "customer" && (
//           <div className="flex gap-2">

//             <button className=" btn-blue  flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className=" btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className=" btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button className=" btn-blue flex items-center gap-1">
//               <Send size={14} /> Send
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* supplier */}
//         {type === "supplier" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Send size={14} /> Send
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* employee */}
//         {type === "employee" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* bank */}
//         {type === "bank" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* unit */}
//         {type === "unit" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* category */}
//         {type === "category" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* ledger */}
//         {type === "ledger" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* account-group  */}
//         {type === "account_group" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* branch  */}
//         {type === "branch" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* vehicle  */}
//         {type === "vehicle" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* warehouse  */}
//         {type === "warehouse" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//         {/* counter  */}
//         {type === "counter" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}
        
//         {/* department  */}
//         {type === "department" && (
//           <div className="flex gap-2">

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Printer size={14} /> Print
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Download size={14} /> Export
//             </button>

//             <button className="btn-outline btn-blue flex items-center gap-1">
//               <Upload size={14} /> Import
//             </button>

//             <button
//               onClick={onCreateClick}
//               className="btn-blue flex items-center gap-1"
//             >
//               <Plus size={14} /> Create
//             </button>

//           </div>
//         )}

//       </div>

//     </div>
//   );
// }

// components/billing/BillingHeaderCard.tsx

import type { PageType } from "../../types/pageTypes";
import { headerActions } from "../../config/headerActions";
import { pageTitles } from "../../config/pageTitles";
import ActionButton from "../common/ActionButton";

interface Props {
  type?: PageType;
  onCreateClick?: () => void;
}

export default function BillingHeaderCard({
  type = "billing",
  onCreateClick,
}: Props) {
  const actions = headerActions[type] || [];

  return (
    <div className="flex justify-between items-start p-4 border-b border-gray-200">

      {/* LEFT */}
      <div>
        <h2 className="text-lg font-semibold">
          {pageTitles[type]}
        </h2>

        <p className="text-sm text-gray-600">ABC Trading Co.</p>

        <p className="text-xs text-gray-500">
          Branch: Dubai Main · +971 4 000 000
        </p>
      </div>

      {/* RIGHT */}
      <div className="flex gap-2 flex-wrap">
        {actions.map((btn, i) => (
          <ActionButton
            key={i}
            label={btn.label}
            icon={btn.icon}
            variant={btn.variant}
            onClick={btn.label === "Create" ? onCreateClick : undefined}
          />
        ))}
      </div>
    </div>
  );
}