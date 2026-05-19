import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingForm from "../../components/Billing/FilterForm";
import ProductTable from "../../components/Billing/ProductTable";
import SummaryCard from "../../components/Billing/SummaryCard";
import PaymentSection from "../../components/Billing/PaymentSection";

export default function SalesReturnPage() {
  return (
    <Layout>
      <div className=" space-y-2">
        <Breadcrumb type={"sales_return"} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          {/* 🔥 PASS TYPE */}
          <BillingHeaderCard type="sales_return" />

          <div className="p-4 space-y-4">
            <BillingForm type="sales_return" />

            <div className="space-y-4">
              <ProductTable type="sales_return" />

              <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
                <div className="col-span-7 space-y-3">
                  <PaymentSection type="sales_return" />
                </div>

                {/* RIGHT */}
                <div className="col-span-5 flex flex-col justify-end">
                  <SummaryCard type="sales_return" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}