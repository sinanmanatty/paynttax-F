// pages/reports/UserActivityReportPage.tsx

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { userActivityData } from "../../data/Reports/userActivityData";

import userActivityColumns from "../../components/columns/userActivityColumns";

export default function UserActivityReportPage() {

    // ✅ TABLE FILTER
    const {
        filteredData,
        applyFilter,
    } = useTableFilter(userActivityData())

    // ✅ FILTER COLUMNS
    const filterColumns =
        userActivityColumns()
            .filter(
                (col) => col.key && col.label
            )
            .map((col) => ({
                key: col.key as string,
                label: col.label,
            }));
    return (
        <Layout>
            <div className="space-y-3">

                {/* BREADCRUMB */}
                <Breadcrumb
                    type="user_activity_report"
                />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="user_activity_report"
                    />

                    {/* SEARCH */}
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        showDate
                        onFilter={(filters) =>
                            applyFilter({
                                ...filters,

                                // ✅ REAL DATE FIELD
                                dateKey: "date",
                            })
                        }
                    />

                    {/* TABLE */}
                    <div className="p-4">

                        <NormalTable
                            columns={userActivityColumns()}
                            data={filteredData}
                            showActions
                            pagination={true}
                            actions={{
                                print: true,
                            }}
                        />

                    </div>

                </MineWhiteBody>
            </div>
        </Layout>
    );
}