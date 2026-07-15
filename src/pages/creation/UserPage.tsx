import CreationListPage from "../../components/creation/CreationListPage";
import UserForm from "../../components/creation/UserForm";
import { userColumns } from "../../components/creation/userColumns";
import {
  getAllUsers,
  createUser,
  updateUser,
} from "../../services/creations/userService";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

type User = { id: number; [key: string]: any };

const config: CreationListPageConfig<User> = {
  breadcrumbType: "user",
  entityLabel: "User",
  columns: userColumns,
  getAll: getAllUsers,
  create: createUser,
  update: updateUser,
  FormComponent: UserForm,
  expandable: true,
  fillHeight: true,
  printColumns: [
    { key: "username", label: "Username" },
    { key: "fullName", label: "Full Name" },
    { key: "email", label: "Email" },
    { key: "branch_name", label: "Branch" },
    { key: "rolesText", label: "Roles" },
    { key: "status", label: "Status" },
    { key: "createdAtText", label: "Joining Date" },
  ],
  processResponse: (res) =>
    (res.data.data || []).map((user: any) => ({
      ...user,
      roles: user.roles || user.permissions || [],
      rolesText: (user.roles || user.permissions || []).join(", ") || "-",
      fullName: user.full_name,
      branch_name: user.branch_name || user.branch?.name || "",
      createdAtText: user.created_at
        ? new Date(user.created_at).toLocaleString()
        : "-",
      info: [
        { label: "Username", value: user.username },
        { label: "Full Name", value: user.full_name },
        { label: "Email", value: user.email },
        { label: "Branch", value: user.branch_name || user.branch?.name || "" },
        { label: "Status", value: user.status },
        { label: "Roles", value: user.roles?.join(", ") || "-" },
        {
          label: "Joining Date",
          value: user.created_at
            ? new Date(user.created_at).toLocaleString()
            : "-",
        },
      ],
    })),
  // buildPayload unused — customSubmit handles everything
  buildPayload: () => ({}),
  customSubmit: async ({ mode, formData, selectedRow, reload, setError, closeDrawer }) => {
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
      if (mode === "create") {
        await createUser(payload);
      } else {
        if (!selectedRow) return;
        await updateUser(selectedRow.id, payload);
      }
      reload();
      closeDrawer();
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      let message = "Something went wrong";
      if (Array.isArray(detail)) {
        message = detail.map((e: any) => e.msg).join(", ");
      } else if (typeof detail === "string") {
        message = detail;
      }
      setError(message);
    }
  },
  customConfirmStatus: async (row, pendingStatus, reload) => {
    await updateUser(row.id, { status: pendingStatus });
    reload();
  },
};

export default function UserPage() {
  return <CreationListPage<User> config={config} />;
}
