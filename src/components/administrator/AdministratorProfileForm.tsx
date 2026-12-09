import { useEffect, useId, useState } from "react";
import PasswordChangeSection from "../common/PasswordChangeSection";
import type { ProfileField } from "../../utils/profileErrors";

type Props = {
  initialData?: any;
  // Called with the whole form on every change; ProfileDrawer reads it on save.
  onChange?: (data: any) => void;
  // Set by ProfileDrawer after a failed save: message per field.
  fieldErrors?: Partial<Record<ProfileField, string>>;
};

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-xs text-red-500">{message}</p> : null;
}

export default function AdministratorProfileForm({
  initialData,
  onChange,
  fieldErrors = {},
}: Props) {
  // P9-F04: each label names its input for screen readers.
  const fieldId = useId();
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
    companyAddress: "",

    currentPassword: "",
    password: "",
    confirmPassword: "",
  });

  // LOAD INITIAL DATA
  useEffect(() => {
    if (initialData) {
      setForm({
        fullName: initialData.fullName || "",

        username: initialData.username || "",

        email: initialData.email || "",

        phone: initialData.phone || "",

        companyAddress: initialData.companyAddress || "",

        currentPassword: "",
        password: "",
        confirmPassword: "",
      });
    }
  }, [initialData]);

  // HANDLE INPUT CHANGE
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setForm({
      ...form,

      [e.target.name]: e.target.value,
    });
  };

  // SEND DATA TO PARENT
  useEffect(() => {
    onChange?.(form);
  }, [form, onChange]);

  return (
    <div className="flex flex-col h-full bg-white">
      <div
        className="flex-1 p-4 overflow-y-auto space-y-4 text-sm"
      >
        {/* FULL NAME */}
        <div>
          <label htmlFor={`${fieldId}-fullName`} className="label">Full Name</label>

          <input
            type="text"
            id={`${fieldId}-fullName`}
              name="fullName"
            value={form.fullName}
            placeholder="Full Name"
            className={`input ${fieldErrors.fullName ? "border-red-500" : ""}`}
            onChange={handleChange}
          />

          <FieldError message={fieldErrors.fullName} />
        </div>

        {/* USERNAME */}
        <div>
          <label htmlFor={`${fieldId}-username`} className="label">Username</label>

          <input
            type="text"
            id={`${fieldId}-username`}
              name="username"
            value={form.username}
            placeholder="Username"
            className={`input ${fieldErrors.username ? "border-red-500" : ""}`}
            onChange={handleChange}
          />

          <FieldError message={fieldErrors.username} />
        </div>

        {/* EMAIL */}
        <div>
          <label htmlFor={`${fieldId}-email`} className="label">Email Address</label>

          <input
            type="email"
            id={`${fieldId}-email`}
              name="email"
            value={form.email}
            placeholder="Email Address"
            className={`input ${fieldErrors.email ? "border-red-500" : ""}`}
            onChange={handleChange}
          />

          <FieldError message={fieldErrors.email} />
        </div>

        {/* PHONE */}
        <div>
          <label htmlFor={`${fieldId}-phone`} className="label">Phone Number</label>

          <input
            type="text"
            id={`${fieldId}-phone`}
              name="phone"
            value={form.phone}
            placeholder="Phone Number"
            className={`input ${fieldErrors.phone ? "border-red-500" : ""}`}
            onChange={handleChange}
          />

          <FieldError message={fieldErrors.phone} />
        </div>

        {/* COMPANY ADDRESS */}
        <div>
          <label htmlFor={`${fieldId}-companyAddress`} className="label">Company Address</label>

          <textarea
            id={`${fieldId}-companyAddress`}
              name="companyAddress"
            value={form.companyAddress}
            placeholder="Company Address"
            rows={4}
            className="
              input
              resize-none
              py-3
            "
            onChange={handleChange}
          />

          <FieldError message={fieldErrors.companyAddress} />
        </div>

        <PasswordChangeSection
          form={form}

          setForm={setForm}

          errors={fieldErrors}

          showCurrentPassword={true}

          platformRule
        />
      </div>
    </div>
  );
}
