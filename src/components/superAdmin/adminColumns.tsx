// export const adminColumns = [
//   {
//     key: "username",
//     label: "Username",
//   },

//   {
//     key: "fullName",
//     label: "Full Name",
//   },

//   {
//     key: "company",
//     label: "Company",
//   },

//   {
//     key: "email",
//     label: "Email",
//   },

//   {
//     key: "plan",
//     label: "Plan",
//   },

//   {
//     key: "allowedUsers",
//     label: "Users Limit",
//   },

//   {
//     key: "allowedBranches",
//     label: "Branches",
//   },

//   {
//     key: "expiry",
//     label: "Expiry",
//   },

//   {
//     key: "status",

//     label: "Status",

//     render: (row: any) => {

//       const statusStyles: any = {

//         Active:
//           "bg-green-100 text-green-700 border border-green-200",

//         Suspended:
//           "bg-red-100 text-red-700 border border-red-200",

//         Requested:
//           "bg-yellow-100 text-yellow-700 border border-yellow-200",

//         Rejected:
//           "bg-gray-200 text-gray-700 border border-gray-300",
//       };

//       return (

//         <div
//           className={`
//           inline-flex
//           items-center
//           justify-center
//           px-3
//           py-1
//           rounded-full
//           text-xs
//           font-semibold
//           min-w-[95px]
//           ${statusStyles[row.status]}
//         `}
//         >

//           {row.status}

//         </div>

//       );
//     },
//   },
// ];
