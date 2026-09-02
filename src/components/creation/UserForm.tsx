// components/creation/UserForm.tsx

import { useEffect, useState } from "react";
import { getAllBranches } from "../../services/creations/branchService";
import { getKitchens } from "../../services/creations/kotMasterService";
import { getAllowedRoles } from "../../services/creations/userService";
import RightDrawer from "../common/RightDrawer";
import { CATEGORY_PERMISSIONS } from "../auth/roleGroups";
import { normalizePermissions } from "../../utils/permissionAliases";
import {
  FIXED_USER_ROLE_PRESETS,
  FIXED_USER_ROLE_PRESET_ORDER,
  USER_ROLE_PRESET_LABELS,
  type FixedUserRolePreset,
  type UserRolePreset,
} from "../auth/userRoleGroups";
import { useAuthStore } from "../../store/authStore";

// ── Merge every business category's permission groups into one flat,
// deduplicated grouping source for display purposes only. Whether a
// permission is actually selectable stays governed by liveAdminPermissions
// (the calling Admin's current, live, normalized permission set), not by
// this. ──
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

// ── Set-equality helper. Every preset/selection comparison in this file
// is set-based and order-independent. ──
function setsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const bSet = new Set(b);
  return a.every((item) => bSet.has(item));
}

// ── Detects which preset (if any) a permission selection exactly
// matches against the Admin's current live permissions. FULL_ACCESS is
// checked first, then the six fixed presets in their approved order,
// then CUSTOM as the fallback. Never persisted -- recomputed every
// time from the live data. ──
function detectPreset(
  selected: string[],
  liveAdminPermissions: string[],
): UserRolePreset {
  if (setsEqual(selected, liveAdminPermissions)) {
    return "FULL_ACCESS";
  }

  for (const preset of FIXED_USER_ROLE_PRESET_ORDER) {
    const candidate = FIXED_USER_ROLE_PRESETS[preset].filter((perm) =>
      liveAdminPermissions.includes(perm),
    );

    if (setsEqual(candidate, selected)) {
      return preset;
    }
  }

  return "CUSTOM";
}

