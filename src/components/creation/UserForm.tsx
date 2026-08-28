// components/creation/UserForm.tsx

import { useEffect, useState } from "react";
import { getAllBranches } from "../../services/creations/branchService";
import { getAllowedRoles } from "../../services/creations/userService";
import RightDrawer from "../common/RightDrawer";
import { CATEGORY_PERMISSIONS } from "../auth/roleGroups";

// ── Merge every business category's permission groups into one flat,
// deduplicated grouping source for display purposes only. Whether a
// permission is actually selectable stays governed by roleOptions
// (the admin's allowed-role list from getAllowedRoles()), not by this. ──
const ALL_CATEGORY_GROUPS: { label: string; permissions: string[] }[] = (() => {
  const seenPermissions = new Set<string>();
  const order: string[] = [];
  const byLabel = new Map<string, string[]>();

  Object.values(CATEGORY_PERMISSIONS).forEach((groups) => {
    groups.forEach((group) => {
      group.permissions.forEach((perm) => {
        if (seenPermissions.has(perm)) return;
        seenPermissions.add(perm);
        if (!byLabel.has(group.label)) {
          byLabel.set(group.label, []);
          order.push(group.label);
        }
        byLabel.get(group.label)!.push(perm);
      });
    });
  });

  return order.map((label) => ({ label, permissions: byLabel.get(label)! }));
})();

interface UserFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

