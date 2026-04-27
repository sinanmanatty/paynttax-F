import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { departmentData } from "../../data/departmentData";
import { departmentColumns } from "../../components/creation/departmentColumns";
import type { Department } from "../../types/creationTable";
import DepartmentForm from "../../components/creation/DepartmentForm";

export default function DepartmentPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="department" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="department"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Department>
              columns={departmentColumns}
              data={departmentData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Department"
      >
        <DepartmentForm />
      </RightDrawer>

    </Layout>
  );
}