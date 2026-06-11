// pages/creation/UserPage.tsx
import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import { userColumns } from "../../components/creation/userColumns";
import {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
} from "../../services/userService";
import UserForm from "../../components/creation/UserForm";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

export default function UserPage() {

  const [openDrawer, setOpenDrawer] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [openDeletePopup, setOpenDeletePopup] = useState(false);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const { filteredData, applyFilter, } = useTableFilter(users);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");

  const filterColumns = userColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const loadUsers = async () => {
    try {
      const response =
        await getAllUsers();
      const formattedData =
        (response.data.data || []).map(
          (user: any) => ({
            ...user,

            roles:
              user.roles ||
              user.permissions ||
              [],
            fullName: user.full_name,
            branch_name:
              user.branch_name ||
              user.branch?.name ||
              "",
            info: [
              {
                label: "Username",
                value: user.username,
              },
              {
                label: "Full Name",
                value: user.full_name,
              },
              {
                label: "Email",
                value: user.email,
              },
              {
                label: "Branch",
                value:
                  user.branch_name ||
                  user.branch?.name ||
                  "",
              },
              {
                label: "Status",
                value: user.status,
              },
              {
                label: "Roles",
                value: user.roles?.join(", ") || "-"
              },
              {
                label: "Joining Date",
                value: user.created_at
                  ? new Date(user.created_at).toLocaleString()
                  : "-",
              },

            ],
          })
        );
      setUsers(formattedData);
      console.log(formattedData);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = () => {
    setDrawerMode("create");
    setSelectedUser(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditUser = (
    user: any
  ) => {
    setDrawerMode("edit");
    setSelectedUser(user);
    setOpenDrawer(true);
  };

  const handleDeleteUser = (
    user: any
  ) => {
    setSelectedUser(user);
    setOpenDeletePopup(true);
  };

  const handleConfirmDelete =
    async () => {
      try {
        await deleteUser(
          selectedUser.id
        );
        loadUsers();
        setOpenDeletePopup(false);
      } catch (error) {
        console.log(error);
      }
    };

  const handleSubmit =
    async () => {
      try {
        const payload = {
          username: formData?.username,
          full_name: formData?.fullName,
          password: formData?.password,
          email: formData?.email,
          branch_id: Number(formData?.branch_id),
          roles: formData?.roles || [],
          status: formData?.status,
        };
        console.log("Payload:", payload);
        if (
          drawerMode === "create"
        ) {
          await createUser(
            payload
          );
        } else {
          await updateUser(
            selectedUser.id,
            payload
          );
        }
        loadUsers();
        setOpenDrawer(false);
      } catch (error: any) {
        const detail = error?.response?.data?.detail;
        let message = "Something went wrong";
        if (Array.isArray(detail)) {
          message = detail.map((e: any) => e.msg).join(", ");
        } else if (typeof detail === "string") {
          message = detail;
        }
        setErrorMessage(message);
        setErrorPopup(true);
      }
    };

  const handleStatusChange = (
    status: string
  ) => {
    setPendingStatus(status);
    setOpenStatusPopup(true);
  };

  const handleConfirmStatus =
    async () => {
      try {
        await updateUser(
          selectedUser.id,
          {
            status: pendingStatus,
          }
        );
        loadUsers();
        setOpenStatusPopup(false);
        setOpenDrawer(false);
      } catch (error) {
        console.log(error);
      }
    };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="user" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="user"
            onCreateClick={handleCreateUser}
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
              columns={userColumns}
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
                  handleEditUser(row);
                }

                if (type === "delete") {
                  handleDeleteUser(row);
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
            ? "Create User"
            : "Edit User"
        }
        submitLabel={
          drawerMode === "create"
            ? "CREATE"
            : "UPDATE"
        }
        onSubmit={handleSubmit}
      >
        <UserForm
          mode={drawerMode}
          initialData={selectedUser}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}

        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={openDeletePopup}
        title="Delete User"
        message="Are you sure you want to delete this user?"
        onClose={() =>
          setOpenDeletePopup(false)
        }
        onConfirm={
          handleConfirmDelete
        }
      />

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() =>
          setErrorPopup(false)
        }
        onConfirm={() =>
          setErrorPopup(false)
        }
      />

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={
          pendingStatus === "Suspended"
            ? "Suspend User"
            : "Activate User"
        }
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this user?"
            : "Are you sure you want to activate this user?"
        }
        onClose={() =>
          setOpenStatusPopup(false)
        }
        onConfirm={
          handleConfirmStatus
        }
      />
    </Layout>
  );
} 