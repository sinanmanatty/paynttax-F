import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { branchData } from "../../data/branchData";
import { branchColumns } from "../../components/creation/branchColumns";
import type { Branch } from "../../types/creationTable";
import BranchForm from "../../components/creation/BranchForm";

export default function BranchPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="branch" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="branch"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Branch>
              columns={branchColumns}
              data={branchData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Branch"
      >
        <BranchForm />
      </RightDrawer>

    </Layout>
  );
}