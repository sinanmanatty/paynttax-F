import { useEffect, useState } from "react";
import PasswordChangeSection from "../common/PasswordChangeSection";

type Props = {
  initialData?: any;
  onSubmit?: (data: any) => void;
};

export default function AdministratorProfileForm({
  initialData,
  onSubmit,
}: Props) {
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

  // INPUT ERRORS
  const [errors, setErrors] = useState({
    currentPassword: "",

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

  // SUBMIT DATA
  useEffect(() => {
    (window as any).administratorProfileSubmit = () => {
      return form;
    };

    return () => {
      delete (window as any).administratorProfileSubmit;
    };
  }, [form, onSubmit]);

  // INPUT ERROR HANDLER
  useEffect(() => {
    (window as any).setAdministratorErrors = (newErrors: any) => {
      setErrors({
        currentPassword: newErrors.currentPassword || "",

        confirmPassword: newErrors.confirmPassword || "",
      });
    };

    return () => {
      delete (window as any).setAdministratorErrors;
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-white">
      <div
        className="flex-1 p-4 overflow-y-auto space-y-4 text-sm"
      >
        {/* FULL NAME */}
        <div>
          <label className="label">Full Name</label>

          <input
            type="text"
            name="fullName"
            value={form.fullName}
            placeholder="Full Name"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* USERNAME */}
        <div>
          <label className="label">Username</label>

          <input
            type="text"
            name="username"
            value={form.username}
            placeholder="Username"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* EMAIL */}
        <div>
          <label className="label">Email Address</label>

          <input
            type="email"
            name="email"
            value={form.email}
            placeholder="Email Address"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* PHONE */}
        <div>
          <label className="label">Phone Number</label>

          <input
            type="text"
            name="phone"
            value={form.phone}
            placeholder="Phone Number"
            className="input"
            onChange={handleChange}
          />
        </div>

        {/* COMPANY ADDRESS */}
        <div>
          <label className="label">Company Address</label>

          <textarea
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
        </div>

        <PasswordChangeSection
          form={form}

          setForm={setForm}

          errors={errors}

          showCurrentPassword={true}
        />
      </div>
    </div>
  );
}
