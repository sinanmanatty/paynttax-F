// pages/creation/UserPage.tsx

import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import { userColumns } from "../../components/creation/userColumns";
import {
  getAllUsers,
  createUser,
  updateUser,
} from "../../services/creations/userService";
import UserForm from "../../components/creation/UserForm";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function UserPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(users);

  const filterColumns = userColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = [
    { key: "username", label: "Username" },
    { key: "fullName", label: "Full Name" },
    { key: "email", label: "Email" },
    { key: "branch_name", label: "Branch" },
    { key: "rolesText", label: "Roles" },
    { key: "status", label: "Status" },
    { key: "createdAtText", label: "Joining Date" },
  ];

  const loadUsers = async () => {
    try {
      const response = await getAllUsers();

      const formattedData = (response.data.data || []).map((user: any) => ({
        ...user,

        roles: user.roles || user.permissions || [],
        rolesText: (user.roles || user.permissions || []).join(", ") || "-",
        fullName: user.full_name,
        branch_name: user.branch_name || user.branch?.name || "",
        createdAtText: user.created_at
          ? new Date(user.created_at).toLocaleString()
          : "-",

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
            value: user.branch_name || user.branch?.name || "",
          },
          {
            label: "Status",
            value: user.status,
          },
          {
            label: "Roles",
            value: user.roles?.join(", ") || "-",
          },
          {
            label: "Joining Date",
            value: user.created_at
              ? new Date(user.created_at).toLocaleString()
              : "-",
          },
        ],
      }));

      setUsers(formattedData);
    } catch (error) {
      console.log(error);
    }
  };

  const handlePrintUsers = () => {
    openPrintForm("user", {
      title: "Users",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingleUser = (user: any) => {
    openPrintForm("user", {
      title: "User",
      columns: printColumns,
      rows: [user],
    });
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

  const handleEditUser = (user: any) => {
    setDrawerMode("edit");
    setSelectedUser(user);
    setOpenDrawer(true);
  };

  const handleSubmit = async () => {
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

      if (drawerMode === "create") {
        await createUser(payload);
      } else {
        await updateUser(selectedUser.id, payload);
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

  const handleStatusChange = (status: string) => {
    setPendingStatus(status);
    setOpenStatusPopup(true);
  };

  const handleConfirmStatus = async () => {
    try {
      await updateUser(selectedUser.id, {
        status: pendingStatus,
      });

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
          <BillingHeaderCard
            type="user"
            onCreateClick={handleCreateUser}
            onPrintClick={handlePrintUsers}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable
              columns={userColumns}
              data={filteredData}
              pagination
              fillHeight
              expandable
              actions={{
                edit: true,
                print: true,
              }}
              onActionClick={(type, row) => {
                if (type === "edit") {
                  handleEditUser(row);
                }

                if (type === "print") {
                  handlePrintSingleUser(row);
                }
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create User" : "Edit User"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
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
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={pendingStatus === "Suspended" ? "Suspend User" : "Activate User"}
        message={
          pendingStatus === "Suspended"
            ? "Are you sure you want to suspend this user?"
            : "Are you sure you want to activate this user?"
        }
        onClose={() => setOpenStatusPopup(false)}
        onConfirm={handleConfirmStatus}
      />
    </Layout>
  );
}
