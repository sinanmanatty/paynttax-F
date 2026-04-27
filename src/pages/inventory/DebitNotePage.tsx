import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import Layout from "../../components/layout/Layout";

import BillingForm from "../../components/Billing/FilterForm";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import ProductTable from "../../components/Billing/ProductTable";
import SummaryCard from "../../components/Billing/SummaryCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";

export default function DebitNotePage() {
  const type = "debit_note";

  return (
    <Layout>
      <div className="p-4 space-y-2">

        {/* TOP */}
        <Breadcrumb type="debit_note" />

        {/* ✅ FIXED: Inventory Tabs */}
        <ModuleTabs type="inventory" />

          <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard type={type} />

          <div className="p-4 space-y-4">

            {/* FORM */}
            <BillingForm type={type} />

            {/* SUMMARY BOXES */}
            <CreditSummaryCards type={type} />

            {/* TABLE */}
            <ProductTable type={type} />

            {/* RIGHT SIDE SUMMARY */}
            <div className="flex justify-end">
              <div className="w-[320px]">
                <SummaryCard type={type} />
              </div>
            </div>

          </div>

        </MineWhiteBody>
      </div>
    </Layout>
  );
}