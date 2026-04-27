// src/pages/billing/BillingPage.tsx

import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import Layout from "../../components/layout/Layout";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import FilterForm from "../../components/Billing/FilterForm";
import ExpandableTransactionTable from "../../components/Billing/TransactionTable";

export default function BillingPage() {
    return (

        <Layout>
            <div className="p-4 space-y-2">

                {/* 1️⃣ TOP PATH */}
                <Breadcrumb type={"transaction_history"} />


                {/* 3️⃣ TABS */}
                <ModuleTabs type="billing" />

                {/* 4️⃣ MAIN CARD */}
                <div className="bg-white  rounded-xl shadow">

                    {/* HEADER (company + buttons) */}
                    <BillingHeaderCard type={"transaction_history"} />
                    <SearchAndNavigateRow />

                    {/* FORM */}
                    <div className="p-4 b space-y-4">
                        <FilterForm type={"transaction_history"} />
                        <div className="space-y-4">

                            {/* FULL WIDTH TABLE */}
                            <ExpandableTransactionTable type={"transaction_history"} />


                        </div>
                    </div>

                </div>
            </div>
        </Layout>
    );
}