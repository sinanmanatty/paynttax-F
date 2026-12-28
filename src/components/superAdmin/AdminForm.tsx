import { useEffect, useState } from "react";
import PasswordChangeSection from "../common/PasswordChangeSection";
import {
  PLATFORM_MIN_PASSWORD_LENGTH,
  TENANT_MIN_PASSWORD_LENGTH,
  passwordPolicyError,
} from "../../utils/passwordPolicy";
import RightDrawer from "../common/RightDrawer";
import {
  BUSINESS_CATEGORIES,
  CATEGORY_PERMISSIONS,
  type BusinessCategory,
} from "../auth/roleGroups";
import { defaultCurrencyForCountry } from "../../utils/currencyFromCountry";
import Select from "../common/Select";
import { HIDDEN_PERMISSIONS, buildDrawerGroups, permissionLabel } from "../auth/permissionCatalog";
import { getCompanySubscription } from "../../services/subscriptionService";

type Props = {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: any;
  onStatusChange?: (status: string) => void;
  isSelfProfile?: boolean;
  // The country the new Admin will inherit (the creating SuperAdmin's own
  // country -- Admin.country is set server-side from it, see
  // adminRouteHandler.create_admin_handler). Used only to preview/pre-fill
  // the currency that will be assigned; not sent anywhere itself.
  inheritedCountry?: string | null;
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
  businessCategory: BusinessCategory | "";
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
  inheritedCountry = null,
}: Props) {
  // A company on a plan (trial or paid) gets users / branches / expiry from
  // its subscription; the server refuses manual changes to them.
  const [planName, setPlanName] = useState<string | null>(null);
  useEffect(() => {
    setPlanName(null);
    if (mode !== "edit" || isSelfProfile || !initialData?.id) return;
    let cancelled = false;
    getCompanySubscription(initialData.id)
      .then((company) => {
        if (cancelled || company.subscription.state === "legacy") return;
        setPlanName(company.subscription.plan?.name ?? "a plan");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mode, isSelfProfile, initialData?.id]);
  const planManaged = planName !== null;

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
    businessCategory: "SUPERMARKET",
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
  const [tempCategory, setTempCategory] = useState<BusinessCategory | "">("");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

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
        businessCategory:
          initialData.business_category ||
          initialData.businessCategory ||
          "",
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
        businessCategory: "SUPERMARKET" as BusinessCategory,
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

  // CREATE MODE — preview/pre-fill the currency this Admin will get.
  // Admin.country is set server-side from the creating SuperAdmin's own
  // country (see adminRouteHandler.create_admin_handler), so this only
  // shows what the backend will derive anyway if left untouched — it does
  // not itself decide the country. Only runs while the field is still
  // untouched, so it never clobbers a value the SuperAdmin already edited.
  useEffect(() => {
    if (mode !== "create" || initialData) return;
    // Outside a state updater: telling the parent from inside one is a React "update while rendering" error.
    if (form.currencySymbol) return;
    const updated = { ...form, currencySymbol: defaultCurrencyForCountry(inheritedCountry) };
    setForm(updated);
    setFormData?.(updated);
    // Only mode, the record and the country decide this; `form` is read once, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialData, inheritedCountry]);

  // Create mode: the platform sets this company password (AdminCreate rule).
  const createPasswordError = form.password
    ? passwordPolicyError(form.password, PLATFORM_MIN_PASSWORD_LENGTH)
    : null;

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

  // ── DRAWER-SCOPED: permission groups for the staged (temp) category,
  // plus any staged permissions that don't belong to it (kept visible
  // under "Other" instead of being silently dropped — e.g. an existing
  // Admin's saved custom_roles that predate/don't match this category) ──
  const presetGroups =
    tempCategory && CATEGORY_PERMISSIONS[tempCategory as BusinessCategory]
      ? CATEGORY_PERMISSIONS[tempCategory as BusinessCategory]
      : [];
  // Groups and names follow the sidebar. Every sidebar page is listed so it
  // can be ticked; the category preset only decides what is pre-ticked.
  const drawerCategoryGroups =
    presetGroups.length === 0
      ? presetGroups
      : buildDrawerGroups(presetGroups, { includeCatalog: true });
  const categoryPermissions = drawerCategoryGroups.flatMap(
    (group) => group.permissions,
  );
  const categoryPermissionSet = new Set(categoryPermissions);
  const orphanPermissions = tempSelectedRoles.filter(
    (r) => !categoryPermissionSet.has(r) && !HIDDEN_PERMISSIONS.has(r),
  );
  const displayDrawerGroups =
    orphanPermissions.length > 0
      ? [...drawerCategoryGroups, { label: "Other", permissions: orphanPermissions }]
      : drawerCategoryGroups;
  const allCategorySelected =
    categoryPermissions.length > 0 &&
    categoryPermissions.every((p) => tempSelectedRoles.includes(p));

  // ── BUSINESS CATEGORY CHANGE (staged, inside drawer only): replaces the
  // staged permission set with the newly selected category's full default
  // preset. Does not touch form.selectedRoles / form.businessCategory
  // until "Save Roles" is clicked. ──
  const handleCategoryChangeTemp = (
    e: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    const newCategory = e.target.value as BusinessCategory | "";
    const newCategoryOptions = newCategory
      ? (CATEGORY_PERMISSIONS[newCategory] || []).flatMap(
          (group) => group.permissions,
        )
      : [];
    setTempCategory(newCategory);
    setTempSelectedRoles(newCategoryOptions);
    setExpandedGroups(new Set());
  };

  // ── EXPAND/COLLAPSE: toggles module visibility only, never touches
  // which permissions are selected ──
  const toggleGroupExpanded = (label: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  };

  // ── OPEN ROLE DRAWER: seed staging state from committed form values ──
  const handleOpenRoleDrawer = () => {
    setTempSelectedRoles([...form.selectedRoles]);
    setTempCategory(form.businessCategory);
    setExpandedGroups(new Set());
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

  // ── SELECT ALL (inside role drawer, staged) — scoped to the current
  // category's permissions only; any "Other" orphan permissions are left
  // exactly as they are either way ──
  const handleSelectAllTemp = () => {
    setTempSelectedRoles((prev) => {
      if (allCategorySelected) {
        return prev.filter((p) => !categoryPermissions.includes(p));
      }
      return Array.from(new Set([...prev, ...categoryPermissions]));
    });
  };

  // ── SAVE ROLES: commit staged category + staged picks back into the
  // main form. Cancel/close without Save discards both. ──
  const handleSaveRoles = () => {
    const updatedForm = {
      ...form,
      businessCategory: tempCategory,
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
            <label>Company Name <span className="text-red-500">*</span></label>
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
            <label>Company Admin <span className="text-red-500">*</span></label>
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
            <label>
              Phone <span className="text-red-500">*</span>
            </label>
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
          <div>
            <label>Currency</label>
            {/* Country is inherited from the SuperAdmin server-side (no
                separate country picker here by design), so this field just
                shows/lets the SuperAdmin override the currency that
                country implies -- pre-filled by the effect above, editable
                like any other field. */}
            <input
              type="text"
              name="currencySymbol"
              value={form.currencySymbol}
              placeholder="e.g. INR, AED, SAR"
              className="input"
              autoComplete="off"
              onChange={handleChange}
            />
          </div>
        </div>

        {/* ── LOGIN DETAILS ── */}
        <div className="space-y-4">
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
                  className={`input ${createPasswordError ? "border-red-500" : ""}`}
                  autoComplete="new-password"
                  onChange={handleChange}
                />
                <p className={`text-xs mt-1 ${createPasswordError ? "text-red-500" : "text-gray-500"}`}>
                  {createPasswordError || `At least ${PLATFORM_MIN_PASSWORD_LENGTH} characters.`}
                </p>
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

        {/* ── PASSWORD CHANGE ──
            showCurrentPassword only when isSelfProfile -- Admin editing
            their OWN password (AdminProfileForm.tsx, self-service, goes
            through /profile/change-password which verifies it). When a
            Super Admin edits another Admin here (isSelfProfile=false,
            AdminPage.tsx), this is an administrative reset -- it goes
            through /admin/{id}/change-password (AdminChangePassword
            schema, new_password only, no current_password field at all),
            so asking for the Admin's current password would be both
            misleading and never actually used. Same pattern already used
            in SuperAdminForm.tsx. ── */}
        {mode === "edit" && (
          <PasswordChangeSection
            form={form}
            setForm={(updated: any) => {
              setForm(updated);
              setFormData?.(updated);
            }}
            showCurrentPassword={isSelfProfile}
            mode={mode}
            minLength={isSelfProfile ? TENANT_MIN_PASSWORD_LENGTH : PLATFORM_MIN_PASSWORD_LENGTH}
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
                  {form.businessCategory
                    ? BUSINESS_CATEGORIES.find(
                        (cat) => cat.value === form.businessCategory,
                      )?.label || form.businessCategory
                    : "Select Roles"}
                </span>
                <span className="text-xs text-blue-600">Manage</span>
              </button>
            </div>

            {planManaged && (
              <p className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                This company is on {planName}. Users, branches and expiry follow the plan; change them from
                the Payment button (record a payment or change the plan).
              </p>
            )}
            <div>
              <label>
                Allowed Users <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="allowedUsers"
                min="1"
                disabled={planManaged}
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
                min="1"
                disabled={planManaged}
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
                disabled={planManaged}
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
                    // P4-F03: the backend accepts only "Requested" for a re-request ("Pending" was always 403).
                    onClick={() => onStatusChange?.("Requested")}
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
          {/* ── BUSINESS CATEGORY (staged — only applied on Save Roles) ── */}
          <div>
            <label>Business Category</label>
            <Select
              value={tempCategory}
              className="input"
              onChange={handleCategoryChangeTemp}
            >
              <option value="">Select Business Category</option>
              {BUSINESS_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-base">Add Roles</span>
            <button
              type="button"
              onClick={handleSelectAllTemp}
              className="min-h-11 rounded bg-gray-200 px-3 py-2 text-sm xl:min-h-0 xl:py-1 xl:text-xs"
            >
              {allCategorySelected ? "Unselect All" : "Select All"}
            </button>
          </div>

          {displayDrawerGroups.length === 0 && (
            <p className="text-xs text-gray-400">
              Select a business category to manage permissions.
            </p>
          )}

          {displayDrawerGroups.map((group) => {
            const groupSelectedCount = group.permissions.filter((p) =>
              tempSelectedRoles.includes(p),
            ).length;
            const groupAllSelected =
              groupSelectedCount === group.permissions.length;
            const groupSomeSelected =
              groupSelectedCount > 0 && !groupAllSelected;
            const isExpanded = expandedGroups.has(group.label);

            return (
              <div
                key={group.label}
                className="border border-gray-200 rounded-md p-3"
              >
                <div className="flex min-h-11 items-center justify-between gap-2">
                  <label className="flex items-center gap-2 font-semibold cursor-pointer min-w-0 flex-1">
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
                  <span className="shrink-0 rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">
                    {groupSelectedCount}/{group.permissions.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleGroupExpanded(group.label)}
                    className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded border border-gray-300 text-base font-semibold hover:bg-gray-100 xl:min-h-6 xl:min-w-6 xl:text-sm"
                    aria-label={
                      isExpanded
                        ? `Collapse ${group.label}`
                        : `Expand ${group.label}`
                    }
                  >
                    {isExpanded ? "−" : "+"}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:pl-6">
                    {group.permissions.map((perm) => (
                      <label
                        key={perm}
                        className="flex min-h-10 min-w-0 cursor-pointer items-start gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={tempSelectedRoles.includes(perm)}
                          onChange={() => handleRoleToggleTemp(perm)}
                          className="mt-0.5 shrink-0"
                        />
                        <span className="wrap-break-word min-w-0 flex-1 leading-snug">
                          {permissionLabel(perm)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </RightDrawer>
    </div>
  );
}
