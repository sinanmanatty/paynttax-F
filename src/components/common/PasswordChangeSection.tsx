import { useEffect, useState } from "react";
import { passwordPolicyError } from "../../utils/passwordPolicy";

type Props = {
  form: any;

  setForm: any;

  errors?: any;

  showCurrentPassword?: boolean;

  mode?: "create" | "edit";

  // Minimum length the backend enforces for this account (utils/passwordPolicy.ts).
  minLength?: number;
};

export default function PasswordChangeSection({
  form,

  setForm,

  errors = {},

  showCurrentPassword = false,

  mode = "edit",

  minLength,
}: Props) {
  // Shown once something is typed, so an untouched edit form stays quiet.
  const policyError =
    minLength && form.password ? passwordPolicyError(form.password, minLength) : null;

  // CREATE = OPEN
  // EDIT = CLOSED
  const [showSection, setShowSection] = useState(false);

  useEffect(() => {
    // CREATE = OPEN
    if (mode === "create") {
      setShowSection(true);
    }

    // EDIT = CLOSED
    else {
      setShowSection(false);
    }
  }, [mode]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,

      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="pt-">
      {/* EDIT MODE BUTTON */}
      {mode === "edit" && (
        <button
          type="button"

          onClick={() => setShowSection(!showSection)}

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
      )}

      {/* PASSWORD SECTION */}
      {showSection && (
        <div
          className="
                    space-y-2
                    pt-2
                "
        >
          {/* CURRENT PASSWORD */}
          {showCurrentPassword && (
            <div className="space-y-1">
              <label>Current Password</label>

              <input
                type="password"
                name="currentPassword"
                value={form.currentPassword || ""}
                placeholder="Current Password"
                className={`
                        input
                        ${errors.currentPassword ? "border-red-500" : ""}
                    `}
                autoComplete="off"
                onChange={handleChange}
              />

              {errors.currentPassword && (
                <p className="text-red-500 text-xs mt-1">{errors.currentPassword}</p>
              )}
            </div>
          )}

          {/* PASSWORD */}
          <div className="space-y-1">
            <label>
              {mode === "create" ? "Password" : "New Password"}

              {mode === "create" && (
                <span
                  className="
                            text-red-500
                            ml-1
                                "
                >
                  *
                </span>
              )}
            </label>

            <input
              type="password"
              name="password"
              value={form.password || ""}
              placeholder={mode === "create" ? "Password" : "New Password"}
              className={`
                            input
                            ${
                              policyError ||
                              errors.password ||
                              (mode === "create" &&
                                form.confirmPassword &&
                                form.password !== form.confirmPassword)
                                ? "border-red-500"
                                : ""
                            }
                `}
              autoComplete="new-password"
              onChange={handleChange}
            />

            {minLength && !errors.password && (
              <p className={`text-xs mt-1 ${policyError ? "text-red-500" : "text-gray-500"}`}>
                {policyError || `At least ${minLength} characters.`}
              </p>
            )}

            {errors.password && (
              <p className="text-red-500 text-xs mt-1">{errors.password}</p>
            )}
          </div>

          {/* CONFIRM PASSWORD */}
          <div className="space-y-1">
            <label>
              Confirm Password
              {mode === "create" && (
                <span
                  className="
                            text-red-500
                            ml-1
                        "
                >
                  *
                </span>
              )}
            </label>

            <input
              type="password"
              name="confirmPassword"
              value={form.confirmPassword || ""}
              placeholder="Confirm Password"
              className={`
                    input
                    ${
                      errors.confirmPassword ||
                      (mode === "create" &&
                        form.confirmPassword &&
                        form.password !== form.confirmPassword)
                        ? "border-red-500"
                        : ""
                    }
                `}
              autoComplete="new-password"
              onChange={handleChange}
            />

            {mode === "create" &&
              form.confirmPassword &&
              form.password !== form.confirmPassword && (
                <p
                  className="
                        text-red-500
                        text-xs
                        mt-1
                    "
                >
                  Passwords do not match
                </p>
              )}

            {mode !== "create" && errors.confirmPassword && (
              <p className="text-red-500 text-xs mt-1">{errors.confirmPassword}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
