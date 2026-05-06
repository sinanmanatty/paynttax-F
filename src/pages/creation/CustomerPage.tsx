import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { customerData } from "../../data/creations/customerData";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";
import type { Customer } from "../../types/creationTable";
import { customerColumns } from "../../components/creation/customerColumns";
import CustomerForm from "../../components/creation/CustomerForm";

export default function CustomerPage() {

    // ✅ FIXED
    const [openDrawer, setOpenDrawer] = useState(false);
    const [filteredData, setFilteredData] = useState(customerData);

    const filterColumns = customerColumns
        .filter((col) => col.key && col.label)
        .map((col) => ({
            key: col.key as string,
            label: col.label as string,
        }));

    const handleFilter = (filters: any) => {
        if (!filters) {
            setFilteredData(customerData);
            return;
        }

        let result = [...customerData];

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
            <div className=" space-y-3">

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
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        onFilter={handleFilter}
                    />

                    {/* TABLE */}
                    <div className="p-4 space-y-4">
                        <NormalTable<Customer>
                            columns={filterColumns}
                            data={filteredData}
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