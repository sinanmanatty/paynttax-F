import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";
import CreationListPage from "../../components/creation/CreationListPage";
import UserForm from "../../components/creation/UserForm";
import { userColumns } from "../../components/creation/userColumns";
import {
  getAllUsers,
  createUser,
  updateUser,
} from "../../services/creations/userService";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";
import { getResponseList } from "../../utils/apiResponse";

type User = { id: number; [key: string]: any };

const config: CreationListPageConfig<User> = {
  breadcrumbType: "user",
  entityLabel: "User",
  columns: userColumns,
  getAll: getAllUsers,
  create: createUser,
  update: updateUser,
  FormComponent: UserForm,
  viewPath: (row) => `/creation/users/${row.id}`,
  fillHeight: true,
  printColumns: [
    { key: "username", label: "Username" },
    { key: "fullName", label: "Full Name" },
    { key: "email", label: "Email" },
    { key: "branch_name", label: "Branch" },
    { key: "rolesText", label: "Roles" },
    { key: "status", label: "Status" },
    { key: "createdAtText", label: "Created On" },
  ],
  processResponse: (res) =>
    getResponseList<any>(res).map((user: any) => ({
      ...user,
      roles: user.roles || user.permissions || [],
      rolesText: (user.roles || user.permissions || []).join(", ") || "-",
      fullName: user.full_name,
      branch_name: user.branch_name || user.branch?.name || "",
      createdAtText: user.created_at
        ? formatDateTimeInTenantTz(user.created_at)
        : "-",
      // "Roles" removed from info — rendered separately via RolesSummary
      // inside renderExpanded, below the info grid.
      info: [
        { label: "Username", value: user.username },
        { label: "Full Name", value: user.full_name },
        { label: "Email", value: user.email },
        { label: "Branch", value: user.branch_name || user.branch?.name || "" },
        { label: "Status", value: user.status },
        {
          label: "Created On",
          value: user.created_at
            ? formatDateTimeInTenantTz(user.created_at)
            : "-",
        },
      ],
    })),
  // buildPayload unused — customSubmit handles everything
  buildPayload: () => ({}),
  customSubmit: async ({ mode, formData, selectedRow, reload, setError, closeDrawer }) => {
    if (!Array.isArray(formData?.employee_ids) || formData.employee_ids.length === 0) {
      setError("Select at least one employee.");
      return;
    }
    if (!formData?.email?.trim()) {
      setError("Company Email is unavailable. Refresh and try again.");
      return;
    }
    if (!formData?.username?.trim()) {
      setError("Username is required.");
      return;
    }
    if (!Number(formData?.branch_id)) {
      setError("Select a branch.");
      return;
    }
    if (!formData?.roles?.length) {
      setError("Select at least one role.");
      return;
    }
    const staffRole = formData?.staffRole || "admin";
    if (staffRole === "kitchen_staff" && !formData?.assignedKitchenId) {
      setError("Select a kitchen for Kitchen Staff.");
      return;
    }
    if (mode === "create") {
      if (!formData?.password || formData.password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (formData.password !== formData?.confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }
    try {
      const payload: any = {
        username: formData?.username,
        full_name: formData?.fullName,
        ...(mode === "create" ? { password: formData?.password } : {}),
        email: formData?.email,
        branch_id: Number(formData?.branch_id),
        roles: formData?.roles || [],
        status: formData?.status,
        staff_role: staffRole,
        assigned_kitchen_id: staffRole === "kitchen_staff"
          ? Number(formData.assignedKitchenId)
          : null,
        employee_ids: formData?.employee_ids || [],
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
