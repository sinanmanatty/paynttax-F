import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { taxReportColumns } from "../../components/columns/taxReportColumns";

import { taxReportData } from "../../data/Reports/taxReportData";

import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function TaxReportPage() {

    // ✅ TABLE FILTER
    const {
        filteredData,
        applyFilter,
    } = useTableFilter(
        taxReportData
    );

    // ✅ FILTER COLUMNS
    const filterColumns =
        taxReportColumns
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
                    type="tax_report"
                />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="tax_report"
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
                            columns={
                                taxReportColumns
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
                                "taxPercent",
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