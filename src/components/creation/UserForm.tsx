// components/creation/UserForm.tsx

import { useCallback, useEffect, useRef, useState } from "react";
import { getAllBranches } from "../../services/creations/branchService";
import { getKitchens } from "../../services/creations/kotMasterService";
import { getAllowedRoles, resetUserPassword } from "../../services/creations/userService";
import { getMyProfile } from "../../services/profileService";
import { createEmployee, getEmployees } from "../../services/creations/employeeService";
import RightDrawer from "../common/RightDrawer";
import { CATEGORY_PERMISSIONS } from "../auth/roleGroups";
import { normalizePermissions } from "../../utils/permissionAliases";
import {
  FIXED_USER_ROLE_PRESETS,
  FIXED_USER_ROLE_PRESET_ORDER,
  PRESET_FOR_STAFF_ROLE,
  RESTAURANT_ROLE_PRESET_ORDER,
  USER_ROLE_PRESET_LABELS,
  type FixedUserRolePreset,
  type UserRolePreset,
} from "../auth/userRoleGroups";
import { useAuthStore } from "../../store/authStore";
import { staffUsablePermissions } from "../../config/laundryNavigation";
import Select from "../common/Select";
import { HIDDEN_PERMISSIONS, buildDrawerGroups, permissionLabel } from "../auth/permissionCatalog";

// ── Merge every business category's permission groups into one flat,
// deduplicated grouping source for display purposes only. Whether a
// permission is actually selectable stays governed by liveAdminPermissions
// (the calling Admin's current, live, normalized permission set), not by
// this. ──
const ALL_CATEGORY_GROUPS: { label: string; permissions: string[] }[] =
  buildDrawerGroups(Object.values(CATEGORY_PERMISSIONS).flat(), {
    includeCatalog: true,
  });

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
  presets: FixedUserRolePreset[],
): UserRolePreset {
  if (setsEqual(selected, liveAdminPermissions)) {
    return "FULL_ACCESS";
  }

  for (const preset of presets) {
    const candidate = FIXED_USER_ROLE_PRESETS[preset].filter((perm) =>
      liveAdminPermissions.includes(perm),
    );

    // A preset this company has no permission for matches nothing (not even "nothing ticked").
    if (candidate.length > 0 && setsEqual(candidate, selected)) {
      return preset;
    }
  }

  return "CUSTOM";
}

