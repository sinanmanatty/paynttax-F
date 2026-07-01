// components/creation/UserForm.tsx

import { useEffect, useState } from "react";
import { getAllBranches } from "../../services/creations/branchService";
import { getAllowedRoles } from "../../services/creations/userService";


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

  useEffect(() => {
    getAllowedRoles()
      .then((res) => {

        console.log("USER:", res.data.user);

        setRoleOptions(
          res.data.user?.permissions || []
        );

      })
      .catch((err) => {
        console.log(err);
        setRoleOptions([]);
      });
  }, []);

  useEffect(() => {

    if (
      mode === "edit" &&
      initialData
    ) {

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

      setSelectedRoles(
        initialData.permissions ||
        initialData.roles ||
        []
      );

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

  }, [
    form,
    selectedRoles,
    setFormData,
  ]);


  useEffect(() => {

    const loadBranches =
      async () => {

        try {

          const response =
            await getAllBranches();

          console.log(response.data);

          setBranches(
            response.data || []
          );

        } catch (error) {

          console.log(error);

        }

      };

    loadBranches();

  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };






  const handleRoleToggle = (role: string) => {

    let updatedRoles = [...selectedRoles];

    if (updatedRoles.includes(role)) {

      updatedRoles =
        updatedRoles.filter(
          (r) => r !== role
        );

    } else {

      updatedRoles.push(role);

    }

    setSelectedRoles(updatedRoles);
  };

  const handleSelectAllRoles = () => {

    const allSelected =
      selectedRoles.length === roleOptions.length;

    setSelectedRoles(
      allSelected
        ? []
        : [...roleOptions]
    );
  };


  return (
    <div className="flex flex-col h-full">

      {/* SCROLL AREA */}
      <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4 text-sm">

        {/* USERNAME */}
        <div>
          <label>Username   <span className="text-red-500">*</span>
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
          <label>Employee Name   <span className="text-red-500">*</span>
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
          <label>Password   <span className="text-red-500">*</span>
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
          <label>
            Confirm Password
            <span className="text-red-500">*</span>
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
          <label>Joining Date   <span className="text-red-500">*</span>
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
          <label>Email  <span className="text-red-500">*</span>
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
          <label>Branch <span className="text-red-500">*</span></label>

          <select
            name="branch_id"
            value={form.branch_id}
            className="input"
            onChange={handleChange}
          >
            <option value="">
              Select Branch
            </option>

            {branches.map((branch) => (
              <option
                key={branch.id}
                value={branch.id}
              >
                {branch.name}
              </option>
            ))}
          </select>
        </div>

        {/* USER ROLES */}
        <div>

          <div className="flex items-center justify-between mb-2">

            <label>
              User Roles
              <span className="text-red-500">*</span>
            </label>

            <button
              type="button"
              onClick={handleSelectAllRoles}
              className="
        px-3
        py-1
        text-xs
        bg-gray-200
        rounded
      "
            >
              {
                selectedRoles.length === roleOptions.length
                  ? "Unselect All"
                  : "Select All"
              }
            </button>

          </div>

          <div className="grid grid-cols-2 gap-2">

            {roleOptions.map((role) => (

              <label
                key={role}
                className="
          flex
          items-center
          gap-2
        "
              >

                <input
                  type="checkbox"
                  checked={
                    selectedRoles.includes(role)
                  }
                  onChange={() =>
                    handleRoleToggle(role)
                  }
                />

                {role}

              </label>

            ))}

          </div>

        </div>
        {
          mode === "edit" && (

            <div className="border-t pt-4">

              {
                initialData?.status === "Active" ? (

                  <button
                    type="button"
                    className="
              w-full
              rounded-lg
              bg-red-600
              py-2
              text-white
            "
                    onClick={() =>
                      onStatusChange?.(
                        "Suspended"
                      )
                    }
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
                    onClick={() =>
                      onStatusChange?.(
                        "Active"
                      )
                    }
                  >
                    Activate User
                  </button>

                )
              }

            </div>

          )
        }
      </div>

    </div >
  );
}