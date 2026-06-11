// pages/creation/BranchPage.tsx

import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import BranchForm from "../../components/creation/BranchForm";
import { branchColumns } from "../../components/creation/branchColumns";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import {
  getAllBranches,
  createBranch,
  updateBranch,
  deleteBranch,
} from "../../services/branchService";

export default function BranchPage() {

  const [branches, setBranches] = useState<any[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // LOAD BRANCHES
  const loadBranches = async () => {
    try {

      const response =
        await getAllBranches();

      const formattedData =
        (response.data || []).map(
          (branch: any) => ({

            ...branch,

            info: [

              {
                label: "Branch Name",
                value: branch.name,
              },

              {
                label: "Branch Code",
                value: branch.code,
              },

              {
                label: "Branch Type",
                value: branch.type,
              },

              {
                label: "Description",
                value: branch.description,
              },

              {
                label: "Address",
                value: branch.address,
              },

              {
                label: "City",
                value: branch.city,
              },

              {
                label: "State",
                value: branch.state,
              },

              {
                label: "Country",
                value: branch.country,
              },

              {
                label: "Zip Code",
                value: branch.zip,
              },

              {
                label: "Contact Person",
                value: branch.contact_person,
              },

              {
                label: "Phone",
                value: branch.phone,
              },

              {
                label: "Email",
                value: branch.email,
              },

              {
                label: "Status",
                value: branch.status,
              },

              {
                label: "Created By",
                value: branch.created_by_admin,
              },

              {
                label: "Created At",
                value: branch.created_at,
              },

              {
                label: "PO Box",
                value: branch.po_box,
              },

              {
                label: "TRN",
                value: branch.trn,
              },

            ],
          })
        );

      setBranches(
        formattedData
      );

    } catch (error) {

      console.log(error);
    }
  };

  useEffect(() => {

    loadBranches();

  }, []);

  // FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(branches);

  // CREATE
  const handleCreateBranch = () => {

    setDrawerMode("create");

    setSelectedBranch(null);

    setFormData(null);

    setOpenDrawer(true);
  };

  // EDIT
  const handleEditBranch = (
    branch: any
  ) => {

    setDrawerMode("edit");

    setSelectedBranch(branch);

    setOpenDrawer(true);
  };

  // DELETE
  const handleDeleteBranch = (
    branch: any
  ) => {

    setSelectedBranch(branch);

    setOpenDeletePopup(true);
  };

  // CONFIRM DELETE
  const handleConfirmDelete =
    async () => {

      try {

        await deleteBranch(
          selectedBranch.id
        );

        loadBranches();

        setOpenDeletePopup(false);

      } catch (error) {

        console.log(error);
      }
    };

  // SUBMIT
  const handleSubmit =
    async () => {

      try {

        const payload = {

          name:
            formData?.name || "",

          code:
            formData?.code || "",

          type:
            formData?.type || "",

          description:
            formData?.description || "",

          address:
            formData?.address || "",

          city:
            formData?.city || "",

          state:
            formData?.state || "",

          country:
            formData?.country || "",

          zip:
            formData?.zip || "",

          contact_person:
            formData?.contact_person || "",

          phone:
            formData?.phone || "",

          status:
            formData?.status || "Active",

          email:
            formData?.email || "",

          po_box:
            formData?.po_box || "",

          trn:
            formData?.trn || "",

          logo: formData?.logo,

        };

        if (
          drawerMode === "create"
        ) {

          await createBranch(
            payload
          );

        } else {

          await updateBranch(
            selectedBranch.id,
            payload
          );
        }

        loadBranches();

        setOpenDrawer(false);

      } catch (error) {

        const message =
          error?.response?.data?.detail ||
          "Something went wrong";

        setErrorMessage(message);

        setErrorPopup(true);

        console.log(error);
      }
    };

  // SUSPEND / UNSUSPEND
  const handleStatusChange = (
    status: string
  ) => {

    setPendingStatus(status);

    setOpenStatusPopup(true);
  };

  const handleConfirmStatus =
    async () => {

      try {

        await updateBranch(
          selectedBranch.id,
          {
            ...selectedBranch,
            status:
              pendingStatus,
          }
        );

        loadBranches();

        setOpenStatusPopup(false);

        setOpenDrawer(false);

      } catch (error) {

        console.log(error);
      }
    };

  const filterColumns =
    branchColumns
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

        <Breadcrumb
          type="branch"
        />

        <MineWhiteBody>

          <BillingHeaderCard
            type="branch"
            onCreateClick={
              handleCreateBranch
            }
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) =>
              applyFilter(filters)
            }
          />

          <div className="p-4">

            <NormalTable
              columns={branchColumns}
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
                if (type === "edit") {
                  handleEditBranch(row);
                }

                if (type === "delete") {
                  handleDeleteBranch(row);
                }
              }}
            />

          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() =>
          setOpenDrawer(false)
        }
        title={
          drawerMode === "create"
            ? "Create Branch"
            : "Edit Branch"
        }
        submitLabel={
          drawerMode === "create"
            ? "CREATE"
            : "UPDATE"
        }
        onSubmit={handleSubmit}
      >

        <BranchForm
          mode={drawerMode}
          initialData={
            selectedBranch
          }
          setFormData={
            setFormData
          }
          onStatusChange={
            handleStatusChange
          }
        />

      </RightDrawer>

      <DeleteConfirmPopup
        open={
          openDeletePopup
        }
        title="Delete Branch"
        message="Are you sure you want to delete this branch?"
        onClose={() =>
          setOpenDeletePopup(
            false
          )
        }
        onConfirm={
          handleConfirmDelete
        }
      />

      <DeleteConfirmPopup
        open={
          openStatusPopup
        }
        title={
          pendingStatus ===
            "Suspended"
            ? "Suspend Branch"
            : "Activate Branch"
        }
        message={
          pendingStatus ===
            "Suspended"
            ? "Are you sure you want to suspend this branch?"
            : "Are you sure you want to activate this branch?"
        }
        onClose={() =>
          setOpenStatusPopup(
            false
          )
        }
        onConfirm={
          handleConfirmStatus
        }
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