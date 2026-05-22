import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { salesReturnReportColumns } from "../../components/columns/salesReturnReportColumns";

import { salesReturnData } from "../../data/Reports/salesReturnReportData";

import { useNavigate } from "react-router-dom";

import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function SalesReturnReportPage() {

    const navigate =
        useNavigate();

    // ✅ TABLE FILTER
    const {
        filteredData,
        applyFilter,
    } = useTableFilter(
        salesReturnData
    );

    // ✅ FILTER COLUMNS
    const filterColumns =
        salesReturnReportColumns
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
                    type="sales_return_report"
                />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="sales_return_report"
                        onCreateClick={() =>
                            navigate(
                                "/user/billing/return"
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
                                dateKey: "salesReturnDate",
                            })
                        }
                    />

                    {/* TABLE */}
                    <div className="p-4">

                        <NormalTable
                            columns={
                                salesReturnReportColumns
                            }
                            data={filteredData}
                            expandable
                            showActions
                            pagination={true}
                            actions={{
                                print: true,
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