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
import { superAdminColumns } from "../../components/administrator/superAdminColumns";
import SuperAdminForm from "../../components/administrator/SuperAdminForm";
import {
  getAllSuperAdmins,
  createSuperAdmin,
  updateSuperAdmin,
  deleteSuperAdmin,
  changeSuperAdminPassword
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
    "Are you sure you want to delete this Super Admin?"
  );
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // FETCH
  const fetchSuperAdmins =
    async () => {

      try {
        const response =
          await getAllSuperAdmins();
        setSuperAdmins(
          response.data
        );
      } catch (error) {
        console.log(error);
      }
    };
  useEffect(() => {
    fetchSuperAdmins();
  }, []);
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(superAdmins);

  const filterColumns =
    superAdminColumns
      .filter(
        (col) =>
          col.key &&
          col.label
      )
      .map((col) => ({
        key: col.key as string,
        label: col.label as string,
      }));

  // CREATE BUTTON
  const handleCreateClick = () => {
    setFormMode("create");
    setSelectedSuperAdmin(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  // TABLE ACTIONS
  const handleActionClick = (
    type: string,
    row: any
  ) => {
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
        status: row.status,
      });
      setOpenDrawer(true);
    }

    // DELETE
    if (type === "delete") {
      setSelectedSuperAdmin(row);

      setDeleteMessage(
        "Are you sure you want to delete this Super Admin?"
      );

      setOpenDeletePopup(true);
    }

  };


  // SUBMIT
  const handleSubmit =
    async () => {

      try {
        // CREATE
        if (formMode === "create") {
          await createSuperAdmin({
            full_name:
              formData.fullName,
            username:
              formData.username,
            email:
              formData.email,
            phone:
              formData.phone,
            password:
              formData.password,
            country:
              formData.country,
          });
        }

        // UPDATE
        else {

          // UPDATE DETAILS
          await updateSuperAdmin(
            selectedSuperAdmin.id,
            {
              full_name: formData.fullName,
              username: formData.username,
              email: formData.email,
              phone: formData.phone,
              country: formData.country,
              status: formData.status,
            }
          );


          // CHANGE PASSWORD
          if (formData.password) {

            await changeSuperAdminPassword(

              selectedSuperAdmin.id,

              formData.password
            );
          }
        }
        fetchSuperAdmins();
        setSelectedSuperAdmin(null);
        setFormData(null);
        setFormMode("create");
        setOpenDrawer(false);
      } catch (error: any) {

        const message =
          error?.response?.data?.detail ||
          "Something went wrong.";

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
        error?.response?.data?.detail ||
        "Something went wrong."
      );
    }
  };

  const handleConfirmStatus =
    async () => {
      try {
        await updateSuperAdmin(
          selectedSuperAdmin.id,
          {
            status: pendingStatus,
          }
        );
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
    formData?.password ===
    formData?.confirmPassword;

  return (

    <Layout>

      <div className="space-y-3">

        <Breadcrumb
          type="Super_Admin"
        />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="Super_Admin"
            onCreateClick={
              handleCreateClick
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
          <div className="p-4">

            <NormalTable

              columns={
                superAdminColumns
              }

              data={filteredData}

              pagination={true}

              actions={{

                edit: true,

                delete: true,
              }}

              onActionClick={
                handleActionClick
              }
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
          formMode === "create"
            ? "Create Super Admin"
            : "Edit Super Admin"
        }
        onSubmit={handleSubmit}
        submitLabel={
          formMode === "create"
            ? "CREATE"
            : "UPDATE"
        }

        submitDisabled={
          formMode === "create"
            ? !isCreateValid
            : false
        }
      >
        <SuperAdminForm
          key={formMode}
          mode={formMode}
          initialData={selectedSuperAdmin}
          onSubmit={setFormData}
          onStatusChange={(status) => {
            setPendingStatus(status);
            setOpenStatusPopup(true);
          }}
        />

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