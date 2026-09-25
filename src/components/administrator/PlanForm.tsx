// import { useState } from "react";

// export default function PlanForm() {

//   const [form, setForm] = useState({
//     planName: "",
//     price: "",
//     duration: "",

//     users: "",
//     branches: "",
//     stockLocations: "",

//     storage: "",

//     description: "",

//     status: "Active",
//   });

//   const handleChange = (
//     e: React.ChangeEvent<
//       HTMLInputElement |
//       HTMLSelectElement |
//       HTMLTextAreaElement
//     >
//   ) => {
//     setForm({
//       ...form,
//       [e.target.name]: e.target.value,
//     });
//   };

//   return (
//     <div className="flex flex-col h-full">

//       <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4 text-sm">

//         {/* PLAN NAME */}
//         <div>
//           <label>Plan Name</label>

//           <input
//             type="text"
//             name="planName"
//             placeholder="Plan Name"
//             className="input"
//             onChange={handleChange}
//           />
//         </div>

//         {/* PRICE */}
//         <div>
//           <label>Price</label>

//           <input
//             type="text"
//             name="price"
//             placeholder="Price"
//             className="input"
//             onChange={handleChange}
//           />
//         </div>

//         {/* DURATION */}
//         <div>
//           <label>Duration</label>

//           <Select
//             name="duration"
//             className="input"
//             onChange={handleChange}
//           >
//             <option value="">
//               Select Duration
//             </option>

//             <option value="Monthly">
//               Monthly
//             </option>

//             <option value="Yearly">
//               Yearly
//             </option>
//           </Select>
//         </div>

//         {/* USERS */}
//         <div>
//           <label>Allowed Users</label>

//           <input
//             type="text"
//             name="users"
//             placeholder="Users Limit"
//             className="input"
//             onChange={handleChange}
//           />
//         </div>

//         {/* BRANCHES */}
//         <div>
//           <label>Allowed Branches</label>

//           <input
//             type="text"
//             name="branches"
//             placeholder="Branch Limit"
//             className="input"
//             onChange={handleChange}
//           />
//         </div>

//         {/* STOCK_LOCATIONS */}
//         <div>
//           <label>Allowed Stock Locations</label>

//           <input
//             type="text"
//             name="stockLocations"
//             placeholder="Stock Location Limit"
//             className="input"
//             onChange={handleChange}
//           />
//         </div>

//         {/* STORAGE */}
//         <div>
//           <label>Storage Size</label>

//           <input
//             type="text"
//             name="storage"
//             placeholder="Storage"
//             className="input"
//             onChange={handleChange}
//           />
//         </div>

//         {/* DESCRIPTION */}
//         <div>
//           <label>Description</label>

//           <textarea
//             name="description"
//             rows={4}
//             placeholder="Plan Description"
//             className="input"
//             onChange={handleChange}
//           />
//         </div>

//         {/* STATUS */}
//         <div>
//           <label>Status</label>

//           <Select
//             name="status"
//             className="input"
//             onChange={handleChange}
//           >
//             <option value="Active">
//               Active
//             </option>

//             <option value="Suspended">
//               Suspended
//             </option>
//           </Select>
//         </div>

//       </div>
//     </div>
//   );
// }
