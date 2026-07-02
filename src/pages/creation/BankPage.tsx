import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { bankData } from "../../data/creations/bankData";
import { bankColumns } from "../../components/creation/bankColumns";

import type { Bank } from "../../types/creationTable";

import BankForm from "../../components/creation/BankForm";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function BankPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(bankData);

  const filterColumns = bankColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintClick = () => {
    openPrintForm("bank", {
      title: "Banks",
      columns: [
        { key: "bankName", label: "Bank Name" },
        { key: "branch", label: "Branch" },
        { key: "accountNumber", label: "Account Number" },
        { key: "ifscCode", label: "IFSC Code" },
      ],
      rows: filteredData,
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="bank" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="bank"
            onCreateClick={() => setOpenDrawer(true)}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Bank>
              columns={bankColumns}
              data={filteredData}
              pagination={true}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Bank"
      >
        <BankForm />
      </RightDrawer>
    </Layout>
  );
}