import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { ledgerReportColumns } from "../../components/columns/ledgerReportColumns";

import { ledgerReportData } from "../../data/Reports/ledgerReportData";

import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function LedgerReportPage() {

    // ✅ TABLE FILTER
    const {
        filteredData,
        applyFilter,
    } = useTableFilter(
        ledgerReportData
    );

    // ✅ FILTER COLUMNS
    const filterColumns =
        ledgerReportColumns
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
                    type="ledger_report"
                />

                <MineWhiteBody>

                    {/* HEADER */}
                    <BillingHeaderCard
                        type="ledger_report"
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
                                ledgerReportColumns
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
                                "debit",
                                "credit",
                            ]}
                        />

                    </div>
                </MineWhiteBody>
            </div>
        </Layout>
    );
}