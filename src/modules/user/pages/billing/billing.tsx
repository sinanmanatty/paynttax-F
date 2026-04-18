// src/pages/billing/BillingPage.tsx

import Breadcrumb from "../../../../components/common/Breadcrumb";
import ModuleTabs from "../../../../components/common/ModuleTabs";
import BillingHeaderCard from "../../../../components/Billing/BillingHeaderCard";
import BillingForm from "../../../../components/Billing/BillingForm";
import ProductTable from "../../../../components/Billing/ProductTable";
import PaymentSection from "../../../../components/Billing/PaymentSection";
import SummaryCard from "../../../../components/Billing/SummaryCard";
import Layout from "../../../../components/layout/Layout";

export default function BillingPage() {
  return (

    <Layout>
      <div className="p-4 space-y-2">

        {/* 1️⃣ TOP PATH */}
        <Breadcrumb />


        {/* 3️⃣ TABS */}
        <ModuleTabs />

        {/* 4️⃣ MAIN CARD */}
        <div className="bg-white  rounded-xl shadow">

          {/* HEADER (company + buttons) */}
          <BillingHeaderCard />

          {/* FORM */}
          <div className="p-4 b space-y-4">
            <BillingForm />

            <div className="space-y-4">

              {/* FULL WIDTH TABLE */}
              <ProductTable />

              {/* SPLIT SECTION */}
              <div className="grid grid-cols-12 gap-4">

                {/* LEFT SIDE (3/2) */}
                <div className="col-span-8 space-y-3">
                  <PaymentSection />
                </div>

                {/* RIGHT SIDE (3/1) */}
                <div className="col-span-4">
                  <SummaryCard />
                </div>

              </div>

            </div>
          </div>

        </div>
      </div>
    </Layout>
  );
}