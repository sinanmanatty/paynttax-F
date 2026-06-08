import { useEffect, useState } from "react";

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

import {
  getAllAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin,
  changeAdminPassword
} from "../../services/adminService";


export default function AdminPage() {

  const [admins, setAdmins] =
    useState<any[]>([]);

  const [formData, setFormData] =
    useState<any>(null);

  const [openDrawer, setOpenDrawer] =
    useState(false);

  const [openDeletePopup,
    setOpenDeletePopup] =
    useState(false);

  const [drawerMode, setDrawerMode] =
    useState<"create" | "edit">(
      "create"
    );

  const [selectedAdmin, setSelectedAdmin] =
    useState<any>(null);

  const [openSuspendPopup, setOpenSuspendPopup] =
    useState(false);

  const [pendingStatus, setPendingStatus] =
    useState<string>("");

  const [errorMessage, setErrorMessage] = useState<string>("");
  const [openErrorPopup, setOpenErrorPopup] = useState(false);


  // LOAD ADMINS
  const loadAdmins =
    async () => {

      try {

        const response =
          await getAllAdmins();

        const formattedData =
          (response.data || []).map(
            (admin: any) => ({

              ...admin,

              info: [

                {
                  label: "Company Name",
                  value:
                    admin.company_name,
                },

                {
                  label: "Admin Name",
                  value:
                    admin.admin_name,
                },

                {
                  label: "Username",
                  value:
                    admin.username,
                },

                {
                  label: "Email",
                  value:
                    admin.email,
                },

                {
                  label: "Phone",
                  value:
                    admin.phone,
                },

                {
                  label: "City",
                  value:
                    admin.city,
                },

                {
                  label: "Address",
                  value:
                    admin.address,
                },

                {
                  label: "Tax Number",
                  value:
                    admin.tax_number,
                },

                {
                  label: "Plan",
                  value:
                    admin.plan,
                },

                {
                  label: "Allowed Users",
                  value:
                    admin.allowed_users,
                },

                {
                  label: "Allowed Branches",
                  value:
                    admin.allowed_branches,
                },

                {
                  label: "Expiry",
                  value:
                    admin.expiry,
                },

                {
                  label: "Status",
                  value:
                    admin.status,
                },

                {
                  label: "Roles",
                  value:
                    admin.custom_roles?.join(", "),
                },
              ],
            })
          );

        setAdmins(formattedData);

      } catch (error) {

        console.log(error);
      }
    };


  useEffect(() => {

    loadAdmins();

  }, []);


  // FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(admins);


  // CREATE
  const handleCreateAdmin = () => {

    setDrawerMode("create");

    setSelectedAdmin(null);

    setFormData(null);

    setOpenDrawer(true);
  };


  // EDIT
  const handleEditAdmin = (
    admin: any
  ) => {

    setDrawerMode("edit");

    setSelectedAdmin(admin);

    setOpenDrawer(true);
  };


  // DELETE
  const handleDeleteAdmin = (
    admin: any
  ) => {

    setSelectedAdmin(admin);

    setOpenDeletePopup(true);
  };


  // CONFIRM DELETE
  const handleConfirmDelete =
    async () => {

      try {

        await deleteAdmin(
          selectedAdmin.id
        );

        loadAdmins();

        setOpenDeletePopup(false);

      } catch (error) {

        console.log(error);
      }
    };


  // SUBMIT
  const handleSubmit = async () => {

    try {

      // REQUIRED FIELD VALIDATION
      if (
        !formData?.email ||
        !formData?.username ||
        (drawerMode === "create" && !formData?.password) ||
        !formData?.selectedRoles?.length ||
        !formData?.allowedUsers ||
        !formData?.allowedBranches ||
        !formData?.expiryDate
      ) {

        setErrorMessage(
          "Please fill all required (*) fields before submitting."
        );

        setOpenErrorPopup(true);

        return;
      }

      const payload: any = {

        company_name:
          formData.companyName || "",

        admin_name:
          formData.adminName || "",

        email:
          formData.email || "",

        phone:
          formData.phone || "",

        city:
          formData.city || "",

        address:
          formData.address || "",

        tax_number:
          formData.taxNumber || "",

        username:
          formData.username || "",

        password:
          formData.password || "",

        custom_roles:
          formData.selectedRoles || [],

        allowed_users:
          Number(formData.allowedUsers),

        allowed_branches:
          Number(formData.allowedBranches),

        expiry:
          formData.expiryDate,
      };

      // CREATE
      if (drawerMode === "create") {

        if (
          formData.password !==
          formData.confirmPassword
        ) {

          setErrorMessage(
            "Passwords do not match."
          );

          setOpenErrorPopup(true);

          return;
        }

        await createAdmin(payload);

      } else {

        // EDIT
        if (formData.newPassword) {

          if (
            formData.newPassword !==
            formData.confirmNewPassword
          ) {

            setErrorMessage(
              "New passwords do not match."
            );

            setOpenErrorPopup(true);

            return;
          }
        }

        await updateAdmin(
          selectedAdmin.id,
          payload
        );

        if (formData.newPassword) {

          await changeAdminPassword(
            selectedAdmin.id,
            formData.newPassword
          );
        }
      }

      loadAdmins();

      setOpenDrawer(false);

      setOpenSuspendPopup(false);

      setPendingStatus("");

    } catch (error: any) {

      const detail =
        error?.response?.data?.detail;

      setErrorMessage(
        detail || "Something went wrong"
      );

      setOpenErrorPopup(true);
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
        status: pendingStatus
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

    .filter(
      (col) =>
        col.key &&
        col.label
    )

    .map((col) => ({

      key:
        col.key as string,

      label:
        col.label as string,
    }));


  return (

    <Layout>

      <div className="space-y-3">

        {/* BREADCRUMB */}
        <Breadcrumb type="SA_company" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard

            type="SA_company"

            onCreateClick={
              handleCreateAdmin
            }
          />

          {/* SEARCH */}
          <SearchAndNavigateRow

            columns={filterColumns}

            onFilter={(filters) =>
              applyFilter(filters)
            }
          />

          {/* TABLE */}
          <div className="px-4 pt-2 pb-4">

            <NormalTable

              columns={companyColumns}

              data={filteredData}

              pagination

              expandable

              actions={{

                edit: true,

                delete: true,

                print: true,
              }}

              onActionClick={(
                type,
                row
              ) => {

                // EDIT
                if (
                  type === "edit"
                ) {

                  handleEditAdmin(
                    row
                  );
                }

                // DELETE
                if (
                  type === "delete"
                ) {

                  handleDeleteAdmin(
                    row
                  );
                }
              }}
            />

          </div>

        </MineWhiteBody>

      </div>


      {/* DRAWER */}
      <RightDrawer

        open={openDrawer}

        onClose={() =>
          setOpenDrawer(false)
        }

        title={
          drawerMode === "create"
            ? "Create Admin"
            : "Edit Admin"
        }

        submitLabel={
          drawerMode === "create"
            ? "CREATE"
            : "UPDATE"
        }

        onSubmit={handleSubmit}
      >

        <CompanyForm
          mode={drawerMode}
          initialData={selectedAdmin}
          setFormData={setFormData}
          onStatusChange={(status) => {
            setPendingStatus(status);
            setOpenSuspendPopup(true);
          }}
        />

      </RightDrawer>


      {/* DELETE POPUP */}
      <DeleteConfirmPopup

        open={openDeletePopup}

        title="Delete Admin"

        message="
          Are you sure you want
          to delete this Admin?
        "

        onClose={() =>
          setOpenDeletePopup(false)
        }

        onConfirm={handleConfirmDelete}
      />

      <DeleteConfirmPopup
        open={openSuspendPopup}
        title={
          pendingStatus === "Suspended"
            ? "Suspend Admin"
            : pendingStatus === "Pending"
              ? "Re-Request Admin"
              : "Activate Admin"
        }
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this admin?"
            : pendingStatus === "Pending"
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