import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { companyColumns } from "../../components/superAdmin/companyColumns";
import CompanyForm from "../../components/superAdmin/AdminForm";
import AdminExpandedDetails from "../../components/superAdmin/AdminExpandedDetails";
import CompanySubscriptionPanel from "../../components/subscription/CompanySubscriptionPanel";
import {
  getAllAdmins,
  createAdmin,
  updateAdmin,
  changeAdminPassword,
} from "../../services/adminService";
import { getMyProfile } from "../../services/profileService";
import { companyApiError, validateCompanyForm } from "./companyFormValidation";
import { PLATFORM_MIN_PASSWORD_LENGTH, passwordPolicyError } from "../../utils/passwordPolicy";

export default function AdminPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [admins, setAdmins] = useState<any[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedAdmin, setSelectedAdmin] = useState<any>(null);
  const [formKey, setFormKey] = useState(0);
  const [openSuspendPopup, setOpenSuspendPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [openErrorPopup, setOpenErrorPopup] = useState(false);
  const [saving, setSaving] = useState(false);
  // Company whose subscription drawer is open (null = closed).
  const [subscriptionAdmin, setSubscriptionAdmin] = useState<any>(null);
  const savingRef = useRef(false);
  // This SuperAdmin's own country -- Admin.country is inherited from it
  // server-side on creation (see adminRouteHandler.create_admin_handler),
  // so the Admin creation form uses it purely to preview which currency
  // will be assigned by default.
  const [superAdminCountry, setSuperAdminCountry] = useState<string | null>(null);

  useEffect(() => {
    getMyProfile()
      .then((res) => setSuperAdminCountry(res.data?.country || null))
      .catch(() => setSuperAdminCountry(null));
  }, []);

  // LOAD ADMINS
  const loadAdmins = async () => {
    try {
      const response = await getAllAdmins();

      const formattedData = (response.data || []).map((admin: any) => ({
        ...admin,

        // "Roles" removed from here — rendered separately via
        // AdminExpandedDetails (collapsed by default) inside renderExpanded.
        info: [
          {
            label: "Company Name",
            value: admin.company_name,
          },

          {
            label: "Admin Name",
            value: admin.admin_name,
          },

          {
            label: "Username",
            value: admin.username,
          },

          {
            label: "Email",
            value: admin.email,
          },

          {
            label: "Phone",
            value: admin.phone,
          },

          {
            label: "City",
            value: admin.city,
          },

          {
            label: "Address",
            value: admin.address,
          },

          {
            label: "Tax Number",
            value: admin.tax_number,
          },

          {
            label: "Business Category",
            value: admin.business_category,
          },

          {
            label: "Create Date",
            value: admin.created_at
              ? new Date(admin.created_at).toLocaleDateString()
              : "-",
          },

          {
            label: "Allowed Users",
            value: admin.allowed_users,
          },

          {
            label: "Allowed Branches",
            value: admin.allowed_branches,
          },

          {
            label: "Expiry",
            value: admin.expiry,
          },

          {
            label: "Status",
            value: admin.status,
          },
        ],
      }));

      setAdmins(formattedData);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    loadAdmins();
  }, []);

  // FILTER
  const { filteredData, applyFilter } = useTableFilter(admins);

  // CREATE
  const handleCreateAdmin = () => {
    setDrawerMode("create");
    setSelectedAdmin(null);
    setFormData(null);
    setFormKey((k) => k + 1);
    setOpenDrawer(true);
  };

  // "Create Admin" on the dashboard opens the form, not just this list.
  useEffect(() => {
    if (!(location.state as { openCreate?: boolean } | null)?.openCreate) return;
    handleCreateAdmin();
    navigate(location.pathname, { replace: true, state: null });
    // Once, for the navigation that asked for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // EDIT
  const handleEditAdmin = (admin: any) => {
    setDrawerMode("edit");
    setSelectedAdmin(admin);
    setFormKey((k) => k + 1);
    setOpenDrawer(true);
  };

  // SUBMIT
  const handleSubmit = async () => {
    if (savingRef.current) return;

    savingRef.current = true;
    setSaving(true);

    try {
      const validationError = validateCompanyForm(formData, drawerMode);
      if (validationError) {
        setErrorMessage(validationError);
        setOpenErrorPopup(true);
        return;
      }

      const payload: any = {
        company_name: formData.companyName.trim(),

        company_local_name: formData.companyLocalName || "",

        currency_symbol: formData.currencySymbol || "",

        business_category: formData.businessCategory || null,

        admin_name: formData.adminName.trim(),

        email: formData.email || "",

        phone: formData.phone || "",

        city: formData.city || "",

        address: formData.address || "",

        tax_number: formData.taxNumber || "",

        username: formData.username.trim(),

        password: formData.password || "",

        custom_roles: formData.selectedRoles || [],

        allowed_users: Number(formData.allowedUsers),

        allowed_branches: Number(formData.allowedBranches),

        expiry: formData.expiryDate,
      };

      // CREATE
      if (drawerMode === "create") {
        if (formData.password !== formData.confirmPassword) {
          setErrorMessage("Passwords do not match.");

          setOpenErrorPopup(true);

          return;
        }

        await createAdmin(payload);
      } else {
        // EDIT
        // PasswordChangeSection (shared with create mode) always writes
        // the entered value into form.password/form.confirmPassword --
        // it never touches formData.newPassword/confirmNewPassword (those
        // fields exist on AdminFormState but nothing in the UI populates
        // them). Checking formData.newPassword here was always false, so
        // changeAdminPassword() never fired and the Admin's password
        // silently never changed even though the drawer reported success.
        if (formData.password) {
          // Checked before updateAdmin so a refused password never half-saves the edit.
          const passwordError = passwordPolicyError(formData.password, PLATFORM_MIN_PASSWORD_LENGTH);
          if (passwordError) {
            setErrorMessage(passwordError);

            setOpenErrorPopup(true);

            return;
          }
          if (formData.password !== formData.confirmPassword) {
            setErrorMessage("New passwords do not match.");

            setOpenErrorPopup(true);

            return;
          }
        }

        await updateAdmin(selectedAdmin.id, payload);

        if (formData.password) {
          await changeAdminPassword(selectedAdmin.id, formData.password);
        }
      }

      await loadAdmins();

      setOpenDrawer(false);

      setOpenSuspendPopup(false);

      setPendingStatus("");
    } catch (error: any) {
      setErrorMessage(companyApiError(error?.response?.data?.detail));

      setOpenErrorPopup(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    try {
      const payload = {
        company_name: formData.companyName || "",
        admin_name: formData.adminName || "",
        email: formData.email || "",
        phone: formData.phone || "",
        city: formData.city || "",
        address: formData.address || "",
        tax_number: formData.taxNumber || "",
        username: formData.username || "",
        custom_roles: formData.selectedRoles || [],
        allowed_users: Number(formData.allowedUsers || 0),
        allowed_branches: Number(formData.allowedBranches || 0),
        expiry: formData.expiryDate || null,
        status: pendingStatus,
      };

      await updateAdmin(selectedAdmin.id, payload);

      loadAdmins();
      setOpenSuspendPopup(false);
      setOpenDrawer(false);
    } catch (error: any) {
      setOpenSuspendPopup(false);
      const detail = error?.response?.data?.detail;
      setErrorMessage(detail || "Something went wrong");
      setOpenErrorPopup(true);
    }
  };

  // FILTER OPTIONS
  const filterColumns = companyColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="flex min-h-[calc(100dvh-72px)] flex-col gap-3">
        {/* BREADCRUMB */}
        <Breadcrumb type="SA_company" />

        <MineWhiteBody fillHeight>
          {/* HEADER */}
          <BillingHeaderCard
            type="SA_company"
            onCreateClick={handleCreateAdmin}
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          {/* TABLE */}
          <div className="flex min-h-0 flex-1 flex-col px-3 pb-3 pt-2 sm:px-4 sm:pb-4">
            <NormalTable
              cardsBelowDesktop
              columns={companyColumns}
              data={filteredData}
              pagination
              fillHeight
              expandable
              actions={{
                eye: true,
                edit: true,
                print: true,
                payment: true,
              }}
              onActionClick={(type, row) => {
                // DETAILS
                if (type === "eye") {
                  navigate(`/companies/${row.id}`);
                }
                // EDIT
                if (type === "edit") {
                  handleEditAdmin(row);
                }
                // SUBSCRIPTION (plan, trial, payments)
                if (type === "payment") {
                  setSubscriptionAdmin(row);
                }
              }}
              renderExpanded={(row: any) => (
                <AdminExpandedDetails
                  info={row.info || []}
                  businessCategory={row.business_category}
                  customRoles={row.custom_roles}
                />
              )}
            />
          </div>
        </MineWhiteBody>
      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() => {
          if (!saving) setOpenDrawer(false);
        }}
        title={drawerMode === "create" ? "Create Admin" : "Edit Admin"}
        submitLabel={
          saving ? "SAVING..." : drawerMode === "create" ? "CREATE" : "UPDATE"
        }
        onSubmit={handleSubmit}
        submitDisabled={saving}
      >
        <CompanyForm
          key={formKey}
          mode={drawerMode}
          initialData={selectedAdmin}
          setFormData={setFormData}
          inheritedCountry={superAdminCountry}
          onStatusChange={(status) => {
            setPendingStatus(status);
            setOpenSuspendPopup(true);
          }}
        />
      </RightDrawer>

      {/* SUBSCRIPTION DRAWER */}
      <RightDrawer
        open={subscriptionAdmin !== null}
        onClose={() => setSubscriptionAdmin(null)}
        title="Subscription"
        showFooter={false}
        widthClassName="w-full sm:w-[520px]"
      >
        {subscriptionAdmin && (
          <CompanySubscriptionPanel
            key={subscriptionAdmin.id}
            adminId={subscriptionAdmin.id}
            companyName={subscriptionAdmin.company_name}
            onChanged={loadAdmins}
          />
        )}
      </RightDrawer>

      <DeleteConfirmPopup
        open={openSuspendPopup}
        title={
          pendingStatus === "Suspended"
            ? "Suspend Admin"
            : pendingStatus === "Requested"
              ? "Re-Request Admin"
              : "Activate Admin"
        }
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this admin?"
            : pendingStatus === "Requested"
              ? "Are you sure you want to re-request this admin?"
              : "Are you sure you want to activate this admin?"
        }
        onClose={() => setOpenSuspendPopup(false)}
        onConfirm={handleConfirmStatusChange}
      />

      {/* ERROR POPUP */}
      <DeleteConfirmPopup
        open={openErrorPopup}
        title="Action Not Allowed"
        message={errorMessage}
        onClose={() => setOpenErrorPopup(false)}
        onConfirm={() => setOpenErrorPopup(false)}
      />
    </Layout>
  );
}
