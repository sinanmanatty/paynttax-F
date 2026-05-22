import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { salesReportData } from "../../data/Reports/salesReportData.ts";

import { salesReportColumns } from "../../components/columns/salesReportColumns.ts";

import { useNavigate } from "react-router-dom";

import { useTableFilter } from "../../components/hooks/useTableFilter.ts";

export default function SalesReportPage() {

    const navigate =
        useNavigate();

    // ✅ TABLE FILTER
    const {
        filteredData,
        applyFilter,
    } = useTableFilter(
        salesReportData
    );

    // ✅ FILTER COLUMNS
    const filterColumns =
        salesReportColumns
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

                <Breadcrumb
                    type="sales_report"
                />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="sales_report"
                        onCreateClick={() =>
                            navigate(
                                "/user/billing"
                            )
                        }
                    />

                    {/* SEARCH */}
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        showDate
                        onFilter={(filters) =>
                            applyFilter({
                                ...filters,

                                // ✅ REAL DATE FIELD
                                dateKey: "salesDate",
                            })
                        }
                    />

                    {/* TABLE */}
                    <div className="p-4">

                        <NormalTable
                            columns={
                                salesReportColumns
                            }
                            data={filteredData}
                            expandable
                            showActions
                            pagination={true}
                            actions={{
                                print: true,
                                edit: true,
                                delete: true,
                            }}
                            showTotal
                            totalKeys={[
                                "netValue",
                                "taxAmount",
                                "netAmount",
                            ]}
                        />

                    </div>
                </MineWhiteBody>
            </div>
        </Layout>
    );
}