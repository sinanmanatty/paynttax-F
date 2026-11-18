import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { getPlatformOperators } from "../../services/adminService";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { superAdminColumns } from "../../components/administrator/superAdminColumns";
import SuperAdminForm from "../../components/administrator/SuperAdminForm";
import CountryOwnerSection, {
  ownerDraftChanged,
  ownerDraftFrom,
  type CountryOwnerDraft,
} from "../../components/subscription/CountryOwnerSection";
import { setCountryOwner } from "../../services/subscriptionService";
import {
  getAllSuperAdmins,
  createSuperAdmin,
  updateSuperAdmin,
  deleteSuperAdmin,
  changeSuperAdminPassword,
} from "../../services/superAdminService";

export default function SuperAdminPage() {
  const [superAdmins, setSuperAdmins] = useState<any[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [selectedSuperAdmin, setSelectedSuperAdmin] = useState<any>(null);
  const [formData, setFormData] = useState<any>(null);
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [deleteMessage, setDeleteMessage] = useState(
    "Are you sure you want to delete this Super Admin?",
  );
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [formKey, setFormKey] = useState(0);
  // Billing & territory settings of the Super Admin being edited (saved by UPDATE).
  const [ownerOriginal, setOwnerOriginal] = useState<CountryOwnerDraft>(ownerDraftFrom(null));
  const [ownerDraft, setOwnerDraft] = useState<CountryOwnerDraft>(ownerDraftFrom(null));

  // FETCH
  const fetchSuperAdmins = async () => {
    try {
      const response = await getAllSuperAdmins();
      // Last platform sign-in comes from the audit trail; a failure there must not hide the list.
      const lastLogin = await getPlatformOperators()
        .then((ops) => new Map(ops.map((o) => [o.id, o.lastLogin])))
        .catch(() => new Map<number, string | null>());
      setSuperAdmins(
        (response.data || []).map((row: any) => ({ ...row, last_login: lastLogin.get(row.id) ?? null })),
      );
    } catch (error) {
      console.log(error);
    }
  };
  useEffect(() => {
    fetchSuperAdmins();
  }, []);
  const { filteredData, applyFilter } = useTableFilter(superAdmins);

  const filterColumns = superAdminColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // CREATE BUTTON
  const handleCreateClick = () => {
    setFormMode("create");
    setSelectedSuperAdmin(null);
    setFormData(null);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  // TABLE ACTIONS
  const handleActionClick = (type: string, row: any) => {
    // EDIT
    if (type === "edit") {
      setFormMode("edit");
      setSelectedSuperAdmin({
        id: row.id,
        fullName: row.full_name,
        username: row.username,
        email: row.email,
        phone: row.phone,
        country: row.country,
        state: row.state,
        district: row.district,
        status: row.status,
      });
      setOwnerOriginal(ownerDraftFrom(row));
      setOwnerDraft(ownerDraftFrom(row));
      setFormData(null);
      setFormKey((key) => key + 1);
      setOpenDrawer(true);
    }

    // DELETE
    if (type === "delete") {
      setSelectedSuperAdmin(row);

      setDeleteMessage("Are you sure you want to delete this Super Admin?");

      setOpenDeletePopup(true);
    }
  };

  // SUBMIT
  const handleSubmit = async () => {
    try {
      // CREATE
      if (formMode === "create") {
        await createSuperAdmin({
          full_name: formData.fullName,
          username: formData.username,
          email: formData.email,
          phone: formData.phone,
          password: formData.password,
          country: formData.country,
          state: formData.state,
          district: formData.district,
        });
      }

      // UPDATE
      else {
        // UPDATE DETAILS
        await updateSuperAdmin(selectedSuperAdmin.id, {
          full_name: formData.fullName,
          username: formData.username,
          email: formData.email,
          phone: formData.phone,
          country: formData.country,
          state: formData.state,
          district: formData.district,
          status: formData.status,
        });

        // CHANGE PASSWORD
        if (formData.password) {
          await changeSuperAdminPassword(
            selectedSuperAdmin.id,

            formData.password,
          );
        }

        // BILLING & TERRITORY (country owner, invoicing details)
        if (ownerDraftChanged(ownerDraft, ownerOriginal)) {
          await setCountryOwner(selectedSuperAdmin.id, {
            is_owner: ownerDraft.is_owner,
            legal_name: ownerDraft.legal_name.trim() || null,
            tax_number: ownerDraft.tax_number.trim() || null,
          });
        }
      }
      fetchSuperAdmins();
      setSelectedSuperAdmin(null);
      setFormData(null);
      setFormMode("create");
      setOpenDrawer(false);
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Something went wrong.";

      setErrorMessage(message);

      setErrorPopup(true);

      console.log(error);
    }
  };

  // DELETE
  const handleDelete = async () => {
    try {
      await deleteSuperAdmin(selectedSuperAdmin.id);

      fetchSuperAdmins();

      setOpenDeletePopup(false);
    } catch (error: any) {
      setDeleteMessage(
        error?.response?.data?.detail || "Something went wrong.",
      );
    }
  };

  const handleConfirmStatus = async () => {
    try {
      await updateSuperAdmin(selectedSuperAdmin.id, {
        status: pendingStatus,
      });
      setOpenStatusPopup(false);
      setOpenDrawer(false);
      fetchSuperAdmins();
    } catch (error) {
      console.log(error);
    }
  };

  const isCreateValid =
    formData?.username?.trim() &&
    formData?.email?.trim() &&
    formData?.country?.trim() &&
    formData?.password?.trim() &&
    formData?.confirmPassword?.trim() &&
    formData?.password === formData?.confirmPassword;

  return (
    <Layout>
      <div className="flex min-h-[calc(100dvh-72px)] flex-col gap-3">
        <Breadcrumb type="Super_Admin" />

        <MineWhiteBody fillHeight>
          {/* HEADER */}
          <BillingHeaderCard
            type="Super_Admin"
            onCreateClick={handleCreateClick}
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          {/* TABLE */}
          <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
            <NormalTable
              cardsBelowDesktop
              columns={superAdminColumns}

              data={filteredData}

              pagination={true}

              fillHeight

              actions={{
                edit: true,

                delete: true,
              }}

              onActionClick={handleActionClick}
            />
          </div>
        </MineWhiteBody>
      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={
          formMode === "create" ? "Create Super Admin" : "Edit Super Admin"
        }
        onSubmit={handleSubmit}
        submitLabel={formMode === "create" ? "CREATE" : "UPDATE"}

        submitDisabled={formMode === "create" ? !isCreateValid : false}
      >
        <SuperAdminForm
          key={`${formMode}-${selectedSuperAdmin?.id ?? "new"}-${formKey}`}
          mode={formMode}
          initialData={selectedSuperAdmin}
          onSubmit={setFormData}
          onStatusChange={(status) => {
            setPendingStatus(status);
            setOpenStatusPopup(true);
          }}
        />
        {formMode === "edit" && selectedSuperAdmin && (
          <CountryOwnerSection
            country={formData?.country ?? selectedSuperAdmin.country}
            value={ownerDraft}
            onChange={setOwnerDraft}
          />
        )}
      </RightDrawer>

      {/* DELETE POPUP */}
      <DeleteConfirmPopup
        open={openDeletePopup}
        title="Delete Super Admin"
        message={deleteMessage}
        onClose={() => setOpenDeletePopup(false)}
        onConfirm={handleDelete}
      />

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={
          pendingStatus === "Suspended"
            ? "Suspend Super Admin"
            : "Unsuspend Super Admin"
        }
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this Super Admin?"
            : "Are you sure you want to unsuspend this Super Admin?"
        }
        onClose={() => setOpenStatusPopup(false)}
        onConfirm={handleConfirmStatus}
      />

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
