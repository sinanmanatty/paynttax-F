// src/pages/inventory/PurchasePage.tsx

import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Layout from "../../components/layout/Layout";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import ExpandableAddProductTable from "../../components/Billing/TransactionTable";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";

export default function StockPage() {
  return (
    <Layout>
      <div className="p-4 space-y-2">

        <Breadcrumb type="stock" />

        <ModuleTabs type="inventory" />

        <MineWhiteBody>
          {/* HEADER (company + buttons) */}
          <BillingHeaderCard type={"stock"} />
          <div className="p-4 border-b border-gray-200">
            <CreditSummaryCards type={"stock"} />
          </div>
          <SearchAndNavigateRow />

          {/* FORM */}
          <div className="p-4 b space-y-4">
            <div className="space-y-4">

              {/* FULL WIDTH TABLE */}
              <ExpandableAddProductTable type={"stock"} />


            </div>
          </div>

        </MineWhiteBody>
      </div>
    </Layout >
  );
}