import { useState } from "react";
import { X } from "lucide-react";

const roleOptions = [
  "PO-Series",
  "PAYMENT",
  "JOURNAL",
  "QT-Series",
  "BL-PURCHASE RETURN",
  "SERVICE QUOTATION",
  "CONTRA",
  "DEBIT NOTE",
  "STOCK_TRANSFER_EXTERNAL",
  "SERVICE",
];

const companyOptions = [
  "ABC Trading",
  "Dubai Hyper Market",
  "Emirates Wholesale",
];

type Props = {
  mode?: "create" | "edit";
  initialData?: any;
  role?: "superAdmin" | "admin";
};

export default function AdminForm({
  mode = "create",
  initialData,
  role = "admin",
}: Props) {

  const isSuperAdmin =
    role === "superAdmin";

  const isCreate =
    mode === "create";

  const isEdit =
    mode === "edit";

  const [selectedRoles, setSelectedRoles] = useState<string[]>(
    initialData?.selectedRoles || []
  );

  const [openRoles, setOpenRoles] = useState(false);

  const [searchRole, setSearchRole] = useState("");

  const [form, setForm] = useState({
    fullName:
      initialData?.fullName || "",

    username:
      initialData?.username || "",

    email:
      initialData?.email || "",

    phone:
      initialData?.phone || "",

    company:
      initialData?.company || "",

    password: "",

    confirmPassword: "",

    plan:
      initialData?.plan || "",

    allowedUsers:
      initialData?.allowedUsers || "",

    allowedBranches:
      initialData?.allowedBranches || "",

    expiryDate:
      initialData?.expiryDate || "",

    status:
      initialData?.status || "Requested",
  });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement
    >
  ) => {

    setForm({
      ...form,

      [e.target.name]:
        e.target.value,
    });
  };

  // SELECT ROLE
  const handleRoleSelect = (role: string) => {

    if (!selectedRoles.includes(role)) {

      setSelectedRoles([
        ...selectedRoles,
        role,
      ]);

    }

    // CLEAR SEARCH ONLY
    setSearchRole("");

  };

  // REMOVE ROLE
  const removeRole = (role: string) => {

    setSelectedRoles(
      selectedRoles.filter(
        (r) => r !== role
      )
    );

  };

  return (
    <div className="flex flex-col h-full bg-white">

      {/* BODY */}
      <div
        className="
          flex-1
          overflow-y-auto
          px-5
          
          space-y-4
          text-sm
        "
      >

        {/* USERNAME */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Username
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

        {/* ADMIN NAME */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Admin Name
          </label>

          <input
            type="text"
            name="fullName"
            value={form.fullName}
            placeholder="Admin Name"
            className="input"
            onChange={handleChange}
          />

        </div>

        {/* COMPANY */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Select Company
          </label>

          <select
            name="company"
            value={form.company}
            className="
              input
              disabled:bg-gray-100
              disabled:cursor-not-allowed
            "
            onChange={handleChange}
            disabled={!isSuperAdmin}
          >

            <option value="">
              Select Company
            </option>

            {companyOptions.map(
              (company) => (
                <option
                  key={company}
                  value={company}
                >
                  {company}
                </option>
              )
            )}

          </select>

        </div>

        {/* EMAIL */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">

            Email

            <span className="text-red-500 ml-1">
              *
            </span>

          </label>

          <input
            required
            type="email"
            name="email"
            value={form.email}
            placeholder="Email"
            className="
              input
              disabled:bg-gray-100
              disabled:cursor-not-allowed
            "
            onChange={handleChange}
            disabled={isEdit}
          />

        </div>

        {/* PHONE */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Phone
          </label>

          <input
            type="text"
            name="phone"
            value={form.phone}
            placeholder="Phone"
            className="input"
            onChange={handleChange}
          />

        </div>

        {/* PASSWORD */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">

            Password

            {isCreate && (
              <span className="text-red-500 ml-1">
                *
              </span>
            )}

          </label>

          <input
            required={isCreate}
            type="password"
            name="password"
            value={form.password}
            placeholder={
              isCreate
                ? "Password"
                : "Leave empty to keep current password"
            }
            className="input"
            onChange={handleChange}
          />

        </div>

        {/* CONFIRM PASSWORD */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Confirm Password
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

        {/* PLAN */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Plan
          </label>

          <select
            name="plan"
            value={form.plan}
            className="
              input
              disabled:bg-gray-100
              disabled:cursor-not-allowed
            "
            onChange={handleChange}
            disabled={!isSuperAdmin}
          >

            <option value="">
              Select Plan
            </option>

            <option value="Basic">
              Basic
            </option>

            <option value="Standard">
              Standard
            </option>

            <option value="Premium">
              Premium
            </option>

            <option value="Costomize">
              Costomize Plan
            </option>

          </select>

        </div>

        {/* CUSTOMIZE PLAN ROLES */}
        {form.plan === "Costomize" && (

          <div className="relative space-y-2">

            <label className="text-slate-700 font-medium">
              Plan Roles
            </label>

            {/* SELECT BOX */}
            <div className="
              border
              border-gray-300
              rounded-md
              min-h-[31px]
              px-2
              py-1
              bg-white
              flex
              items-center
              gap-2
            "
            >

              {/* LEFT CONTENT */}
              <div
                className="
                      flex-1
                      flex
                      flex-wrap
                      gap-2
                      items-center
                    "
              >

                {/* SELECTED ROLES */}
                {selectedRoles.map((role) => (

                  <div
                    key={role}
                    className="
                          flex
                          items-center
                          gap-2
                          bg-blue-100
                          text-blue-700
                          px-3
                          py-1
                          rounded-full
                          text-xs
                        "
                  >

                    <span>
                      {role}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeRole(role)}
                      className="
                          bg-red-500
                          text-white
                          rounded-full
                          w-4
                          h-4
                          flex
                          items-center
                          justify-center
                        "
                    >

                      <X size={10} />

                    </button>

                  </div>

                ))}

                {/* SEARCH INPUT */}
                <input
                  type="text"
                  placeholder="Search Roles..."
                  value={searchRole}
                  onChange={(e) =>
                    setSearchRole(e.target.value)
                  }
                  className="
                    flex-1
                    
                    min-w-[120px]
                    outline-none
                    text-sm
                  "
                />

              </div>

              {/* RIGHT BUTTON */}
              <button
                type="button"
                onClick={() =>
                  setOpenRoles(!openRoles)
                }
                className="
                  shrink-0
                  text-white
                  h-6
                  w-8
                  rounded-lg
                  bg-[#0145AD]
                  flex
                  items-center
                  justify-center
                  transition-all
                  duration-300
                "
              >

                <span
                  className={`
                    transition-transform
                    duration-300
                    ${openRoles ? "rotate-180" : ""}
                  `}
                >
                  ▼
                </span>

              </button>

            </div>

            {/* DROPDOWN */}
            {openRoles && (

              <div
                className="
                          absolute
                          z-50
                          w-full
                          mt-1
                          bg-white
                          border
                          border-gray-300
                          rounded-xl
                          shadow-lg
                          max-h-60
                          overflow-y-auto
                        "
              >

                {roleOptions
                  // REMOVE SELECTED ITEMS
                  .filter(
                    (role) =>
                      !selectedRoles.includes(role)
                  )

                  // SEARCH FILTER
                  .filter((role) =>
                    role
                      .toLowerCase()
                      .includes(
                        searchRole.toLowerCase()
                      )
                  )

                  .map((role) => (

                    <div
                      key={role}
                      onClick={() =>
                        handleRoleSelect(role)
                      }
                      className="
                              px-4
                              py-1
                              hover:bg-blue-50
                              cursor-pointer
                              text-sm
                            "
                    >

                      {role}

                    </div>

                  ))}

                {/* EMPTY MESSAGE */}
                {roleOptions.filter(
                  (role) =>
                    !selectedRoles.includes(role) &&
                    role
                      .toLowerCase()
                      .includes(
                        searchRole.toLowerCase()
                      )
                ).length === 0 && (

                    <div className="px-4 py-3 text-sm text-gray-400">

                      No Roles Found

                    </div>

                  )}

              </div>

            )}

          </div>

        )}

        {/* USERS */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Allowed Users
          </label>

          <input
            type="number"
            name="allowedUsers"
            value={form.allowedUsers}
            placeholder="Allowed Users"
            className="
              input
              disabled:bg-gray-100
              disabled:cursor-not-allowed
            "
            onChange={handleChange}
            disabled={!isSuperAdmin}
          />

        </div>

        {/* BRANCHES */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Allowed Branches
          </label>

          <input
            type="number"
            name="allowedBranches"
            value={form.allowedBranches}
            placeholder="Allowed Branches"
            className="
              input
              disabled:bg-gray-100
              disabled:cursor-not-allowed
            "
            onChange={handleChange}
            disabled={!isSuperAdmin}
          />

        </div>

        {/* EXPIRY */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Expiry Date
          </label>

          <input
            type="date"
            name="expiryDate"
            value={form.expiryDate}
            className="
              input
              disabled:bg-gray-100
              disabled:cursor-not-allowed
            "
            onChange={handleChange}
            disabled={!isSuperAdmin}
          />

        </div>

        {/* SUSPEND / UNSUSPEND BUTTON */}
        {isEdit && (

          <div className="pt-1">

            <button
              type="button"
              onClick={() => {

                setForm({
                  ...form,

                  status:
                    form.status === "Suspended"
                      ? "Active"
                      : "Suspended",
                });
              }}
              className={`
                          px-5
                          h-8
                          rounded-xl
                          text-white
                          font-semibold
                          transition-all
                          duration-300

        ${form.status === "Suspended"
                  ? "bg-red-500 hover:bg-red-600"
                  : "bg-green-500 hover:bg-green-600"
                }
              `}
            >

              {form.status === "Suspended"
                ? "Suspend "
                : "Unsuspend "}

            </button>

          </div>

        )}

      </div>

    </div>
  );
}