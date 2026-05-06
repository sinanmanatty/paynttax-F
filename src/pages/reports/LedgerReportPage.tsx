import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { ledgerReportColumns } from "../../components/columns/ledgerReportColumns";
import { ledgerReportData } from "../../data/Reports/ledgerReportData";
import { useTableFilter } from "../../components/common/useTableFilter";

export default function LedgerReportPage() {
    const { filteredData, applyFilter } = useTableFilter(ledgerReportData);

    const filterColumns = ledgerReportColumns.map((col) => ({
        key: col.key as string,
        label: col.label,
    }));

    return (
        <Layout>
            <div className="space-y-3">
                <Breadcrumb type="ledger_report" />

                <MineWhiteBody>
                    <BillingHeaderCard
                        type="ledger_report"
                    />
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        onFilter={applyFilter}
                        showDate
                    />

                    <div className="p-4">
                        <NormalTable
                            columns={ledgerReportColumns}
                            data={filteredData}
                            expandable
                            showActions
                            actions={{ print: true, delete: true }}
                            showTotal
                            totalKeys={["debit", "credit"]} />
                    </div>
                </MineWhiteBody>
            </div>
        </Layout>
    );
}