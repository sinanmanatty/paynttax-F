import { useEffect, useState } from "react";
import hotToast from "react-hot-toast";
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
import { superAdminContactErrors } from "../../utils/contactValidation";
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
import { platformPasswordError } from "../../utils/passwordPolicy";
import { apiErrorMessage, apiFieldErrors } from "../../utils/apiError";
import LoadErrorNotice from "../../components/common/LoadErrorNotice";

export default function SuperAdminPage() {
  const [superAdmins, setSuperAdmins] = useState<any[]>([]);
  // List load state: a failed load shows the error and Retry instead of an
  // empty table, so "no Super Admins" and "could not load" never look alike.
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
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
  // Field messages shown under the inputs (server 422/409, or the client check on submit).
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showAllFieldErrors, setShowAllFieldErrors] = useState(false);
  // Billing & territory settings of the Super Admin being edited (saved by UPDATE).
  const [ownerOriginal, setOwnerOriginal] = useState<CountryOwnerDraft>(ownerDraftFrom(null));
  const [ownerDraft, setOwnerDraft] = useState<CountryOwnerDraft>(ownerDraftFrom(null));

  // FETCH
  const fetchSuperAdmins = async () => {
    setLoading(true);
    setLoadError("");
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
      setLoadError(apiErrorMessage(error, "Could not load Super Admins."));
    } finally {
      setLoading(false);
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
    setFieldErrors({});
    setShowAllFieldErrors(false);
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
      setFieldErrors({});
      setShowAllFieldErrors(false);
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
    // Email and phone are checked before any request; messages show under the fields.
    const contactErrors = superAdminContactErrors(
      formData ?? {},
      formMode === "edit" ? selectedSuperAdmin : null,
    );
    if (Object.keys(contactErrors).length) {
      setFieldErrors(contactErrors);
      setShowAllFieldErrors(true);
      return;
    }

    // Check the password before any request, so an edit is never half-saved.
    // The platform rule (SA-08); the backend checks it again.
    if (formData?.password) {
      const passwordError = platformPasswordError(formData.password);
      if (passwordError || formData.password !== formData.confirmPassword) {
        setErrorMessage(passwordError || "Passwords do not match.");
        setErrorPopup(true);
        return;
      }
    }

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
    } catch (error) {
      // Field-level errors (invalid or duplicate email/phone/username) show
      // under their inputs; anything else goes to the error popup.
      const fields = apiFieldErrors(error);
      // The password routes name the field new_password; the form calls it password.
      if (fields.new_password && !fields.password) {
        fields.password = fields.new_password;
        delete fields.new_password;
      }
      if (Object.keys(fields).length) {
        setFieldErrors(fields);
        setShowAllFieldErrors(true);
        return;
      }
      // Always a string: a 422 list or object detail rendered as-is would crash the popup.
      setErrorMessage(apiErrorMessage(error, "Something went wrong."));

      setErrorPopup(true);
    }
  };

  // DELETE
  const handleDelete = async () => {
    try {
      await deleteSuperAdmin(selectedSuperAdmin.id);

      fetchSuperAdmins();

      setOpenDeletePopup(false);
    } catch (error) {
      setDeleteMessage(apiErrorMessage(error, "Something went wrong."));
    }
  };

  const handleConfirmStatus = async () => {
    if (statusSaving) return; // a second click while the first is running
    const suspending = pendingStatus === "Suspended";
    setStatusSaving(true);
    try {
      await updateSuperAdmin(selectedSuperAdmin.id, {
        status: pendingStatus,
      });
      hotToast.success(suspending ? "Super Admin suspended" : "Super Admin activated");
      setOpenStatusPopup(false);
      setOpenDrawer(false);
      fetchSuperAdmins();
    } catch (error) {
      hotToast.error(
        apiErrorMessage(
          error,
          suspending ? "Could not suspend the Super Admin." : "Could not activate the Super Admin.",
        ),
      );
      setOpenStatusPopup(false);
    } finally {
      setStatusSaving(false);
    }
  };

  const isCreateValid =
    formData?.fullName?.trim() &&
    formData?.username?.trim() &&
    formData?.email?.trim() &&
    formData?.country?.trim() &&
    formData?.password?.trim() &&
    formData?.confirmPassword?.trim() &&
    formData?.password === formData?.confirmPassword &&
    !platformPasswordError(formData?.password);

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
            {loadError ? (
              // min-h-80: keeps the table's place, so the search row does not stretch.
              <div className="min-h-80">
                <LoadErrorNotice
                  message={loadError}
                  onRetry={fetchSuperAdmins}
                  retrying={loading}
                />
              </div>
            ) : (
            <NormalTable
              cardsBelowDesktop
              columns={superAdminColumns}

              data={filteredData}

              loading={loading}

              emptyMessage={
                superAdmins.length === 0
                  ? "No Super Admins yet."
                  : "No Super Admins match the search."
              }

              pagination={true}

              fillHeight

              actions={{
                edit: true,

                delete: true,
              }}

              onActionClick={handleActionClick}
            />
            )}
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
          fieldErrors={fieldErrors}
          showAllErrors={showAllFieldErrors}
          onFieldChange={(field) =>
            setFieldErrors((current) => {
              if (!current[field]) return current;
              const next = { ...current };
              delete next[field];
              return next;
            })
          }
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
        confirmLoading={statusSaving}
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
