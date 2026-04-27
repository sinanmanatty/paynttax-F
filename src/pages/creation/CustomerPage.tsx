import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { customerData } from "../../data/customerData";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";
import type { Customer } from "../../types/creationTable";
import { customerColumns } from "../../components/creation/customerColumns";
import CustomerForm from "../../components/creation/CustomerForm";

export default function CustomerPage() {

    // ✅ FIXED
    const [openDrawer, setOpenDrawer] = useState(false);

    return (
        <Layout>
            <div className="p-4 space-y-3">

                <Breadcrumb type="customer" />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="customer"
                        onCreateClick={() => setOpenDrawer(true)}
                    />

                    {/* CARDS */}
                    <div className="p-4 border-b border-gray-200">
                        <CreditSummaryCards type={"customer"} />
                    </div>

                    {/* SEARCH */}
                    <SearchAndNavigateRow />

                    {/* TABLE */}
                    <div className="p-4 space-y-4">
                        <NormalTable<Customer>
                            columns={customerColumns}
                            data={customerData}
                        />          </div>

                </MineWhiteBody>

            </div>

            {/* ✅ DRAWER (YOU MISSED THIS) */}
            <RightDrawer
                open={openDrawer}
                onClose={() => setOpenDrawer(false)}
                title="Create Employee"
            >
                <CustomerForm />
            </RightDrawer>

        </Layout>
    );
}