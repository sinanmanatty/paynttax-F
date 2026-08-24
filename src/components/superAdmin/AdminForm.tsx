import { useEffect, useState } from "react";
import PasswordChangeSection from "../common/PasswordChangeSection";
import RightDrawer from "../common/RightDrawer";
import { PERMISSIONS } from "../auth/permissions";
import { ROLE_GROUPS } from "../auth/roleGroups";

type Props = {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: any;
  onStatusChange?: (status: string) => void;
  isSelfProfile?: boolean;
};

type AdminFormState = {
  companyName: string;
  companyLocalName: string;
  currencySymbol: string;
  adminName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  taxNumber: string;
  username: string;
  password: string;
  confirmPassword: string;
  newPassword: string;
  confirmNewPassword: string;
  selectedRoles: string[];
  allowedUsers: string;
  allowedBranches: string;
  expiryDate: string;
  status: string;
};

export default function AdminForm({
  mode = "create",
  initialData,
  setFormData,
  onStatusChange,
  isSelfProfile = false,
}: Props) {
  const [form, setForm] = useState<AdminFormState>({
    companyName: "",
    companyLocalName: "",
    currencySymbol: "",
    adminName: "",
    email: "",
    phone: "",
    city: "",
    address: "",
    taxNumber: "",
    username: "",
    password: "",
    confirmPassword: "",
    newPassword: "",
    confirmNewPassword: "",
    selectedRoles: [],
    allowedUsers: "",
    allowedBranches: "",
    expiryDate: "",
    status: "Requested",
  });

  // ── ROLE DRAWER (separate nested form) ──
  const [roleDrawerOpen, setRoleDrawerOpen] = useState(false);
  const [tempSelectedRoles, setTempSelectedRoles] = useState<string[]>([]);

  // EDIT MODE
  useEffect(() => {
    if (initialData) {
      const updatedForm = {
        companyName: initialData.company_name || initialData.companyName || "",
        companyLocalName: initialData.company_local_name || initialData.companyLocalName || "",
        currencySymbol: initialData.currency_symbol || initialData.currencySymbol || "",
        adminName: initialData.admin_name || initialData.adminName || "",
        email: initialData.email || "",
        phone: initialData.phone || "",
        city: initialData.city || "",
        address: initialData.address || "",
        taxNumber: initialData.tax_number || initialData.taxNumber || "",
        username: initialData.username || "",
        password: "",
        confirmPassword: "",
        newPassword: "",
        confirmNewPassword: "",
        selectedRoles: initialData.custom_roles || [],
        allowedUsers: initialData.allowed_users || "",
        allowedBranches: initialData.allowed_branches || "",
        expiryDate: initialData.expiry || "",
        status:
          initialData.status === "Rejected"
            ? "Requested"
            : initialData.status || "Requested",
      };
      console.log("initialData", initialData);
      setForm(updatedForm);
      setFormData?.(updatedForm);
    } else {
      const emptyForm = {
        companyName: "",
        companyLocalName: "",
        currencySymbol: "",
        adminName: "",
        email: "",
        phone: "",
        city: "",
        address: "",
        taxNumber: "",
        username: "",
        password: "",
        confirmPassword: "",
        newPassword: "",
        confirmNewPassword: "",
        selectedRoles: [],
        allowedUsers: "",
        allowedBranches: "",
        expiryDate: "",
        status: "Requested",
      };

      setForm(emptyForm);
      setFormData?.(emptyForm);
    }
  }, [initialData]);

  // HANDLE CHANGE
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const updatedForm = {
      ...form,
      [e.target.name]: e.target.value,
    };
    setForm(updatedForm);
    setFormData?.(updatedForm);
  };

  const roleOptions = Object.values(PERMISSIONS);

  // ── OPEN ROLE DRAWER: seed staging state from committed form.selectedRoles ──
  const handleOpenRoleDrawer = () => {
    setTempSelectedRoles([...form.selectedRoles]);
    setRoleDrawerOpen(true);
  };

  // ── SINGLE ROLE TOGGLE (inside role drawer, staged) ──
  const handleRoleToggleTemp = (role: string) => {
    setTempSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  // ── GROUP TOGGLE (inside role drawer, staged) ──
  const handleGroupToggleTemp = (groupPermissions: string[]) => {
    setTempSelectedRoles((prev) => {
      const allSelected = groupPermissions.every((p) => prev.includes(p));
      return allSelected
        ? prev.filter((r) => !groupPermissions.includes(r))
        : Array.from(new Set([...prev, ...groupPermissions]));
    });
  };

  // ── SELECT ALL (inside role drawer, staged) ──
  const handleSelectAllTemp = () => {
    setTempSelectedRoles((prev) =>
      prev.length === roleOptions.length ? [] : [...roleOptions],
    );
  };

  // ── SAVE ROLES: commit staged picks back into the main form ──
  const handleSaveRoles = () => {
    const updatedForm = {
      ...form,
      selectedRoles: tempSelectedRoles,
    };
    setForm(updatedForm);
    setFormData?.(updatedForm);
    setRoleDrawerOpen(false);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-6 text-sm">
        {/* ── COMPANY DETAILS ── */}
        <div className="space-y-4">
          <div>
            <label>Company Name</label>
            <input
              type="text"
              name="companyName"
              value={form.companyName}
              placeholder="Company Name"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>Company Local Name</label>
            <input
              type="text"
              name="companyLocalName"
              value={form.companyLocalName}
              placeholder="Company Local Name"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>Currency Symbol</label>
            <input
              type="text"
              name="currencySymbol"
              value={form.currencySymbol}
              placeholder="AED"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>Company Admin</label>
            <input
              type="text"
              name="adminName"
              value={form.adminName}
              placeholder="Company Admin"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              name="email"
              value={form.email}
              placeholder="Email"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>Phone</label>
            <input
              type="text"
              name="phone"
              value={form.phone}
              placeholder="Phone"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>City</label>
            <input
              type="text"
              name="city"
              value={form.city}
              placeholder="City"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>Address</label>
            <input
              type="text"
              name="address"
              value={form.address}
              placeholder="Address"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
          <div>
            <label>Tax Number</label>
            <input
              type="text"
              name="taxNumber"
              value={form.taxNumber}
              placeholder="Tax Number"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
        </div>

        {/* ── LOGIN DETAILS ── */}
        <div className="space-y-4">
          <h2 className="font-semibold text-base">Login Details</h2>
          <div>
            <label>
              Username <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="username"
              value={form.username}
              placeholder="Username"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>

          {/* CREATE MODE — password fields */}
          {mode === "create" && (
            <div className="space-y-4">
              <div>
                <label>
                  Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  placeholder="Password"
                  className="input"
                  autoComplete="new-password"
                  onChange={handleChange}
                />
              </div>
              <div>
                <label>
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  value={form.confirmPassword}
                  placeholder="Confirm Password"
                  className="input"
                  autoComplete="new-password"
                  onChange={handleChange}
                />
              </div>
            </div>
          )}
        </div>

        {/* ── PASSWORD CHANGE (edit mode — same as SuperAdminForm) ── */}
        {mode === "edit" && (
          <PasswordChangeSection
            form={form}
            setForm={(updated: any) => {
              setForm(updated);
              setFormData?.(updated);
            }}
            showCurrentPassword={true}
            mode={mode}
          />
        )}

        {/* ── CUSTOM PLAN (hidden in self-profile mode) ── */}
        {!isSelfProfile && (
          <div className="space-y-4">
            <h2 className="font-semibold text-base">Custom Plan</h2>

            {/* ROLES — button opens the separate role-selection drawer */}
            <div>
              <label>
                Select Roles <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleOpenRoleDrawer}
                className="w-full mt-1 px-3 py-2 rounded-md border border-gray-300 text-left flex items-center justify-between hover:bg-gray-50"
              >
                <span>
                  {form.selectedRoles.length > 0
                    ? `${form.selectedRoles.length} Role${form.selectedRoles.length > 1 ? "s" : ""
                    } Selected`
                    : "Select Roles"}
                </span>
                <span className="text-xs text-blue-600">Manage</span>
              </button>
            </div>

            <div>
              <label>
                Allowed Users <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="allowedUsers"
                value={form.allowedUsers}
                placeholder="Allowed Users"
                className="input"
                autoComplete="off"
                onChange={handleChange}
              />
            </div>
            <div>
              <label>
                Allowed Branches <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="allowedBranches"
                value={form.allowedBranches}
                placeholder="Allowed Branches"
                className="input"
                autoComplete="off"
                onChange={handleChange}
              />
            </div>
            <div>
              <label>
                Expiry Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="expiryDate"
                value={form.expiryDate}
                className="input"
                autoComplete="off"
                onChange={handleChange}
              />
            </div>
            {/* STATUS ACTIONS */}
            {mode === "edit" && (
              <div className="space-y-2 flex flex-col">
                <label>Status</label>
                {initialData?.status === "Requested" && (
                  <p className="text-sm text-yellow-500">
                    Waiting for Administrator Approval.
                  </p>
                )}
                {initialData?.status === "Active" && (
                  <button
                    type="button"
                    onClick={() => onStatusChange?.("Suspended")}
                    className="px-4 py-2 rounded-md bg-red-600 text-white"
                  >
                    Suspend Company
                  </button>
                )}
                {initialData?.status === "Suspended" &&
                  initialData?.status_locked_by !== "Administrator" && (
                    <button
                      type="button"
                      onClick={() => onStatusChange?.("Active")}
                      className="px-4 py-2 rounded-md bg-green-600 text-white"
                    >
                      Activate Company
                    </button>
                  )}
                {initialData?.status === "Suspended" &&
                  initialData?.status_locked_by === "Administrator" && (
                    <p className="text-sm text-red-500">
                      This company is suspended by Administrator. Only
                      Administrator can change this.
                    </p>
                  )}
                {initialData?.status === "Rejected" && (
                  <button
                    type="button"
                    onClick={() => onStatusChange?.("Pending")}
                    className="px-4 py-2 rounded-md bg-blue-600 text-white"
                  >
                    Re-Request
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── SEPARATE ROLE-SELECTION DRAWER ── */}
      <RightDrawer
        open={roleDrawerOpen}
        onClose={() => setRoleDrawerOpen(false)}
        title="Select Roles"
        submitLabel="Save Roles"
        onSubmit={handleSaveRoles}
      >
        <div className=" pb-5 space-y-3 text-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-base">Add Roles</span>
            <button
              type="button"
              onClick={handleSelectAllTemp}
              className="px-3 py-1 text-xs bg-gray-200 rounded"
            >
              {tempSelectedRoles.length === roleOptions.length
                ? "Unselect All"
                : "Select All"}
            </button>
          </div>

          {ROLE_GROUPS.map((group) => {
            const groupSelectedCount = group.permissions.filter((p) =>
              tempSelectedRoles.includes(p),
            ).length;
            const groupAllSelected =
              groupSelectedCount === group.permissions.length;
            const groupSomeSelected =
              groupSelectedCount > 0 && !groupAllSelected;

            return (
              <div
                key={group.label}
                className="border border-gray-200 rounded-md p-3"
              >
                <label className="flex items-center gap-2 font-semibold cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={groupAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = groupSomeSelected;
                    }}
                    onChange={() => handleGroupToggleTemp(group.permissions)}
                    className="shrink-0"
                  />
                  <span className="wrap-break-word">{group.label}</span>
                </label>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2 mt-2 pl-6">
                  {group.permissions.map((perm) => (
                    <label
                      key={perm}
                      className="flex items-start gap-2 min-w-0 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={tempSelectedRoles.includes(perm)}
                        onChange={() => handleRoleToggleTemp(perm)}
                        className="mt-0.5 shrink-0"
                      />
                      <span className="wrap-break-word min-w-0 flex-1 leading-snug">
                        {perm}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </RightDrawer>
    </div>
  );
}