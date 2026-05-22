import { useEffect, useState } from "react";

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

  // SHOW PASSWORD SECTION
  const [showPasswordSection, setShowPasswordSection] =
    useState(false);

  // LOAD INITIAL DATA
  useEffect(() => {

    if (initialData) {

      setForm({

        fullName:
          initialData.fullName || "",

        username:
          initialData.username || "",

        email:
          initialData.email || "",

        phone:
          initialData.phone || "",

        companyAddress:
          initialData.companyAddress || "",

        currentPassword: "",
        password: "",
        confirmPassword: "",
      });
    }

  }, [initialData]);

  // HANDLE INPUT CHANGE
  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement |
      HTMLTextAreaElement
    >
  ) => {

    setForm({

      ...form,

      [e.target.name]:
        e.target.value,
    });
  };

  // SUBMIT DATA
  useEffect(() => {

    (
      window as any
    ).administratorProfileSubmit = () => {

      return form;
    };

    return () => {

      delete (
        window as any
      ).administratorProfileSubmit;
    };

  }, [form, onSubmit]);

  // INPUT ERROR HANDLER
  useEffect(() => {

    (
      window as any
    ).setAdministratorErrors = (
      newErrors: any
    ) => {

      setErrors({

        currentPassword:
          newErrors.currentPassword || "",

        confirmPassword:
          newErrors.confirmPassword || "",
      });
    };

    return () => {

      delete (
        window as any
      ).setAdministratorErrors;
    };

  }, []);

  return (

    <div className="flex flex-col h-full bg-white">

      <div
        className="
          flex-1
          overflow-y-auto
          px-5
          space-y-4
          text-sm
        "
      >

        {/* FULL NAME */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Full Name
          </label>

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

        {/* EMAIL */}
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Email Address
          </label>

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
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Phone Number
          </label>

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
        <div className="space-y-1">

          <label className="text-slate-700 font-medium">
            Company Address
          </label>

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

        {/* CHANGE PASSWORD BUTTON */}
        <div className="pt-4">

          <button
            type="button"
            onClick={() =>
              setShowPasswordSection(
                !showPasswordSection
              )
            }
            className="
              px-4
              py-2
              bg-slate-900
              text-white
              rounded-lg
              text-sm
            "
          >
            Change Password
          </button>

        </div>

        {/* PASSWORD SECTION */}
        {showPasswordSection && (

          <div className="space-y-4 border-t pt-4">

            {/* CURRENT PASSWORD */}
            <div className="space-y-1">

              <label className="text-slate-700 font-medium">
                Current Password
              </label>

              <input
                type="password"
                name="currentPassword"
                value={form.currentPassword}
                placeholder="Current Password"
                className={`
                  input
                  ${
                    errors.currentPassword
                      ? "border-red-500"
                      : ""
                  }
                `}
                onChange={handleChange}
              />

              {
                errors.currentPassword && (

                  <p className="text-red-500 text-[11px] mt-1">

                    {errors.currentPassword}

                  </p>
                )
              }

            </div>

            {/* NEW PASSWORD */}
            <div className="space-y-1">

              <label className="text-slate-700 font-medium">
                New Password
              </label>

              <input
                type="password"
                name="password"
                value={form.password}
                placeholder="New Password"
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
                className={`
                  input
                  ${
                    errors.confirmPassword
                      ? "border-red-500"
                      : ""
                  }
                `}
                onChange={handleChange}
              />

              {
                errors.confirmPassword && (

                  <p className="text-red-500 text-[11px] mt-1">

                    {errors.confirmPassword}

                  </p>
                )
              }

            </div>

          </div>

        )}

      </div>

    </div>
  );
}