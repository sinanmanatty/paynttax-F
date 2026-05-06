import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { taxReportColumns } from "../../components/columns/taxReportColumns";
import { taxReportData } from "../../data/Reports/taxReportData";
import { useTableFilter } from "../../components/common/useTableFilter";

export default function TaxReportPage() {
    const { filteredData, applyFilter } = useTableFilter(taxReportData);

    const filterColumns = taxReportColumns.map((col) => ({
        key: col.key as string,
        label: col.label,
    }));

    return (
        <Layout>
            <div className="space-y-3">
                <Breadcrumb type="tax_report" />

                <MineWhiteBody>
                    <BillingHeaderCard
                        type="tax_report"
                    />
                    <SearchAndNavigateRow
                        columns={filterColumns}
                        onFilter={applyFilter}
                        showDate
                    />

                    <div className="p-4">
                        <NormalTable
                            columns={taxReportColumns}
                            data={filteredData}
                            expandable
                            showActions
                            actions={{ print: true, delete: true }}
                            showTotal
                            totalKeys={["taxPercent", "taxAmount", "netAmount"]}
                        />
                    </div>
                </MineWhiteBody>
            </div>
        </Layout>
    );
}