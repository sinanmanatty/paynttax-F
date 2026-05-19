import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingForm from "../../components/Billing/FilterForm";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";

export default function QuotationPage() {
  const type = "quotation";

  return (
    <Layout>
      <div className=" space-y-2">

        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type={type} />

          <div className="p-4 space-y-4">
            <BillingForm type={type} />

            <div className="space-y-4">
              <ProductTable type={type} />

              <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">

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
      </div>
    </Layout>
  );
}