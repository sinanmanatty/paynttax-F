import { formatDateTimeInTenantTz } from "../../utils/timezoneFormat";
import CreationListPage from "../../components/creation/CreationListPage";
import UserForm from "../../components/creation/UserForm";
import { userColumns } from "../../components/creation/userColumns";
import RolesSummary from "../../components/superAdmin/RolesSummary";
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
          label: "Joining Date",
          value: user.created_at
            ? formatDateTimeInTenantTz(user.created_at)
            : "-",
        },
      ],
    })),
  renderExpanded: (row) => (
    <div>
      <div className="grid grid-cols-2 gap-4 rounded-md border border-gray-300 p-2 text-xs xl:grid-cols-4">
        {row.info?.map((item: any, index: number) => (
          <div key={index}>
            <p className="text-gray-400">{item.label}</p>
            <p className="font-medium">{item.value}</p>
          </div>
        ))}
      </div>

      <RolesSummary selectedRoles={row.roles || []} />
    </div>
  ),
  // buildPayload unused — customSubmit handles everything
  buildPayload: () => ({}),
  customSubmit: async ({ mode, formData, selectedRow, reload, setError, closeDrawer }) => {
    try {
      const payload: any = {
        username: formData?.username,
        full_name: formData?.fullName,
        password: formData?.password,
        email: formData?.email,
        branch_id: Number(formData?.branch_id),
        roles: formData?.roles || [],
        status: formData?.status,
        staff_role: formData?.staffRole || "admin",
        assigned_kitchen_id: formData?.assignedKitchenId
          ? Number(formData.assignedKitchenId)
          : null,
      };
      // Blank PIN on edit means "leave unchanged" -- only send the key
      // when the admin actually typed something (create always sends it,
      // even as null, since UserCreate.pin is optional and None is fine).
      if (mode === "create" || formData?.pin) {
        payload.pin = formData?.pin || null;
      }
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
