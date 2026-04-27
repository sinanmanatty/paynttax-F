import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { employeeData } from "../../data/employeeData";
import { employeeColumns } from "../../components/creation/employeeColumns";
import type { Employee } from "../../types/creationTable";
import EmployeeForm from "../../components/creation/employeeForm";

export default function EmployeePage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="employee" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="employee"
            onCreateClick={() => setOpenDrawer(true)}
          />

          {/* CARDS */}
          <div className="p-4 border-b border-gray-200">
            <CreditSummaryCards type={"employee"} />
          </div>

          {/* SEARCH */}
          <SearchAndNavigateRow />

          {/* TABLE */}
          <div className="p-4 space-y-4">
            <NormalTable<Employee>
              columns={employeeColumns}
              data={employeeData}
            />
          </div>

        </MineWhiteBody>

      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Employee"
      >
        <EmployeeForm />
      </RightDrawer>

    </Layout>
  );
}