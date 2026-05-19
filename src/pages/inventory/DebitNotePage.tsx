import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import Layout from "../../components/layout/Layout";

import BillingForm from "../../components/Billing/FilterForm";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import ProductTable from "../../components/Billing/ProductTable";
import SummaryCard from "../../components/Billing/SummaryCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import PaymentSection from "../../components/Billing/PaymentSection";

export default function DebitNotePage() {
  const type = "debit_note";

  return (
    <Layout>
      <div className="space-y-2">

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

             <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">

                <div className="col-span-7">
                  <PaymentSection type={type} />
                </div>

                <div className="col-span-5">
                  <SummaryCard type={type}/>
                </div>

              </div>

          </div>

        </MineWhiteBody>
      </div>
    </Layout>
  );
}