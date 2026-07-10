// import { formConfig } from "../../config/formConfig";
// import FormField from "../common/FormField";

// interface Props {
//   type: string;
//   formState?: Record<string, any>;
//   onFormChange?: (key: string, value: any) => void;
// }

// export default function FormRenderer({ type, formState = {}, onFormChange }: Props) {
//   const config = formConfig[type] || formConfig.billing;

//   // ── Stock custom UI (unchanged) ────────────────────────────────────────────
//   if (config.custom === "stock") {
//     return (
//       <div className="space-y-3">
//         <div className="flex justify-between">
//           <input className="input w-[250px]" placeholder="Search..." />
//           <div className="text-xs flex gap-2">
//             <span>1</span>
//             <span className="bg-blue-600 text-white px-2">2</span>
//           </div>
//         </div>
//         <div className="grid grid-cols-4 gap-3">
//           <select className="input"><option>Category</option></select>
//           <select className="input"><option>Status</option></select>
//         </div>
//       </div>
//     );
//   }

//   // ── Normal forms ───────────────────────────────────────────────────────────
//   return (
//     <div className="space-y-3">
//       {config.sections ? (
//         config.sections.map((sec: any, i: number) => (
//           <div key={i} className={`grid grid-cols-${config.grid} gap-3`}>
//             {sec.fields.map((f: any, j: number) => (
//               <FormField
//                 key={j}
//                 field={f}
//                 formState={formState}
//                 onFormChange={onFormChange}
//               />
//             ))}
//           </div>
//         ))
//       ) : (
//         <div className={`grid grid-cols-${config.grid} gap-3`}>
//           {config.fields.map((f: any, i: number) => (
//             <div key={i} className={f.colSpan ? `col-span-${f.colSpan}` : ""}>
//               <FormField
//                 field={f}
//                 formState={formState}
//                 onFormChange={onFormChange}
//               />
//             </div>
//           ))}
//         </div>
//       )}
//     </div>
//   );
// }