const PRESET_TABS: UserRolePreset[] = [
  "FULL_ACCESS",
  ...FIXED_USER_ROLE_PRESET_ORDER,
  "CUSTOM",
];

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
    // Waiter/Kitchen Staff structure (2026-09-01) -- "admin" = unrestricted
    // (matches every user created before this field existed), see
    // utils/roleGuard.py on the backend for what each value actually gates.
    staffRole: "admin",
    assignedKitchenId: "",
    pin: "",
  });

  // ── The Admin's live, normalized permission set. Always fetched fresh
  // from GET /user/allowed-roles (a DB-live read as of this change, not
  // a JWT echo) -- never trust authStore or any stale token-embedded
  // value for this feature. ──
  const [liveAdminPermissions, setLiveAdminPermissions] = useState<string[]>([]);

  // ── The User's originally-saved roles (edit mode), normalized once.
  // Constant for this form session; used only to derive the orphan list
  // against whatever liveAdminPermissions currently is. Never sent to
  // the backend directly. ──
  const [rawStoredRoles, setRawStoredRoles] = useState<string[]>([]);

  // ── Committed selection -- always a subset of liveAdminPermissions.
  // This is what actually gets submitted as `roles`. ──
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  const [branches, setBranches] = useState<any[]>([]);
  const [kitchens, setKitchens] = useState<any[]>([]);

  // business_category gate (same values POSEntry.tsx checks) -- staff_role/
  // assigned_kitchen/pin are KOT-only concepts, meaningless for a Grocery/
  // Pharmacy/etc tenant.
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const isKotTenant = businessCategory === "RESTAURANT" || businessCategory === "CAFE";

  // ── ROLE DRAWER (separate nested form, same pattern as AdminForm) ──
  const [roleDrawerOpen, setRoleDrawerOpen] = useState(false);
  const [tempSelectedPermissions, setTempSelectedPermissions] = useState<
    string[]
  >([]);
  const [tempActivePreset, setTempActivePreset] =
    useState<UserRolePreset>("CUSTOM");

  // ── Fetches the Admin's live permissions and updates state. Returns
  // the value directly too, so callers that need it immediately (the
  // seed effect below, and drawer-open) don't have to wait on a second
  // render for state to catch up. ──
  const fetchLiveAdminPermissions = async (): Promise<string[]> => {
    try {
      const res = await getAllowedRoles();
      const live = normalizePermissions(res.data?.user?.permissions || []);
      setLiveAdminPermissions(live);
      return live;
    } catch (err) {
      console.log(err);
      setLiveAdminPermissions([]);
      return [];
    }
  };

  // ── Seed the form for the record being opened. Fetches live Admin
  // permissions FIRST, then derives selectedPermissions from the
  // stored roles against that fresh set -- avoids a race where the
  // record loads before the permissions fetch resolves. ──
  useEffect(() => {
    let cancelled = false;

    const seed = async () => {
      const live = await fetchLiveAdminPermissions();
      if (cancelled) return;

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
          staffRole: initialData.staff_role || "admin",
          assignedKitchenId: initialData.assigned_kitchen_id || "",
          pin: "",
        });

        const stored = normalizePermissions(
          initialData.roles || initialData.permissions || [],
        );

        setRawStoredRoles(stored);
        setSelectedPermissions(stored.filter((p) => live.includes(p)));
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
          staffRole: "admin",
          assignedKitchenId: "",
          pin: "",
        });

        setRawStoredRoles([]);
        setSelectedPermissions([]);
      }
    };

    seed();

    return () => {
      cancelled = true;
    };
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.({
      ...form,
      roles: selectedPermissions,
      status: form.status,
    });
  }, [form, selectedPermissions, setFormData]);

  useEffect(() => {
    const loadBranches = async () => {
      try {
        const response = await getAllBranches();
        setBranches(response.data || []);
      } catch (error) {
        console.log(error);
      }
    };

    loadBranches();
  }, []);

  useEffect(() => {
    getKitchens()
      .then((res) => setKitchens(res.data?.data || []))
      .catch((err) => {
        console.log(err);
        setKitchens([]);
      });
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  // ── Permissions on record for this User that the Admin no longer
  // has. Always derived from rawStoredRoles vs the *current*
  // liveAdminPermissions -- shown, never hidden, never selectable.
  // Cleared automatically the moment Save is clicked, since
  // selectedPermissions/tempSelectedPermissions never include these. ──
  const orphanedPermissions = rawStoredRoles.filter(
    (p) => !liveAdminPermissions.includes(p),
  );

  // ── Drawer-scoped groups: the merged category groups, filtered to
  // what the Admin currently has. Anything the Admin has that isn't in
  // any business-category group falls into "Other" so nothing silently
  // disappears. ──
  const groupedAvailablePermissions = ALL_CATEGORY_GROUPS.map((group) => ({
    label: group.label,
    permissions: group.permissions.filter((p) =>
      liveAdminPermissions.includes(p),
    ),
  })).filter((group) => group.permissions.length > 0);

  const groupedPermSet = new Set(
    groupedAvailablePermissions.flatMap((g) => g.permissions),
  );
  const ungroupedPermissions = liveAdminPermissions.filter(
    (p) => !groupedPermSet.has(p),
  );

  const displayGroups =
    ungroupedPermissions.length > 0
      ? [
          ...groupedAvailablePermissions,
          { label: "Other", permissions: ungroupedPermissions },
        ]
      : groupedAvailablePermissions;

  // ── OPEN ROLE DRAWER: refetch the Admin's live permissions fresh --
  // never reuse a value fetched earlier in this form session -- then
  // seed staged state from the committed selection. ──
  const handleOpenRoleDrawer = async () => {
    const live = await fetchLiveAdminPermissions();
    const seeded = selectedPermissions.filter((p) => live.includes(p));

    setTempSelectedPermissions(seeded);
    setTempActivePreset(detectPreset(seeded, live));
    setRoleDrawerOpen(true);
  };

  // ── SELECT A PRESET (staged). FULL_ACCESS and the six fixed presets
  // replace the staged selection with `preset ∩ liveAdminPermissions`.
  // Clicking CUSTOM just switches the active tab without touching the
  // current selection -- manual edits already drive the same auto-
  // recompute (see handlePermissionToggleTemp), this just exposes it as
  // an explicit tab too. ──
  const handleSelectPreset = (preset: UserRolePreset) => {
    if (preset === "CUSTOM") {
      setTempActivePreset("CUSTOM");
      return;
    }

    const nextSelection =
      preset === "FULL_ACCESS"
        ? [...liveAdminPermissions]
        : FIXED_USER_ROLE_PRESETS[preset as FixedUserRolePreset].filter((p) =>
            liveAdminPermissions.includes(p),
          );

    setTempSelectedPermissions(nextSelection);
    setTempActivePreset(preset);
  };

  // ── SINGLE PERMISSION TOGGLE (staged). Only ever toggles permissions
  // already inside liveAdminPermissions -- orphaned/unavailable
  // permissions never reach this handler (their checkboxes are
  // disabled, see the "No Longer Available" block below). After every
  // toggle the active preset is recomputed from scratch: this is what
  // auto-switches to Custom the instant the selection no longer matches
  // the chosen preset, with no separate mode-switch step required. ──
  const handlePermissionToggleTemp = (permission: string) => {
    setTempSelectedPermissions((prev) => {
      const next = prev.includes(permission)
        ? prev.filter((p) => p !== permission)
        : [...prev, permission];

      setTempActivePreset(detectPreset(next, liveAdminPermissions));
      return next;
    });
  };

  // ── GROUP TOGGLE (staged) -- same auto-recompute as single toggle. ──
  const handleGroupToggleTemp = (groupPermissions: string[]) => {
    setTempSelectedPermissions((prev) => {
      const allSelected = groupPermissions.every((p) => prev.includes(p));
      const next = allSelected
        ? prev.filter((p) => !groupPermissions.includes(p))
        : Array.from(new Set([...prev, ...groupPermissions]));

      setTempActivePreset(detectPreset(next, liveAdminPermissions));
      return next;
    });
  };

  // ── SELECT ALL (staged) -- always means every permission currently
  // available to this Admin, never a global list, never anything
  // outside liveAdminPermissions. Selecting everything the Admin has
  // is, by definition, Full Access, so the active tab resolves there
  // via the same detectPreset used everywhere else. ──
  const handleSelectAllTemp = () => {
    const allSelected = setsEqual(
      tempSelectedPermissions,
      liveAdminPermissions,
    );
    const next = allSelected ? [] : [...liveAdminPermissions];

    setTempSelectedPermissions(next);
    setTempActivePreset(detectPreset(next, liveAdminPermissions));
  };

  // ── SAVE ROLES: commit staged picks back into selectedPermissions.
  // Orphaned permissions were never part of tempSelectedPermissions, so
  // they are never re-added here -- this commit is the intentional
  // action that drops them from what the outer form's Save/Update will
  // submit. Cancel/Close (RightDrawer's onClose) never calls this --
  // it only closes the drawer, discarding all staged state. ──
  const handleSaveRoles = () => {
    setSelectedPermissions(tempSelectedPermissions);
    setRoleDrawerOpen(false);
  };

  const activePresetLabel =
    USER_ROLE_PRESET_LABELS[
      detectPreset(selectedPermissions, liveAdminPermissions)
    ];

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

        {/* STAFF ROLE / ASSIGNED KITCHEN / PIN — Waiter/Kitchen Staff
            structure (2026-09-01). Only meaningful for Restaurant/Cafe
            tenants (KOT workflow) -- every other business_category
            (Grocery/Pharmacy/etc, matches POSEntry.tsx's own gate) gets
            the plain, original User creation form with none of this.
            staffRole/assignedKitchenId/pin stay at their "admin"/""/""
            defaults for those tenants -- backend already treats a
            missing staff_role as unrestricted "admin". */}
        {isKotTenant && (
          <>
            <div>
              <label className="label">Staff Role</label>
              <select
                name="staffRole"
                value={form.staffRole}
                className="input"
                onChange={handleChange}
              >
                <option value="admin">Admin (unrestricted)</option>
                <option value="cashier">Cashier (unrestricted)</option>
                <option value="waiter">Waiter</option>
                <option value="kitchen_staff">Kitchen Staff</option>
              </select>
            </div>

            {/* ASSIGNED KITCHEN — required by the backend when Staff Role is
                Kitchen Staff (userRouteHandler.py rejects create/update
                without it); hidden otherwise since it's meaningless for any
                other role. */}
            {form.staffRole === "kitchen_staff" && (
              <div>
                <label className="label">
                  Assigned Kitchen <span className="text-red-500">*</span>
                </label>
                <select
                  name="assignedKitchenId"
                  value={form.assignedKitchenId}
                  className="input"
                  onChange={handleChange}
                >
                  <option value="">Select Kitchen</option>
                  {kitchens.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* PIN — POST /auth/staff-pin-login "fast terminal switching".
                Optional; only meaningful for waiter/cashier/kitchen_staff
                floor accounts, but left available for any role. Blank on
                edit means "leave unchanged" (see update_user's exclude_unset
                handling) -- it is never pre-filled with the existing PIN
                since the backend only stores pin_hash. */}
            <div>
              <label className="label">
                PIN {mode === "edit" && <span className="text-gray-400">(leave blank to keep current)</span>}
              </label>
              <input
                type="text"
                name="pin"
                placeholder="4-6 digit PIN"
                value={form.pin}
                maxLength={6}
                pattern="[0-9]*"
                className="input"
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "");
                  setForm((f) => ({ ...f, pin: digits }));
                }}
              />
            </div>
          </>
        )}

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
              {selectedPermissions.length > 0
                ? `${activePresetLabel} · ${selectedPermissions.length} Permission${
                    selectedPermissions.length > 1 ? "s" : ""
                  }`
                : "Select Roles"}
            </span>
            <span className="text-xs text-blue-600">Manage</span>
          </button>
          {orphanedPermissions.length > 0 && (
            <p className="text-xs text-amber-600 mt-1">
              {orphanedPermissions.length} previously-granted permission
              {orphanedPermissions.length > 1 ? "s are" : " is"} no longer
              available on this account. Open Manage to review.
            </p>
          )}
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
          {/* PRESET TABS */}
          <div className="flex flex-wrap gap-2 mb-2">
            {PRESET_TABS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`px-3 py-1 text-xs rounded-full border ${
                  tempActivePreset === preset
                    ? "bg-[#0146AD] text-white border-[#0146AD]"
                    : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                }`}
              >
                {USER_ROLE_PRESET_LABELS[preset]}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-base">
              Permissions ({tempSelectedPermissions.length})
            </span>
            <button
              type="button"
              onClick={handleSelectAllTemp}
              className="px-3 py-1 text-xs bg-gray-200 rounded"
            >
              {setsEqual(tempSelectedPermissions, liveAdminPermissions)
                ? "Unselect All"
                : "Select All"}
            </button>
          </div>

          {displayGroups.length === 0 && (
            <p className="text-xs text-gray-400">No roles available.</p>
          )}

          {displayGroups.map((group) => {
            const groupSelectedCount = group.permissions.filter((p) =>
              tempSelectedPermissions.includes(p),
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
                        checked={tempSelectedPermissions.includes(perm)}
                        onChange={() => handlePermissionToggleTemp(perm)}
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

          {/* ── ORPHANED PERMISSIONS — previously saved on this User, no
              longer held by the Admin. Visible, clearly marked, locked —
              never selectable, never re-addable. Saving drops them. ── */}
          {orphanedPermissions.length > 0 && (
            <div className="border border-amber-300 bg-amber-50 rounded-md p-3">
              <p className="font-semibold text-amber-800 mb-2">
                No Longer Available
              </p>
              <p className="text-xs text-amber-700 mb-2">
                These were previously granted to this User, but the Admin
                account no longer has them. They cannot be re-selected and
                will be removed when roles are saved.
              </p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                {orphanedPermissions.map((perm) => (
                  <label
                    key={perm}
                    className="flex items-start gap-2 min-w-0 opacity-60"
                  >
                    <input
                      type="checkbox"
                      checked
                      disabled
                      className="mt-0.5 shrink-0"
                    />
                    <span className="wrap-break-word min-w-0 flex-1 leading-snug line-through">
                      {perm}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </RightDrawer>
    </div>
  );
}
