import { useEffect, useState } from "react";

import CountrySelect from "../common/CountrySelect";
import StateField from "../common/StateField";
import { isStateValidForCountry } from "../../utils/countryStates";
import PasswordChangeSection from "../common/PasswordChangeSection";
import { superAdminContactErrors } from "../../utils/contactValidation";

// 1. ADD prop
type Props = {
  mode?: "create" | "edit";
  initialData?: any;
  onSubmit?: (data: any) => void;
  onStatusChange?: (status: string) => void;
  isSelfProfile?: boolean; // ← ADD THIS
  // Field messages from the server (422 format / 409 duplicate), by field name.
  fieldErrors?: Record<string, string>;
  // Called when the user edits a field, so the parent can drop its server message.
  onFieldChange?: (field: string) => void;
  // Show every client-side message now (e.g. after a submit attempt).
  showAllErrors?: boolean;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-red-600">
      {message}
    </p>
  );
}

export default function SuperAdminForm({
  mode = "create",
  initialData,
  onSubmit,
  onStatusChange,
  isSelfProfile = false, // ← ADD THIS
  fieldErrors = {},
  onFieldChange,
  showAllErrors = false,
}: Props) {
  const [, setPasswordError] = useState("");
  // Fields the user has left at least once: their client-side message shows from then on.
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const [form, setForm] = useState({
    fullName: "",

    username: "",

    email: "",

    country: "",

    state: "",

    district: "",

    phone: "",

    password: "",

    confirmPassword: "",

    status: "Active",
  });

  // LOAD EDIT DATA
  useEffect(() => {
    // EDIT
    if (mode === "edit" && initialData) {
      setForm({
        fullName: initialData.fullName || "",

        username: initialData.username || "",

        email: initialData.email || "",

        country: initialData.country || "",

        state: initialData.state || "",

        district: initialData.district || "",

        phone: initialData.phone || "",

        password: "",

        confirmPassword: "",

        status: initialData.status || "Active",
      });
    }

    // CREATE RESET
    if (mode === "create") {
      setForm({
        fullName: "",

        username: "",

        email: "",

        country: "",

        state: "",

        district: "",

        phone: "",

        password: "",

        confirmPassword: "",

        status: "Active",
      });
    }
  }, [initialData, mode]);

  // SEND DATA TO PARENT
  useEffect(() => {
    onSubmit?.(form);
  }, [form]);


  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,

      [e.target.name]: e.target.value,
    });
    onFieldChange?.(e.target.name);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const name = e.target.name;
    setTouched((current) => (current[name] ? current : { ...current, [name]: true }));
  };

  const clientErrors = superAdminContactErrors(form, mode === "edit" ? initialData : null);
  // A server message wins; a client message shows once the field was left or a submit was tried.
  const errorFor = (field: string) =>
    fieldErrors[field] || ((touched[field] || showAllErrors) ? clientErrors[field] : "") || "";
  // SA-03: the full name is required (lists, audit and conflict messages show it).
  const fullNameError =
    fieldErrors.full_name ||
    ((touched.fullName || showAllErrors) && !form.fullName?.trim() ? "Full name is required" : "");
  const usernameError = errorFor("username");
  const emailMessage = errorFor("email");
  const phoneMessage = errorFor("phone");


  useEffect(() => {
    if (mode === "create" && form.confirmPassword) {
      if (form.password !== form.confirmPassword) {
        setPasswordError("Passwords do not match");
      } else {
        setPasswordError("");
      }
    }
  }, [form.password, form.confirmPassword, mode]);

  return (
    <div className="flex flex-col h-full">
      <div
        className="flex-1 p-4 overflow-y-auto space-y-4 text-sm"
      >
        {/* FULL NAME */}
        <div>
          <label className="label" htmlFor="super-admin-full-name">
            Full Name
            <span className="text-red-500 ml-1">*</span>
          </label>
          <input
            id="super-admin-full-name"
            type="text"
            name="fullName"
            value={form.fullName}
            placeholder="Full Name"
            className="input"
            autoComplete="off"
            aria-invalid={fullNameError ? true : undefined}
            aria-describedby={fullNameError ? "super-admin-full-name-error" : undefined}
            onChange={handleChange}
            onBlur={handleBlur}
          />
          <FieldError id="super-admin-full-name-error" message={fullNameError} />
        </div>
        {/* USERNAME */}
        <div>
          <label className="label">
            Username
            <span className="text-red-500 ml-1">*</span>
          </label>

          <input
            type="text"
            name="username"
            value={form.username}
            placeholder="Username"
            className="input"
            autoComplete="off"
            aria-invalid={usernameError ? true : undefined}
            aria-describedby={usernameError ? "super-admin-username-error" : undefined}
            onChange={handleChange}
            onBlur={handleBlur}
          />
          <FieldError id="super-admin-username-error" message={usernameError} />
        </div>

        {/* EMAIL */}
        <div>
          <label className="label">
            Email
            <span className="text-red-500 ml-1">*</span>
          </label>

          <input
            type="email"
            name="email"
            value={form.email}
            placeholder="Email"
            className="input"
            autoComplete="off"
            aria-invalid={emailMessage ? true : undefined}
            aria-describedby={emailMessage ? "super-admin-email-error" : undefined}
            onChange={handleChange}
            onBlur={handleBlur}
          />
          <FieldError id="super-admin-email-error" message={emailMessage} />
        </div>

        {/* PHONE */}
        <div>
          <label className="label">Phone</label>

          <input
            type="tel"
            name="phone"
            value={form.phone}
            placeholder="Phone"
            className="input"
            autoComplete="off"
            aria-invalid={phoneMessage ? true : undefined}
            aria-describedby={phoneMessage ? "super-admin-phone-error" : undefined}
            onChange={handleChange}
            onBlur={handleBlur}
          />
          <FieldError id="super-admin-phone-error" message={phoneMessage} />
        </div>

        {/* COUNTRY */}
        <div>
          <label className="mb-1 block">
            Country
            <span className="text-red-500 ml-1">*</span>
          </label>

          <CountrySelect
            placeholder="Search Country..."
            // Only lock country in self profile
            isDisabled={isSelfProfile}
            value={form.country}
            onChange={(label) => {
              setForm({
                ...form,
                country: label,
                state: isStateValidForCountry(label, form.state) ? form.state : "",
              });
            }}
          />
        </div>

        {/* STATE */}
        <div>
          <label className="label">State</label>
          <StateField
            country={form.country}
            value={form.state}
            disabled={isSelfProfile}
            onChange={(state) => setForm({ ...form, state })}
          />
        </div>

        {/* DISTRICT */}
        <div>
          <label className="label">District</label>
          <input
            type="text"
            name="district"
            value={form.district}
            placeholder="District"
            className="input"
            autoComplete="off"
            disabled={isSelfProfile}
            onChange={handleChange}
          />
        </div>

        {/* PASSWORD */}
        <PasswordChangeSection
          form={form}

          setForm={setForm}

          errors={fieldErrors}

          showCurrentPassword={mode !== "create" && isSelfProfile}

          mode={mode}

          platformRule
        />

        {/* STATUS BUTTON */}
        {mode === "edit" &&
          !isSelfProfile && ( // ← ADD !isSelfProfile
            <div>
              <label className="block mb-2">Status</label>
              <button
                type="button"
                onClick={() =>
                  onStatusChange?.(
                    form.status === "Active" ? "Suspended" : "Active",
                  )
                }
                className={
                  form.status === "Active"
                    ? "w-full py-2 rounded-lg bg-red-600 text-white"
                    : "w-full py-2 rounded-lg bg-green-600 text-white"
                }
              >
                {form.status === "Active" ? "Suspend" : "Unsuspend"}
              </button>
            </div>
          )}
      </div>
    </div>
  );
}
