import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";
import { supplierData } from "../../data/supplierData";
import type { Supplier } from "../../types/creationTable";
import { supplierColumns } from "../../components/creation/supplierColumns";
import CustomerForm from "../../components/creation/CustomerForm";

export default function SupplierPage() {

    // ✅ FIXED
    const [openDrawer, setOpenDrawer] = useState(false);

    return (
        <Layout>
            <div className="p-4 space-y-3">

                <Breadcrumb type="supplier" />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="supplier"
                        onCreateClick={() => setOpenDrawer(true)}
                    />

                    {/* CARDS */}
                    <div className="p-4 border-b border-gray-200">
                        <CreditSummaryCards type={"supplier"} />
                    </div>

                    {/* SEARCH */}
                    <SearchAndNavigateRow />

                    {/* TABLE */}
                    <div className="p-4 space-y-4">
                        <NormalTable<Supplier>
                            columns={supplierColumns}
                            data={supplierData}
                        />
                    </div>

                </MineWhiteBody>

            </div>

            {/* ✅ DRAWER (YOU MISSED THIS) */}
            <RightDrawer
                open={openDrawer}
                onClose={() => setOpenDrawer(false)}
                title="Create Supplier"
            >
                <CustomerForm />
            </RightDrawer>

        </Layout>
    );
}