export default function UserForm({
  mode,
  initialData,
  setFormData,
  onStatusChange,
}: UserFormProps) {
  const [form, setForm] = useState({
    username: "",
    fullName: "",
    password: "",
    confirmPassword: "",
    joiningDate: "",
    email: "",
    branch_id: "",
    status: "Active",
  });

  const [roleOptions, setRoleOptions] = useState<string[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [branches, setBranches] = useState<any[]>([]);

  // ── ROLE DRAWER (separate nested form, same pattern as AdminForm) ──
  const [roleDrawerOpen, setRoleDrawerOpen] = useState(false);
  const [tempSelectedRoles, setTempSelectedRoles] = useState<string[]>([]);

  useEffect(() => {
    getAllowedRoles()
      .then((res) => {
        console.log("USER:", res.data.user);

        setRoleOptions(res.data.user?.permissions || []);
      })
      .catch((err) => {
        console.log(err);
        setRoleOptions([]);
      });
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        username: initialData.username || "",
        fullName: initialData.full_name || "",
        password: "",
        confirmPassword: "",
        joiningDate: initialData.joining_date || "",
        email: initialData.email || "",
        branch_id: initialData.branch_id || "",
        status: initialData.status || "Active",
      });

      setSelectedRoles(initialData.permissions || initialData.roles || []);
    } else {
      setForm({
        username: "",
        fullName: "",
        password: "",
        confirmPassword: "",
        joiningDate: "",
        email: "",
        branch_id: "",
        status: "Active",
      });

      setSelectedRoles([]);
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.({
      ...form,
      roles: selectedRoles,
      status: form.status,
    });

    console.log("Form Data: ", form);
  }, [form, selectedRoles, setFormData]);

  useEffect(() => {
    const loadBranches = async () => {
      try {
        const response = await getAllBranches();

        console.log(response.data);

        setBranches(response.data || []);
      } catch (error) {
        console.log(error);
      }
    };

    loadBranches();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  // ── roleOptions is a runtime subset (the admin's own allowed roles),
  // not the full PERMISSIONS list. Filter the merged category groups down
  // to what's actually available, and bucket anything unmatched into
  // "Other" so nothing silently disappears if roleOptions contains
  // something not present in CATEGORY_PERMISSIONS.
  const groupedAvailableRoles = ALL_CATEGORY_GROUPS.map((group) => ({
    label: group.label,
    permissions: group.permissions.filter((p) => roleOptions.includes(p)),
  })).filter((group) => group.permissions.length > 0);

  const groupedPermSet = new Set(
    groupedAvailableRoles.flatMap((g) => g.permissions),
  );
  const ungroupedRoles = roleOptions.filter((r) => !groupedPermSet.has(r));

  const displayGroups =
    ungroupedRoles.length > 0
      ? [...groupedAvailableRoles, { label: "Other", permissions: ungroupedRoles }]
      : groupedAvailableRoles;

  // ── OPEN ROLE DRAWER: seed staging state from committed selectedRoles ──
  const handleOpenRoleDrawer = () => {
    setTempSelectedRoles([...selectedRoles]);
    setRoleDrawerOpen(true);
  };

  // ── SINGLE ROLE TOGGLE (staged) ──
  const handleRoleToggleTemp = (role: string) => {
    setTempSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  // ── GROUP TOGGLE (staged) ──
  const handleGroupToggleTemp = (groupPermissions: string[]) => {
    setTempSelectedRoles((prev) => {
      const allSelected = groupPermissions.every((p) => prev.includes(p));
      return allSelected
        ? prev.filter((r) => !groupPermissions.includes(r))
        : Array.from(new Set([...prev, ...groupPermissions]));
    });
  };

  // ── SELECT ALL (staged, across all available roleOptions) ──
  const handleSelectAllTemp = () => {
    setTempSelectedRoles((prev) =>
      prev.length === roleOptions.length ? [] : [...roleOptions],
    );
  };

  // ── SAVE ROLES: commit staged picks back into selectedRoles ──
  const handleSaveRoles = () => {
    setSelectedRoles(tempSelectedRoles);
    setRoleDrawerOpen(false);
  };

  return (
    <div className="flex flex-col h-full">
      {/* SCROLL AREA */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-sm">
        {/* USERNAME */}
        <div>
          <label className="label">
            Username <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="username"
            placeholder="Username"
            value={form.username}
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* FULL NAME */}
        <div>
          <label className="label">
            Employee Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="fullName"
            placeholder="Employee Name"
            value={form.fullName}
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* PASSWORD */}
        <div>
          <label className="label">
            Password <span className="text-red-500">*</span>
          </label>
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={form.password}
            className="input"
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">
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

        {/* JOIN DATE */}
        <div>
          <label className="label">
            Joining Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            name="joiningDate"
            value={form.joiningDate}
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* EMAIL */}
        <div>
          <label className="label">
            Email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={form.email}
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* BRANCH */}
        <div>
          <label className="label">
            Branch <span className="text-red-500">*</span>
          </label>

          <select
            name="branch_id"
            value={form.branch_id}
            className="input"
            onChange={handleChange}
          >
            <option value="">Select Branch</option>

            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </div>

        {/* USER ROLES — button opens the separate role-selection drawer */}
        <div>
          <label className="label">
            User Roles <span className="text-red-500">*</span>
          </label>
          <button
            type="button"
            onClick={handleOpenRoleDrawer}
            className="w-full mt-1 px-3 py-2 rounded-md border border-gray-300 text-left flex items-center justify-between hover:bg-gray-50"
          >
            <span>
              {selectedRoles.length > 0
                ? `${selectedRoles.length} Role${
                    selectedRoles.length > 1 ? "s" : ""
                  } Selected`
                : "Select Roles"}
            </span>
            <span className="text-xs text-blue-600">Manage</span>
          </button>
        </div>

        {mode === "edit" && (
          <div className="border-t pt-4">
            {initialData?.status === "Active" ? (
              <button
                type="button"
                className="
              w-full
              rounded-lg
              bg-red-600
              py-2
              text-white
            "
                onClick={() => onStatusChange?.("Suspended")}
              >
                Suspend User
              </button>
            ) : (
              <button
                type="button"
                className="
              w-full
              rounded-lg
              bg-green-600
              py-2
              text-white
            "
                onClick={() => onStatusChange?.("Active")}
              >
                Activate User
              </button>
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
        <div className="pb-5 space-y-3 text-sm">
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

          {displayGroups.length === 0 && (
            <p className="text-xs text-gray-400">No roles available.</p>
          )}

          {displayGroups.map((group) => {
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