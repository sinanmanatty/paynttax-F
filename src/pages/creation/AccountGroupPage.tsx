import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import AccountGroupForm from "../../components/creation/AccountGroupForm";
import { accountGroupColumns } from "../../components/creation/accountGroupColumns";
import {
  getAccountGroups,
  createAccountGroup,
  updateAccountGroup,
  checkAccountGroupEditable,
} from "../../services/creations/accountGroupService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import type { AccountGroup } from "../../types/creationTable";

export default function AccountGroupPage() {
  const [accountGroups, setAccountGroups] = useState<AccountGroup[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedGroup, setSelectedGroup] = useState<AccountGroup | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(accountGroups);

  const loadAccountGroups = async () => {
    try {
      const res = await getAccountGroups();
      setAccountGroups(getResponseList<AccountGroup>(res));
    } catch (err) {
      console.log(err);
      setAccountGroups([]);
    }
  };

  useEffect(() => {
    loadAccountGroups();
  }, []);

  const filterColumns = accountGroupColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const handleCreateGroup = () => {
    setDrawerMode("create");
    setSelectedGroup(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditGroup = async (group: AccountGroup) => {
    try {
      await checkAccountGroupEditable(group.id);
      setDrawerMode("edit");
      setSelectedGroup(group);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm("account_group", {
      title: "Account Groups",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  const handlePrintRow = (row: AccountGroup) => {
    openPrintForm("account_group", {
      title: "Account Group",
      columns: filterColumns,
      rows: [row],
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        local_name: formData?.local_name || "",
        parent: formData?.parent || "",
        account_type: formData?.account_type || "",
        is_default: formData?.is_default ?? false,
      };

      if (drawerMode === "create") {
        await createAccountGroup(payload);
      } else {
        if (!selectedGroup) return;
        await updateAccountGroup(selectedGroup.id, payload);
      }

      loadAccountGroups();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="account_group" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="account_group"
            onCreateClick={handleCreateGroup}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<AccountGroup>
              columns={accountGroupColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditGroup(row);
                if (type === "print") handlePrintRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={
          drawerMode === "create"
            ? "Create Account Group"
            : "Edit Account Group"
        }
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <AccountGroupForm
          mode={drawerMode}
          initialData={selectedGroup}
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
