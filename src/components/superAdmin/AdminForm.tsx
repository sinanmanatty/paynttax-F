import { useEffect, useState } from "react";
import PasswordChangeSection from "../common/PasswordChangeSection";
import { PERMISSIONS } from "../auth/permissions";

type Props = {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: any;
  onStatusChange?: (status: string) => void;
  isSelfProfile?: boolean;
};

type AdminFormState = {
  companyName: string;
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

  // EDIT MODE
  useEffect(() => {
    if (initialData) {
      const updatedForm = {
        companyName: initialData.company_name || initialData.companyName || "",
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

  // ROLE SELECT
  const handleRoleToggle = (role: string) => {
    let updatedRoles = [...form.selectedRoles];
    if (updatedRoles.includes(role)) {
      updatedRoles = updatedRoles.filter((r) => r !== role);
    } else {
      updatedRoles.push(role);
    }
    const updatedForm = {
      ...form,
      selectedRoles: updatedRoles,
    };
    setForm(updatedForm);
    setFormData?.(updatedForm);
  };

  const roleOptions = Object.values(PERMISSIONS);

  const handleSelectAllRoles = () => {
    const allSelected = form.selectedRoles.length === roleOptions.length;
    const updatedForm = {
      ...form,
      selectedRoles: allSelected ? [] : [...roleOptions],
    };
    setForm(updatedForm);
    setFormData?.(updatedForm);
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
            {/* ROLES */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label>
                  Select Roles <span className="text-red-500">*</span>
                </label>

                <button
                  type="button"
                  onClick={handleSelectAllRoles}
                  className="px-3 py-1 text-xs bg-gray-200 rounded"
                >
                  {form.selectedRoles.length === roleOptions.length
                    ? "Unselect All"
                    : "Select All"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {roleOptions.map((role) => (
                  <label key={role} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.selectedRoles.includes(role)}
                      onChange={() => handleRoleToggle(role)}
                    />
                    {role}
                  </label>
                ))}
              </div>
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
    </div>
  );
}
