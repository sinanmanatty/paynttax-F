import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingForm from "../../components/Billing/FilterForm";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import Layout from "../../components/layout/Layout";

export default function PurchaseOrderPage() {
  return (
    <Layout>
      <div className="space-y-2">

        {/* TOP */}
        <Breadcrumb type="purchase_order" />

        {/* INVENTORY TABS */}
        <ModuleTabs type="inventory" />

        {/* MAIN CARD */}
        <div className="bg-white rounded-xl shadow">

          {/* HEADER */}
          <BillingHeaderCard type="purchase_order" />

          <div className="p-4 space-y-4">

            {/* FORM */}
            <BillingForm type="purchase_order" />

            <div className="space-y-4">

              {/* TABLE */}
              <ProductTable type="purchase_order" />

              {/* PAYMENT + SUMMARY */}
              <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">

                <div className="col-span-7">
                  <PaymentSection type="purchase_order" />
                </div>

                <div className="col-span-5">
                  <SummaryCard type="purchase_order" />
                </div>

              </div>

            </div>

          </div>
        </div>
      </div>
    </Layout>
  );
}