import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import BankForm from "../../components/creation/BankForm";
import { bankColumns } from "../../components/creation/bankColumns";
import {
  getBanks,
  createBank,
  updateBank,
  checkBankEditable,
} from "../../services/creations/bankService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import type { Bank } from "../../types/creationTable";

export default function BankPage() {
  const [banks, setBanks] = useState<Bank[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedBank, setSelectedBank] = useState<Bank | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(banks);

  const loadBanks = async () => {
    try {
      const res = await getBanks();
      const rows = getResponseList<Bank>(res);
      if (import.meta.env.DEV) {
        console.log("[BankPage] raw response:", res);
        console.log("[BankPage] parsed rows:", rows.length, rows);
      }
      setBanks(rows);
    } catch (err) {
      console.log(err);
      if (import.meta.env.DEV) {
        console.error("[BankPage] load failed:", err);
      }
      setBanks([]);
    }
  };

  useEffect(() => {
    loadBanks();
  }, []);

  const filterColumns = bankColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreateBank = () => {
    setDrawerMode("create");
    setSelectedBank(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditBank = async (bank: Bank) => {
    try {
      await checkBankEditable(bank.id);
      setDrawerMode("edit");
      setSelectedBank(bank);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm("bank", {
      title: "Banks",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: Bank) => {
    openPrintForm("bank", {
      title: "Bank",
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        local_name: formData?.local_name || "",
        account_number: formData?.account_number || "",
        account_name: formData?.account_name || "",
        iban: formData?.iban || "",
        swift: formData?.swift || "",
        branch_name: formData?.branch_name || "",
        branch_address: formData?.branch_address || "",
        is_primary: formData?.is_primary ?? false,
        is_default: formData?.is_default ?? false,
      };

      if (drawerMode === "create") {
        await createBank(payload);
      } else {
        if (!selectedBank) return;
        await updateBank(selectedBank.id, payload);
      }

      loadBanks();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="bank" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="bank"
            onCreateClick={handleCreateBank}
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
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditBank(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Bank" : "Edit Bank"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <BankForm
          mode={drawerMode}
          initialData={selectedBank}
          setFormData={setFormData}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />
    </Layout>
  );
}
