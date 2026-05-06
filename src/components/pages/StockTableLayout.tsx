import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";

import { stockColumns } from "../../components/columns/stockColumns";
import { stockData } from "../../data/stockData";
import { useTableFilter } from "../../components/common/useTableFilter";
import { useState } from "react";
import ModuleTabs from "../common/ModuleTabs";

export default function StockTableLayout({
    breadcrumbType,
    showTabs = false,
}: {
    breadcrumbType: "stock" | "stock_report";
    showTabs?: boolean;
}) {
    const [statusFilter, setStatusFilter] = useState<string | null>(null);

    const { filteredData, applyFilter } = useTableFilter(stockData);

    const filterColumns = stockColumns.map((col) => ({
        key: col.key as string,
        label: col.label,
    }));

    const finalData = statusFilter
        ? filteredData.filter((item) => item.status === statusFilter)
        : filteredData;

    const counts = {
        inStock: stockData.filter((i) => i.status === "IN STOCK").length,
        lowStock: stockData.filter((i) => i.status === "LOW STOCK").length,
        outStock: stockData.filter((i) => i.status === "OUT OF STOCK").length,
    };

    return (
        <div>
            <div className="mb-2">
                <Breadcrumb type={breadcrumbType} />
            </div>

            {showTabs && (
                <div className=" mb-2"> {/* 👈 FIX GAP HERE */}
                    <ModuleTabs type="inventory" />
                </div>
            )}

            <MineWhiteBody>
                <BillingHeaderCard type={breadcrumbType} />
                {/* CARDS */}
                <div className="p-4 border-b border-gray-200">
                    <CreditSummaryCards
                        type="stock"
                        counts={counts}
                        onFilterClick={(status) => setStatusFilter(status)}
                    />
                </div>

                {/* FILTER */}
                <SearchAndNavigateRow
                    columns={filterColumns}
                    onFilter={applyFilter}
                />

                {/* TABLE */}
                <div className="p-4">
                    <NormalTable
                        columns={stockColumns}
                        data={finalData}
                        expandable
                        showActions
                        actions={{ print: true }}
                        showTotal
                        totalKeys={["stock", "stockValue"]}
                    />
                </div>
            </MineWhiteBody>
        </div>
    );
}