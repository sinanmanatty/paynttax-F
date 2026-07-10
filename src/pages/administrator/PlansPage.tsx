// import { useState } from "react";

// import Layout from "../../components/layout/Layout";

// import Breadcrumb from "../../components/common/Breadcrumb";

// import MineWhiteBody from "../../components/common/mineWhiteBody";

// import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

// import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

// import NormalTable from "../../components/Billing/NormalTable";

// import RightDrawer from "../../components/common/RightDrawer";

// import { useTableFilter } from "../../components/hooks/useTableFilter";

// import { planColumns } from "../../components/administrator/planColumns";

// import { planData } from "../../data/administrator/planData";

// import PlanForm from "../../components/administrator/PlanForm";

// export default function PlansPage() {

//   const [openDrawer, setOpenDrawer] =
//     useState(false);

//   const {
//     filteredData,
//     applyFilter,
//   } = useTableFilter(planData);

//   const filterColumns =
//     planColumns
//       .filter((col) => col.key && col.label)
//       .map((col) => ({
//         key: col.key as string,
//         label: col.label as string,
//       }));

//   return (
//     <Layout>

//       <div className="space-y-3">

//         <Breadcrumb type="A_plan" />

//         <MineWhiteBody>

//           {/* HEADER */}
//           <BillingHeaderCard
//             type="A_plan"
//             onCreateClick={() =>
//               setOpenDrawer(true)
//             }
//           />

//           {/* FILTER */}
//           <SearchAndNavigateRow
//             columns={filterColumns}
//             onFilter={(filters) =>
//               applyFilter(filters)
//             }
//           />

//           {/* TABLE */}
//           <div className="p-4">

//             <NormalTable
//               columns={planColumns}
//               data={filteredData}
//               pagination={true}
//             />

//           </div>

//         </MineWhiteBody>

//       </div>

//       {/* DRAWER */}
//       <RightDrawer
//         open={openDrawer}
//         onClose={() =>
//           setOpenDrawer(false)
//         }
//         title="Create Plan"
//       >
//         <PlanForm />
//       </RightDrawer>

//     </Layout>
//   );
// }
