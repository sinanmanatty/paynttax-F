import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { categoryData } from "../../data/categoryData";
import { categoryColumns } from "../../components/creation/categoryColumns";
import type { Category } from "../../types/creationTable";
import CategoryForm from "../../components/creation/CategoryForm";

export default function CategoryPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="category" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="category"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Category>
              columns={categoryColumns}
              data={categoryData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Category"
      >
        <CategoryForm />
      </RightDrawer>

    </Layout>
  );
}