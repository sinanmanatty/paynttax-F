import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import Layout from "../../components/layout/Layout";

import BillingForm from "../../components/Billing/FilterForm";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import ProductTable from "../../components/Billing/ProductTable";
import SummaryCard from "../../components/Billing/SummaryCard";

export default function CreditNotePage() {
  const type = "credit_note";

  return (
    <Layout>
      <div className="p-4 space-y-2">

        {/* ✅ FIX 1 */}
        <Breadcrumb type={"credit_note"} />

        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type={type} />

          <div className="p-4 space-y-4">

            {/* TOP FILTER FORM */}
            <BillingForm type={type} />

            {/* SUMMARY BOXES */}
            <CreditSummaryCards />

            {/* TABLE */}
            <ProductTable type={type} />

            {/* ✅ BOTTOM SECTION (ONLY RIGHT SIDE LIKE IMAGE) */}
            <div className="flex justify-end">
              <div className="w-[300px]">
                <SummaryCard type={type} />
              </div>
            </div>

          </div>

        </div>
      </div>
    </Layout>
  );
}