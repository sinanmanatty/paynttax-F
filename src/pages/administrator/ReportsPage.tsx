import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { superAdminReportColumns } from "../../components/administrator/reportColumns";

import { getSuperAdminReport } from "../../services/superAdminService";
import { exportTableToExcel } from "../../utils/exportToExcel";

export default function A_reportPage() {
  const [reportRows, setReportRows] = useState<any[]>([]);

  // LOAD REPORT
  const loadReport = async () => {
    try {
      const response = await getSuperAdminReport();

      const formattedData = (response.data || []).map((row: any) => ({
        ...row,

        // NUMBER FORMATTING
        revenue: Number(row.revenue || 0).toLocaleString(),
      }));

      setReportRows(formattedData);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const { filteredData, applyFilter } = useTableFilter(reportRows);

  const filterColumns = superAdminReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handleExport = () => {
    exportTableToExcel(filterColumns, filteredData, "SuperAdmin_Report");
  };

  return (
    <Layout>
      <div className="space-y-3">
        {/* BREADCRUMB */}
        <div className="print:hidden">
          <Breadcrumb type="A_report" />
        </div>

        <MineWhiteBody>
          {/* HEADER */}
          <div className="print:hidden">
            <BillingHeaderCard type="A_report" onAction={(action) => {
              if (action === "export") handleExport();
            }} />
          </div>

          {/* SEARCH */}
          <div className="print:hidden">
            <SearchAndNavigateRow
              columns={filterColumns}
              onFilter={(filters) => applyFilter(filters)}
            />
          </div>

          {/* TABLE */}
          <div className="p-4">
            <NormalTable
              columns={superAdminReportColumns}
              data={filteredData}
              pagination={true}
              actions={{
                print: true,
                edit: false,
                delete: false,
              }}
              onActionClick={(type) => {
                if (type === "print") {
                  window.print();
                }
              }}
            />
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