/** Edit mode: the old password is never shown, the admin sets a new one here. */
function StaffPasswordReset({ userId }: { userId: number }) {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async () => {
    if (pw.length < 8) return setMsg({ ok: false, text: "Password must be at least 8 characters." });
    if (pw !== confirm) return setMsg({ ok: false, text: "Passwords do not match." });
    try {
      setBusy(true);
      const res = await resetUserPassword(userId, pw);
      setMsg({ ok: true, text: res.data?.message || "Password reset." });
      setPw("");
      setConfirm("");
      setOpen(false);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      setMsg({ ok: false, text: typeof detail === "string" ? detail : "Could not reset the password." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="md:col-span-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-gray-800">Password</p>
          <p className="text-xs text-gray-500">Set a new password if the user forgot it. They will be logged out everywhere.</p>
        </div>
        {!open && (
          <button type="button" className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100"
            onClick={() => { setOpen(true); setMsg(null); }}>
            Reset password
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input type="password" className="input" placeholder="New password" value={pw}
            autoComplete="new-password" onChange={(e) => { setPw(e.target.value); setMsg(null); }} />
          <input type="password" className="input" placeholder="Confirm new password" value={confirm}
            autoComplete="new-password" onChange={(e) => { setConfirm(e.target.value); setMsg(null); }} />
          <div className="flex gap-2 sm:col-span-2">
            <button type="button" disabled={busy} onClick={save}
              className="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">
              {busy ? "Saving..." : "Set new password"}
            </button>
            <button type="button" disabled={busy} className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
              onClick={() => { setOpen(false); setPw(""); setConfirm(""); setMsg(null); }}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}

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
    email: "",
    branch_id: "",
    status: "Active",
    // Waiter/Kitchen Staff structure (2026-09-01) -- "admin" = unrestricted
    // (matches every user created before this field existed), see
    // utils/roleGuard.py on the backend for what each value actually gates.
    staffRole: "admin",
    assignedKitchenId: "",
    employee_ids: [] as number[],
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
  // All employees, so an already-assigned inactive one can still be unticked.
  const [employees, setEmployees] = useState<{ id: number; name: string; active: boolean }[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [employeesError, setEmployeesError] = useState(false);
  const [employeePopupOpen, setEmployeePopupOpen] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const employeePickerRef = useRef<HTMLDivElement>(null);
  const employeeSearchRef = useRef<HTMLInputElement>(null);
  const [companyEmailError, setCompanyEmailError] = useState("");
  const [permissionsError, setPermissionsError] = useState("");

  // business_category gate (same values POSEntry.tsx checks) -- staff_role/
  // assigned_kitchen are KOT-only concepts, meaningless for a Grocery/
  // Pharmacy/etc tenant.
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const isKotTenant = businessCategory === "RESTAURANT" || businessCategory === "CAFE";
  // The fixed job presets are retail ones; none of them describes laundry staff.
  const isLaundryTenant = businessCategory === "LAUNDRY";
  const fixedPresets = isLaundryTenant ? [] : isKotTenant ? RESTAURANT_ROLE_PRESET_ORDER : FIXED_USER_ROLE_PRESET_ORDER;
  const presetTabs: UserRolePreset[] = ["FULL_ACCESS", ...fixedPresets, "CUSTOM"];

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
  // render for state to catch up. Returns null when the fetch fails, which
  // must never be read as "the Admin has no permissions". ──
  const fetchLiveAdminPermissions = useCallback(async (): Promise<string[] | null> => {
    try {
      const res = await getAllowedRoles();
      const live = staffUsablePermissions(
        businessCategory,
        normalizePermissions(res.data?.user?.permissions || []),
      );
      setLiveAdminPermissions(live);
      setPermissionsError("");
      return live;
    } catch (err) {
      console.log(err);
      setPermissionsError("Unable to load role permissions. Refresh and try again.");
      return null;
    }
  }, [businessCategory]);

  // ── Seed the form for the record being opened. Fetches live Admin
  // permissions FIRST, then derives selectedPermissions from the
  // stored roles against that fresh set -- avoids a race where the
  // record loads before the permissions fetch resolves. ──
  useEffect(() => {
    let cancelled = false;

    const seed = async () => {
      const [live, profile] = await Promise.all([
        fetchLiveAdminPermissions(),
        getMyProfile().catch(() => null),
      ]);
      if (cancelled) return;
      const companyEmail = profile?.data?.role === "admin"
        ? String(profile.data.email || "").trim()
        : "";
      setCompanyEmailError(companyEmail ? "" : "Unable to load Company Email. Refresh and try again.");

      if (mode === "edit" && initialData) {
        setForm({
          username: initialData.username || "",
          fullName: initialData.full_name || "",
          password: "",
          confirmPassword: "",
          email: companyEmail,
          branch_id: initialData.branch_id || "",
          status: initialData.status || "Active",
          staffRole: initialData.staff_role || "admin",
          assignedKitchenId: initialData.assigned_kitchen_id || "",
          employee_ids: initialData.employee_ids || [],
        });

        // Saved codes that do nothing for this staff login are dropped, not
        // reported as "no longer available"; the next save removes them.
        const stored = staffUsablePermissions(
          businessCategory,
          normalizePermissions(initialData.roles || initialData.permissions || []),
        );

        // Without the live list, keep the saved roles exactly as they are.
        setRawStoredRoles(live ? stored : []);
        setSelectedPermissions(live ? stored.filter((p) => live.includes(p)) : stored);
      } else {
        setForm({
          username: "",
          fullName: "",
          password: "",
          confirmPassword: "",
          email: companyEmail,
          branch_id: "",
          status: "Active",
          staffRole: "admin",
          assignedKitchenId: "",
          employee_ids: [],
        });

        setRawStoredRoles([]);
        setSelectedPermissions([]);
      }
    };

    seed();

    return () => {
      cancelled = true;
    };
  }, [mode, initialData, businessCategory, fetchLiveAdminPermissions]);

  useEffect(() => {
    const selectedNames = form.employee_ids.map((id) => employees.find((employee) => employee.id === id)?.name);
    setFormData?.({
      ...form,
      // full_name remains a required legacy user field; IDs remain the assignment source.
      fullName: selectedNames.every(Boolean) ? selectedNames.join(", ") : form.fullName,
      roles: selectedPermissions,
      status: form.status,
    });
  }, [form, employees, selectedPermissions, setFormData]);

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

  // KOT-only fetch. Non-KOT tenants have no KOT_MASTERS permission --
  // calling this unconditionally hit GET /kot-masters/kitchens and always
  // got backend 403 (QA-026). Gate on isKotTenant like the rest of the
  // KOT-only fields in this file.
  useEffect(() => {
    if (!isKotTenant) {
      setKitchens([]);
      return;
    }

    getKitchens()
      .then((res) => setKitchens(res.data?.data || []))
      .catch((err) => {
        console.log(err);
        setKitchens([]);
      });
  }, [isKotTenant]);

  useEffect(() => {
    let cancelled = false;
    getEmployees().then((response) => {
      if (cancelled) return;
      const rows = response?.data?.data ?? response?.data ?? [];
      setEmployees(rows.map((row: any) => ({
        id: Number(row.id), name: row.name, active: row.status === "Active",
      })));
    }).catch(() => {
      if (!cancelled) setEmployeesError(true);
    }).finally(() => {
      if (!cancelled) setEmployeesLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!employeePopupOpen) return;
    employeeSearchRef.current?.focus();
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!employeePickerRef.current?.contains(event.target as Node)) setEmployeePopupOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [employeePopupOpen]);

  // A user needs an employee record: make it here instead of leaving the form for Employees first (2026-12-26).
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [addEmployeeError, setAddEmployeeError] = useState("");
  const addEmployee = async () => {
    const name = employeeSearch.trim();
    if (!name || addingEmployee) return;
    setAddingEmployee(true);
    setAddEmployeeError("");
    try {
      const response: any = await createEmployee({ name, status: "Active" });
      const row = response?.data?.data ?? response?.data ?? {};
      const id = Number(row.id);
      if (!id) throw new Error("The new employee came back without an id.");
      setEmployees((list) => [...list, { id, name: row.name || name, active: true }]);
      setForm((current) => ({ ...current, employee_ids: [...current.employee_ids, id] }));
      setEmployeeSearch("");
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      setAddEmployeeError(typeof detail === "string" && detail ? detail : "Could not add the employee.");
    } finally {
      setAddingEmployee(false);
    }
  };

  const toggleEmployee = (id: number) => {
    setForm((current) => ({
      ...current,
      employee_ids: current.employee_ids.includes(id)
        ? current.employee_ids.filter((selectedId) => selectedId !== id)
        : [...current.employee_ids, id],
    }));
  };

  const selectedEmployees = form.employee_ids.map((id) => {
    const match = employees.find((employee) => employee.id === id);
    return { id, name: match?.name || `Employee #${id}`, inactive: match?.active === false };
  });
  const hasInactiveSelection = selectedEmployees.some((employee) => employee.inactive);
  const filteredEmployees = employees.filter((employee) =>
    (employee.active || form.employee_ids.includes(employee.id)) &&
    employee.name.toLocaleLowerCase().includes(employeeSearch.trim().toLocaleLowerCase()),
  );

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
    // A new waiter / kitchen account starts with the permissions its screen needs. Roles the admin ticked by hand stay.
    if (mode !== "edit" && e.target.name === "staffRole") {
      const current = detectPreset(selectedPermissions, liveAdminPermissions, fixedPresets);
      if (selectedPermissions.length === 0 || current === "WAITER" || current === "KITCHEN") {
        const preset = PRESET_FOR_STAFF_ROLE[e.target.value];
        setSelectedPermissions(
          preset ? FIXED_USER_ROLE_PRESETS[preset].filter((p) => liveAdminPermissions.includes(p)) : [],
        );
      }
    }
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
  // Umbrella / retired keys are never shown as tickable rows (same rule as the Admin drawer).
  const ungroupedPermissions = liveAdminPermissions.filter(
    (p) => !groupedPermSet.has(p) && !HIDDEN_PERMISSIONS.has(p),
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
    if (!live) return;
    const seeded = selectedPermissions.filter((p) => live.includes(p));

    setTempSelectedPermissions(seeded);
    setTempActivePreset(detectPreset(seeded, live, fixedPresets));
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

      setTempActivePreset(detectPreset(next, liveAdminPermissions, fixedPresets));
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

      setTempActivePreset(detectPreset(next, liveAdminPermissions, fixedPresets));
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
    setTempActivePreset(detectPreset(next, liveAdminPermissions, fixedPresets));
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
      detectPreset(selectedPermissions, liveAdminPermissions, fixedPresets)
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
            autoComplete="off"
          />
        </div>

        {/* EMPLOYEE SELECTION */}
        <div ref={employeePickerRef} className="relative" onKeyDown={(event) => {
          if (event.key === "Escape" && employeePopupOpen) {
            setEmployeePopupOpen(false);
            (employeePickerRef.current?.querySelector("button[aria-expanded]") as HTMLButtonElement | null)?.focus();
          }
        }}>
          <label className="label" id="user-employee-label">
            Employee Name <span className="text-red-500">*</span>
          </label>
          <button type="button" aria-labelledby="user-employee-label" aria-expanded={employeePopupOpen}
            aria-controls="user-employee-options" aria-haspopup="dialog"
            onClick={() => { setEmployeePopupOpen((open) => !open); setEmployeeSearch(""); }}
            className="input mt-1 flex min-h-10 h-auto w-full items-center justify-between gap-2 text-left">
            <span className="flex min-w-0 flex-1 flex-wrap gap-1">
              {selectedEmployees.length ? selectedEmployees.map((employee) => (
                <span key={employee.id} className={`max-w-full truncate rounded px-2 py-0.5 text-xs ${employee.inactive ? "bg-amber-100 text-amber-800" : "bg-blue-50 text-[#0146AD]"}`}>{employee.name}</span>
              )) : <span className="text-gray-400">Select employees</span>}
            </span>
            <span className="shrink-0 text-xs text-gray-600">{selectedEmployees.length} selected ▾</span>
          </button>
          {employeePopupOpen && <div id="user-employee-options" role="dialog" aria-label="Select employees"
            className="absolute z-30 mt-1 w-full rounded-md border border-gray-300 bg-white p-2 shadow-lg">
            <input ref={employeeSearchRef} type="search" aria-label="Search employees" placeholder="Search employees"
              value={employeeSearch} onChange={(event) => setEmployeeSearch(event.target.value)}
              className="input mb-2 w-full" />
            <div className="max-h-72 overflow-y-auto" role="group" aria-label="Available employees">
              {employeesLoading ? <p role="status" className="p-2 text-gray-500">Loading employees...</p>
                : employeesError ? <p role="alert" className="p-2 text-red-700">Unable to load employees. Refresh and try again.</p>
                : filteredEmployees.length ? filteredEmployees.map((employee) => (
                  <label key={employee.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-blue-50 focus-within:bg-blue-50">
                    <input type="checkbox" checked={form.employee_ids.includes(employee.id)}
                      onChange={() => toggleEmployee(employee.id)} />
                    <span className="min-w-0 truncate">{employee.name}</span>
                    {!employee.active && <span className="shrink-0 text-xs text-amber-700">Inactive</span>}
                  </label>
                )) : <p role="status" className="p-2 text-gray-500">
                  {employeeSearch.trim() ? "No employees match your search." : "No active employees available."}
                </p>}
            </div>
            {!employeesLoading && !employeesError && employeeSearch.trim() &&
              !employees.some((employee) => employee.name.trim().toLocaleLowerCase() === employeeSearch.trim().toLocaleLowerCase()) &&
              <button type="button" onClick={addEmployee} disabled={addingEmployee}
                className="mt-2 w-full rounded border border-dashed border-[#0146AD] px-2 py-1.5 text-left text-sm font-medium text-[#0146AD] hover:bg-blue-50 disabled:opacity-60">
                {addingEmployee ? "Adding employee..." : `+ Add "${employeeSearch.trim()}" as a new employee`}
              </button>}
            {!employeesLoading && !employeesError && !employeeSearch.trim() &&
              <p className="mt-2 px-2 text-xs text-gray-500">Type a name to add a new employee here.</p>}
            {addEmployeeError && <p role="alert" className="mt-1 px-2 text-xs text-red-700">{addEmployeeError}</p>}
          </div>}
          {hasInactiveSelection && <p className="mt-1 text-xs text-amber-700">
            Untick inactive employees before saving.
          </p>}
        </div>

        {/* PASSWORD (edit: separate reset action; the update API never changes it) */}
        {mode === "edit" && initialData?.id ? <StaffPasswordReset userId={Number(initialData.id)} /> : <>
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
            autoComplete="new-password"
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
            autoComplete="new-password"
          />
        </div>
        </>}

        {/* Company Email comes from the authenticated Admin profile. */}
        <div>
          <label className="label" htmlFor="user-company-email">
            Company Email <span className="text-red-500">*</span>
          </label>
          <input
            id="user-company-email"
            type="email"
            name="email"
            placeholder="Company Email"
            value={form.email}
            className="input"
            readOnly
            autoComplete="off"
          />
          {companyEmailError && <p role="alert" className="mt-1 text-red-700">{companyEmailError}</p>}
        </div>

        {/* BRANCH */}
        <div>
          <label className="label">
            Branch <span className="text-red-500">*</span>
          </label>

          <Select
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
          </Select>
        </div>

        {/* STAFF ROLE / ASSIGNED KITCHEN — Waiter/Kitchen Staff
            structure (2026-09-01). Only meaningful for Restaurant/Cafe
            tenants (KOT workflow) -- every other business_category
            (Grocery/Pharmacy/etc, matches POSEntry.tsx's own gate) gets
            the plain, original User creation form with none of this.
            staffRole/assignedKitchenId stay at their "admin"/"" defaults
            for those tenants -- backend already treats a missing
            staff_role as unrestricted "admin". */}
        {isKotTenant && (
          <>
            <div>
              <label className="label">Staff Role</label>
              <Select
                name="staffRole"
                value={form.staffRole}
                className="input"
                onChange={handleChange}
              >
                <option value="admin">Admin (unrestricted)</option>
                <option value="cashier">Cashier (unrestricted)</option>
                {/* Waiter / Kitchen Staff need the screen licence the super admin gave this company
                    (WAITER_SCREEN / KDS_SCREEN). An account that already has the role keeps showing it. */}
                {(liveAdminPermissions.includes("WAITER_SCREEN") || form.staffRole === "waiter") && (
                  <option value="waiter">Waiter</option>
                )}
                {(liveAdminPermissions.includes("KDS_SCREEN") || form.staffRole === "kitchen_staff") && (
                  <option value="kitchen_staff">Kitchen Staff</option>
                )}
              </Select>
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
                <Select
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
                </Select>
              </div>
            )}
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
          {permissionsError && (
            <p role="alert" className="mt-1 text-xs text-red-700">{permissionsError}</p>
          )}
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
            {presetTabs.map((preset) => (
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

          {isLaundryTenant && (
            <p className="text-xs text-gray-500">
              Staff use the Laundry pages only. Accounting, other reports and
              company settings need the company admin login. Laundry Masters and
              Laundry Settings let staff change prices, offers and counter options
              of their own branch only.
            </p>
          )}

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

                <div className="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2 mt-2 pl-6">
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
                        {permissionLabel(perm)}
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
              <div className="grid grid-cols-1 gap-x-3 gap-y-2 sm:grid-cols-2">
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
                      {permissionLabel(perm)}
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
