// src/pages/inventory/PurchasePage.tsx

import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Layout from "../../components/layout/Layout";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import ExpandableAddProductTable from "../../components/Billing/TransactionTable";
import MineWhiteBody from "../../components/common/mineWhiteBody";

export default function PurchasePage() {
  return (
    <Layout>
      <div className="p-4 space-y-2">

        <Breadcrumb type="add_product" />

        <ModuleTabs type="inventory" />

        <MineWhiteBody>
          {/* HEADER (company + buttons) */}
          <BillingHeaderCard type={"add_product"} />
          <SearchAndNavigateRow />

          {/* FORM */}
          <div className="p-4 b space-y-4">
            <div className="space-y-4">

              {/* FULL WIDTH TABLE */}
              <ExpandableAddProductTable type={"add_product"} />


            </div>
          </div>

        </MineWhiteBody>
      </div>
    </Layout >
  );
}