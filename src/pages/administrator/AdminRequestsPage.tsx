// src/pages/administrator/AdminRequestsPage.tsx

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { adminRequestColumns } from "../../components/administrator/adminRequestColumns";

import { adminRequestData } from "../../data/administrator/adminRequestData";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

export default function AdminRequestsPage() {

    const {
        filteredData,
        applyFilter,
    } = useTableFilter(adminRequestData);

    const filterColumns =
        adminRequestColumns
            .filter(
                (col) =>
                    col.key && col.label
            )
            .map((col) => ({
                key: col.key as string,
                label: col.label as string,
            }));

    return (

        <Layout>

            <div className="space-y-3">

                <Breadcrumb type="Admin_Requests" />

                <MineWhiteBody>
                    {/* HEADER */}
                    <BillingHeaderCard
                        type="Admin_Requests"
                    />
                    {/* SEARCH */}
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        onFilter={(filters) =>
                            applyFilter(filters)
                        }
                    />

                    {/* TABLE */}
                    <div className="p-4">

                        <NormalTable
                            columns={adminRequestColumns}
                            data={filteredData}
                            pagination
                            expandable
                            actions={{
                                accept: true,
                                reject: true,
                                print: true,
                            }}

                            onActionClick={(
                                type,
                                row
                            ) => {

                                if (
                                    type === "accept"
                                ) {

                                    row.status =
                                        "Active";
                                }

                                if (
                                    type === "reject"
                                ) {

                                    row.status =
                                        "Rejected";
                                }
                            }}
                        />

                    </div>

                </MineWhiteBody>

            </div>

        </Layout>
    );
}