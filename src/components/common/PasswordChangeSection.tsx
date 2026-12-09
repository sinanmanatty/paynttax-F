import { useEffect, useId, useState } from "react";
import {
  passwordPolicyError,
  platformPasswordError,
  platformPasswordRequirements,
} from "../../utils/passwordPolicy";

type Props = {
  form: any;

  setForm: any;

  errors?: any;

  showCurrentPassword?: boolean;

  mode?: "create" | "edit";

  // Minimum length the backend enforces for this account (utils/passwordPolicy.ts).
  minLength?: number;

  // Administrator and Super Admin passwords (SA-08): the platform rule, with
  // its requirements listed under the field. minLength is then not used.
  platformRule?: boolean;
};

export default function PasswordChangeSection({
  form,

  setForm,

  errors = {},

  showCurrentPassword = false,

  mode = "edit",

  minLength,

  platformRule = false,
}: Props) {
  // P9-F04: each label names its input for screen readers.
  const fieldId = useId();
  // Shown once something is typed, so an untouched edit form stays quiet.
  const policyError = !form.password
    ? null
    : platformRule
      ? platformPasswordError(form.password)
      : minLength
        ? passwordPolicyError(form.password, minLength)
        : null;

  // Platform rule: a message a save brought back for the new password stands
  // for the password it refused. Once that password is edited, those errors
  // are set aside until the next save, and the live check above takes over,
  // so an old message never sits under a new password.
  const [editedSince, setEditedSince] = useState<object | null>(null);
  const savedPasswordMessage = !platformRule || editedSince !== errors ? errors.password : undefined;
  const passwordMessage = platformRule
    ? policyError || savedPasswordMessage
    : errors.password || policyError;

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
    if (e.target.name === "password") setEditedSince(errors);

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
              <label htmlFor={`${fieldId}-currentPassword`}>Current Password</label>

              <input
                type="password"
                id={`${fieldId}-currentPassword`}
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
            <label htmlFor={`${fieldId}-password`}>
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
              id={`${fieldId}-password`}
              name="password"
              value={form.password || ""}
              placeholder={mode === "create" ? "Password" : "New Password"}
              className={`
                            input
                            ${
                              (platformRule ? passwordMessage : policyError || errors.password) ||
                              (mode === "create" &&
                                form.confirmPassword &&
                                form.password !== form.confirmPassword)
                                ? "border-red-500"
                                : ""
                            }
                `}
              autoComplete="new-password"
              aria-invalid={platformRule && passwordMessage ? true : undefined}
              aria-describedby={
                platformRule
                  ? `${passwordMessage ? "platform-password-error " : ""}platform-password-requirements`
                  : undefined
              }
              onChange={handleChange}
            />

            {platformRule ? (
              <>
                {passwordMessage && (
                  <p id="platform-password-error" className="text-red-500 text-xs mt-1">
                    {passwordMessage}
                  </p>
                )}
                <ul
                  id="platform-password-requirements"
                  aria-label="Password requirements"
                  className="text-xs mt-1 space-y-0.5"
                >
                  {platformPasswordRequirements(form.password).map((requirement) => (
                    <li
                      key={requirement.id}
                      className={requirement.met ? "text-green-700" : "text-gray-500"}
                    >
                      <span aria-hidden="true">{requirement.met ? "✓ " : "• "}</span>
                      {requirement.label}
                      <span className="sr-only">{requirement.met ? " (done)" : " (not yet)"}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                {minLength && !errors.password && (
                  <p className={`text-xs mt-1 ${policyError ? "text-red-500" : "text-gray-500"}`}>
                    {policyError || `At least ${minLength} characters.`}
                  </p>
                )}

                {errors.password && (
                  <p className="text-red-500 text-xs mt-1">{errors.password}</p>
                )}
              </>
            )}
          </div>

          {/* CONFIRM PASSWORD */}
          <div className="space-y-1">
            <label htmlFor={`${fieldId}-confirmPassword`}>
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
              id={`${fieldId}-confirmPassword`}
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
