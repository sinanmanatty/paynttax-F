// pages/billing/TransactionHistoryPage.tsx

import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { transactionColumns } from "../../components/columns/TransactionColumns";

import { transactionData } from "../../data/transactionData";

import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function TransactionHistoryPage() {
  const navigate = useNavigate();

  const { filteredData, applyFilter } = useTableFilter(transactionData);

  const filterColumns = transactionColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintTransaction = (row: any) => {
    navigate("/settings/print", {
      state: {
        printType: "invoice",
        printData: row,
        sourcePage: "transaction_history",
      },
    });
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="transaction_history" />

        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard type="transaction_history" />

          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,
                dateKey: "date",
              })
            }
          />

          <div className="p-4 space-y-4">
            <NormalTable
              columns={transactionColumns}
              data={filteredData}
              expandable
              pagination={true}
              actions={{
                print: true,
                edit: false,
                delete: false,
              }}
              onActionClick={(type, row) => {
                if (type === "print") {
                  handlePrintTransaction(row);
                }
              }}
            />
          </div>
        </div>
      </div>
    </Layout>
  );
}
