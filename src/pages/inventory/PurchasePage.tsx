// src/pages/inventory/PurchasePage.tsx

import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingForm from "../../components/Billing/FilterForm";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import Layout from "../../components/layout/Layout";

export default function PurchasePage() {
  return (
    <Layout>
      <div className="p-4 space-y-2">

        <Breadcrumb type="purchase" />

        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type="purchase" />

          <div className="p-4 space-y-4">

            <BillingForm type="purchase" />

            <div className="space-y-4">

              <ProductTable type="purchase" />

              <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">

                <div className="col-span-8">
                  <PaymentSection type="purchase" />
                </div>

                <div className="col-span-4">
                  <SummaryCard type="purchase" />
                </div>

              </div>

            </div>

          </div>
        </div>
      </div>
    </Layout>
  );
}