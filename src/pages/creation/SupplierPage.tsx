import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";
import { supplierData } from "../../data/creations/supplierData";
import type { Supplier } from "../../types/creationTable";
import { supplierColumns } from "../../components/creation/supplierColumns";
import CustomerForm from "../../components/creation/CustomerForm";

export default function SupplierPage() {

    const [openDrawer, setOpenDrawer] = useState(false);
    const [filteredData, setFilteredData] = useState(supplierData);

    const filterColumns = supplierColumns
        .filter((col) => col.key && col.label)
        .map((col) => ({
            key: col.key as string,
            label: col.label as string,
        }));

    const handleFilter = (filters: any) => {
        if (!filters) {
            setFilteredData(supplierData);
            return;
        }

        let result = [...supplierData];

        if (filters.type && filters.value) {
            result = result.filter((item: any) =>
                item[filters.type]
                    ?.toString()
                    .toLowerCase()
                    .includes(filters.value.toLowerCase())
            );
        }

        setFilteredData(result);
    };
    return (
        <Layout>
            <div className="space-y-3">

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
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        onFilter={handleFilter}
                    />

                    {/* TABLE */}
                    <div className="p-4 space-y-4">
                        <NormalTable<Supplier>
                            columns={filterColumns}
                            data={filteredData}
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