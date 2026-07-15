import { useNavigate } from "react-router-dom";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import Layout from "../../components/layout/Layout";

import BillingForm from "../../components/Billing/FilterForm";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import ProductTable from "../../components/Billing/ProductTable";
import SummaryCard from "../../components/Billing/SummaryCard";
import PaymentSection from "../../components/Billing/PaymentSection";

export default function CreditNotePage() {
  const navigate = useNavigate();
  const type = "credit_note";

  return (
    <Layout>
      <div className=" space-y-2">
        {/* ✅ FIX 1 */}
        <Breadcrumb type={"credit_note"} />

        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard type={type} showDropdownControls={false} onPrintClick={() => navigate("/settings/print")} />

          <div className="p-4 space-y-4">
            {/* TOP FILTER FORM */}
            <BillingForm type={type} />

            {/* SUMMARY BOXES */}
            <CreditSummaryCards />

            {/* TABLE */}
            <ProductTable type={type} />

            {/* ✅ BOTTOM SECTION (ONLY RIGHT SIDE LIKE IMAGE) */}

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe] ">
              {/* LEFT */}
              <div className="col-span-7 space-y-3">
                <PaymentSection type={type} />
              </div>

              {/* RIGHT */}
              <div className="col-span-5 flex flex-col justify-end">
                <SummaryCard type={type} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
