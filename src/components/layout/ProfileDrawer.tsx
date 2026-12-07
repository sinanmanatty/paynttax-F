import {
  X,
  Pencil,
  Building2,
  LogOut,
  User2,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Toast from "../common/Toast";
import RightDrawer from "../common/RightDrawer";
import DeleteConfirmPopup from "../common/DeleteConfirmPopup";
import LoadErrorNotice from "../common/LoadErrorNotice";
import AdministratorProfileForm from "../administrator/AdministratorProfileForm";
import SuperAdminForm from "../administrator/SuperAdminForm";
import AdminProfileForm from "../superAdmin/AdminProfileForm";

import {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
} from "../../services/profileService";
import { signOutEverywhere } from "../../services/authService";
import { leaveForPlatformLogin } from "../../utils/platformSignOut";
import {
  TENANT_MIN_PASSWORD_LENGTH,
  passwordPolicyError,
  platformPasswordError,
} from "../../utils/passwordPolicy";
import { apiErrorMessage, apiFieldErrors } from "../../utils/apiError";
import { profileErrorField, type ProfileField, type ProfileStep } from "../../utils/profileErrors";

type FieldErrors = Partial<Record<ProfileField, string>>;

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function ProfileDrawer({ open, onClose }: Props) {
  const [profile, setProfile] = useState<any>(null);
  // Profile load: "error" shows the message with Retry; Edit Profile waits for
  // "ready" so a form is never filled from a profile that did not load.
  const [profileStatus, setProfileStatus] = useState<"loading" | "ready" | "error">("loading");
  const [profileError, setProfileError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [openEditDrawer, setOpenEditDrawer] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [openLogoutPopup, setOpenLogoutPopup] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  // Edit Profile errors: a summary at the top of the form, plus the field it
  // belongs to (shown next to that field where the form supports it).
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();
  const { role, logout } = useAuthStore();
  const isPlatform = role === "administrator" || role === "superAdmin";

  // Latest values of the open Edit Profile form, reported by the form itself
  // through its onChange/onSubmit prop (was a window.* global per form).
  const editFormData = useRef<any>(null);
  const reportFormData = useCallback((data: any) => {
    editFormData.current = data;
  }, []);

  // The forms reload their fields whenever initialData changes, so it must stay
  // the same object while the profile is unchanged: otherwise showing an error
  // (a re-render) would wipe what the user typed.
  const initialData = useMemo(
    () => ({
      superAdmin: {
        fullName: profile?.full_name || "",
        username: profile?.username || "",
        email: profile?.email || "",
        phone: profile?.phone || "",
        country: profile?.country || "",
        password: "",
        confirmPassword: "",
      },
      administrator: {
        fullName: profile?.full_name || "",
        username: profile?.username || "",
        email: profile?.email || "",
        phone: profile?.phone || "",
        companyAddress: profile?.company_address || "",
        password: "",
        confirmPassword: "",
      },
      admin: {
        adminName: profile?.admin_name || "",
        companyName: profile?.company_name || "",
        companyLocalName: profile?.company_local_name || "",
        currencySymbol: profile?.currency_symbol || "",
        username: profile?.username || "",
        email: profile?.email || "",
        phone: profile?.phone || "",
        city: profile?.city || "",
        address: profile?.address || "",
        taxNumber: profile?.tax_number || "",
        password: "",
        confirmPassword: "",
      },
    }),
    [profile],
  );

  // ─────────────────────────────────────
  // LOAD PROFILE
  // ─────────────────────────────────────
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    let active = true;
    if (open) {
      setProfileStatus("loading");
      setProfileError("");
      getMyProfile()
        .then((res) => {
          if (!active) return;
          setProfile(res.data);
          setProfileStatus("ready");
        })
        .catch((err) => {
          if (!active) return;
          setProfileError(apiErrorMessage(err, "Could not load your profile."));
          setProfileStatus("error");
        });
    }
    return () => {
      active = false;
      document.body.style.overflow = "";
    };
  }, [open, loadAttempt]);

  if (!open) return null;

  // ─────────────────────────────────────
  // LOGOUT
  // ─────────────────────────────────────
  // A platform account (Administrator, Super Admin) is also signed out on the
  // server, which ends its sessions on every device (AUTH-09). The local
  // sign-in is cleared whatever the answer: a token that is already invalid,
  // or no network, must not keep anyone signed in here.
  const handleConfirmLogout = async () => {
    if (signingOut) return;
    if (!isPlatform) {
      logout();
      setProfile(null);
      onClose();
      navigate("/");
      return;
    }
    setSigningOut(true);
    let everywhere = false;
    try {
      everywhere = Boolean((await signOutEverywhere()).sessions_ended);
    } catch {
      // Already invalid, refused or offline: sign out here anyway.
    }
    logout();
    setProfile(null);
    onClose();
    leaveForPlatformLogin(everywhere ? "Signed out on every device." : "Signed out on this device.");
    setSigningOut(false);
  };

  // ─────────────────────────────────────
  // GET FORM DATA BY ROLE
  // ─────────────────────────────────────
  const getFormData = () => editFormData.current;

  // ─────────────────────────────────────
  // BUILD PAYLOAD BY ROLE
  // ─────────────────────────────────────
  const buildPayload = (role: string, formData: any) => {
    // administrator: full_name, username, email, phone, company_address
    if (role === "administrator") {
      return {
        full_name: formData.fullName,
        username: formData.username,
        email: formData.email,
        phone: formData.phone,
        ...(formData.companyAddress && {
          company_address: formData.companyAddress,
        }),
      };
    }

    // superAdmin: full_name, phone, username, email
    if (role === "superAdmin") {
      return {
        full_name: formData.fullName,
        username: formData.username,
        email: formData.email,
        phone: formData.phone,
      };
    }

    // admin: full_name, username, email, phone, tax_number, company_name, city, address, admin_name
    if (role === "admin") {
      return {
        full_name: formData.fullName,
        username: formData.username,
        email: formData.email,
        phone: formData.phone,
        tax_number: formData.taxNumber,
        company_name: formData.companyName,
        company_local_name: formData.companyLocalName,
        currency_symbol: formData.currencySymbol,
        city: formData.city,
        address: formData.address,
        admin_name: formData.adminName,
      };
    }

    return {};
  };

  // ─────────────────────────────────────
  // SUBMIT EDIT PROFILE
  // ─────────────────────────────────────
  const showError = (summary: string, message: string, step: ProfileStep) => {
    const field = profileErrorField(message, step);
    setFormError(summary ? `${summary} ${message}` : message);
    setFieldErrors(field ? { [field]: message } : {});
  };

  // Order matters: a password change signs every session out (the backend
  // revokes the token), so the profile is saved first and the password last.
  const handleSubmitProfile = async () => {
    if (!role || saving) return;
    const formData = await getFormData();
    if (!formData) return;
    setFormError("");
    setFieldErrors({});

    const changingPassword = Boolean(formData.password || formData.confirmPassword);

    // 1. Check the password here, so nothing is saved when it would be refused.
    if (changingPassword) {
      const errors: FieldErrors = {};
      if (!formData.currentPassword) errors.currentPassword = "Enter your current password";
      // Administrator and Super Admin: the platform rule (SA-08). Company admin: the signup rule.
      const policyError = isPlatform
        ? platformPasswordError(formData.password)
        : passwordPolicyError(formData.password, TENANT_MIN_PASSWORD_LENGTH);
      if (policyError) errors.password = policyError;
      else if (formData.password !== formData.confirmPassword) {
        errors.confirmPassword = "Passwords do not match";
      }
      if (Object.keys(errors).length) {
        setFieldErrors(errors);
        setFormError(Object.values(errors).join(". "));
        return;
      }
    }

    // A new email signs a platform account out everywhere (SA-12 / PRF-08), so
    // the password could not be changed after it in the same save. Refuse the
    // pair before anything is sent; a change of letter case is not a new email.
    const emailChanging =
      isPlatform &&
      String(formData.email ?? "").trim().toLowerCase() !==
        String(profile?.email ?? "").trim().toLowerCase();
    if (emailChanging && changingPassword) {
      const message = "Save the new email first, then change your password: a new email signs you out.";
      setFieldErrors({ email: message });
      setFormError(message);
      return;
    }

    setSaving(true);
    try {
      // 2. Profile details — only the fields allowed for this role.
      let signedOut = false;
      try {
        const response = await updateMyProfile(buildPayload(role, formData));
        signedOut = response?.data?.signed_out === true;
      } catch (error) {
        showError("Nothing was saved.", apiErrorMessage(error, "The profile could not be saved."), "profile");
        return;
      }

      // A new email ended every session of this account, this one included:
      // sign out here and say why on the sign-in page.
      if (signedOut) {
        setOpenEditDrawer(false);
        onClose();
        logout();
        leaveForPlatformLogin("Email updated. Sign in again with your new email.");
        return;
      }

      // 3. Password last.
      if (changingPassword) {
        try {
          await changeMyPassword({
            current_password: formData.currentPassword,
            new_password: formData.password,
            confirm_password: formData.confirmPassword,
          });
        } catch (error) {
          // The details are saved and this session is still valid: show them.
          getMyProfile().then((res) => setProfile(res.data)).catch(() => {});
          showError(
            "Profile saved, but the password was not changed:",
            // A refused new password comes back as a field error on new_password.
            apiFieldErrors(error).new_password || apiErrorMessage(error, "The password could not be changed."),
            "password",
          );
          return;
        }

        // Every session of this account is now signed out, this one included:
        // sign out here on purpose and say why on the sign-in page.
        const loginPath = role === "administrator" || role === "superAdmin" ? "/platform/login" : "/login";
        setOpenEditDrawer(false);
        onClose();
        logout();
        navigate(loginPath, {
          replace: true,
          state: { notice: "Password changed. Sign in with your new password." },
        });
        return;
      }

      // 4. Details only: refresh the drawer and confirm.
      try {
        const response = await getMyProfile();
        setProfile(response.data);
      } catch {
        // Saved already; the drawer shows the old values until it is reopened.
      }
      setSuccessMessage("Profile Updated Successfully");
      setTimeout(() => setSuccessMessage(""), 3000);
      setOpenEditDrawer(false);
    } finally {
      setSaving(false);
    }
  };

  const closeEditDrawer = () => {
    setOpenEditDrawer(false);
    setFormError("");
    setFieldErrors({});
  };

  // ─────────────────────────────────────
  // RENDER FORM BY ROLE
  // ─────────────────────────────────────
  const renderEditForm = () => {
    const commonKey = `${role}-${profile?.id}-${openEditDrawer}`;

    if (role === "superAdmin") {
      return (
        <SuperAdminForm
          key={commonKey}
          mode="edit"
          isSelfProfile={true}
          initialData={initialData.superAdmin}
          fieldErrors={fieldErrors}
          onSubmit={reportFormData}
        />
      );
    }

    if (role === "administrator") {
      return (
        <AdministratorProfileForm
          key={commonKey}
          initialData={initialData.administrator}
          fieldErrors={fieldErrors}
          onChange={reportFormData}
        />
      );
    }

    if (role === "admin") {
      return (
        <AdminProfileForm
          key={commonKey}
          initialData={initialData.admin}
          onChange={reportFormData}
        />
      );
    }
  };

  return (
    <>
      {successMessage && <Toast message={successMessage} type="success" />}

      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/20 backdrop-blur-[1px] z-40"
      />

      <div className="fixed top-0 right-0 z-50 h-[100dvh] w-full max-w-[350px] overflow-y-auto bg-white text-[13px] shadow-2xl">
        {/* HEADER */}
        <div className="p-5 border-b border-gray-200">
          <div className="flex items-start justify-between">
            <div className="flex gap-3">
              <div className="w-14 h-14 rounded-xl bg-linear-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xl font-bold">
                {profile?.full_name?.charAt(0)?.toUpperCase() || "A"}
              </div>
              <div>
                <h2 className="text-[15px] font-semibold text-slate-800">
                  {profile?.full_name ||
                    (profileStatus === "error" ? "Profile unavailable" : "Loading...")}
                </h2>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {profile?.username || (profileStatus === "error" ? "" : "Loading...")}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="text-red-500">
              <X size={20} />
            </button>
          </div>
        </div>

        {profileStatus === "loading" && !profile && (
          <p role="status" className="px-5 pt-3 text-[12px] text-slate-500">
            Loading profile...
          </p>
        )}
        {profileStatus === "error" && (
          <div className="px-5 pt-3">
            <LoadErrorNotice
              message={profileError}
              onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
            />
          </div>
        )}

        {/* ACCOUNT */}
        <div className="border-b border-gray-200 px-5 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User2 size={14} className="text-slate-700" />
              <span className="text-[13px] font-medium">Account</span>
            </div>
            <button
              onClick={() => setOpenLogoutPopup(true)}
              className="flex items-center gap-1.5 text-red-500 text-[12px] font-medium hover:text-red-600"
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>

        {/* COMPANY */}
        <div className="border-b border-gray-200 px-5 py-3">
          <div className="flex items-center gap-2">
            <Building2 size={15} className="text-blue-600" />
            <div>
              <p className="text-[11px] text-gray-500">
                {role === "admin" || role === "user"
                  ? profile?.company_name || "No Company"
                  : "PAYNTTAX ERP"}
              </p>
            </div>
          </div>
        </div>

        {/* ROLE DETAILS */}
        <div className="border-b border-gray-200 px-5 py-3 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-green-600" />
            <div>
              <p className="font-medium text-slate-800 text-[12px]">Role</p>
              <p className="capitalize text-gray-500 text-[11px]">
                {profile?.role || role}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Mail size={15} className="text-orange-500" />
            <div>
              <p className="font-medium text-slate-800 text-[12px]">Email</p>
              <p className="text-gray-500 text-[11px]">
                {profile?.email || "—"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Phone size={15} className="text-purple-500" />
            <div>
              <p className="font-medium text-slate-800 text-[12px]">Phone</p>
              <p className="text-gray-500 text-[11px]">
                {profile?.phone || "No Phone"}
              </p>
            </div>
          </div>
        </div>

        {/* EDIT BUTTON */}
        {role !== "user" && (
          <div className="px-5 py-3">
            <button
              onClick={() => setOpenEditDrawer(true)}
              disabled={profileStatus !== "ready"}
              className="w-full flex items-center justify-between p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex items-center gap-2">
                <Pencil size={14} className="text-blue-600" />
                <span className="text-[12px] font-medium">Edit Profile</span>
              </div>
              <Pencil size={12} />
            </button>
          </div>
        )}
      </div>

      {/* EDIT DRAWER */}
      {role !== "user" && (
        <RightDrawer
          open={openEditDrawer}
          onClose={closeEditDrawer}
          title="Edit Profile"
          submitLabel={saving ? "Saving..." : "Update Profile"}
          onSubmit={handleSubmitProfile}
          submitDisabled={saving}
        >
          {formError && (
            <p
              role="alert"
              className="mx-4 mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {formError}
            </p>
          )}
          {renderEditForm()}
        </RightDrawer>
      )}

      {/* LOGOUT POPUP */}
      <DeleteConfirmPopup
        open={openLogoutPopup}
        title="Sign Out"
        message={
          isPlatform
            ? "Are you sure you want to sign out? This signs you out on every device."
            : "Are you sure you want to sign out?"
        }
        onClose={() => setOpenLogoutPopup(false)}
        onConfirm={handleConfirmLogout}
        confirmLoading={signingOut}
      />
    </>
  );
}
