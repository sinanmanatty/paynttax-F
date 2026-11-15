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
import { useState, useEffect } from "react";
import Toast from "../common/Toast";
import RightDrawer from "../common/RightDrawer";
import DeleteConfirmPopup from "../common/DeleteConfirmPopup";
import AdministratorProfileForm from "../administrator/AdministratorProfileForm";
import SuperAdminForm from "../administrator/SuperAdminForm";
import AdminProfileForm from "../superAdmin/AdminProfileForm";

import {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
} from "../../services/profileService";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function ProfileDrawer({ open, onClose }: Props) {
  const [profile, setProfile] = useState<any>(null);
  const [openEditDrawer, setOpenEditDrawer] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [openLogoutPopup, setOpenLogoutPopup] = useState(false);

  const navigate = useNavigate();
  const { role, logout } = useAuthStore();

  // ─────────────────────────────────────
  // LOAD PROFILE
  // ─────────────────────────────────────
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) {
      getMyProfile()
        .then((res) => setProfile(res.data))
        .catch((err) => console.log(err));
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  // ─────────────────────────────────────
  // LOGOUT
  // ─────────────────────────────────────
  const handleConfirmLogout = () => {
    logout();
    setProfile(null);
    onClose();
    navigate("/");
  };

  // ─────────────────────────────────────
  // GET FORM DATA BY ROLE
  // ─────────────────────────────────────
  const getFormData = () => {
    if (role === "superAdmin")
      return (window as any).superAdminProfileSubmit?.();
    if (role === "administrator")
      return (window as any).administratorProfileSubmit?.();
    if (role === "admin") return (window as any).companyProfileSubmit?.();
  };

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
  const handleSubmitProfile = async () => {
    try {
      if (!role) return;
      const formData = await getFormData();

      // PASSWORD CHANGE
      if (formData.password || formData.confirmPassword) {
        await changeMyPassword({
          current_password: formData.currentPassword,
          new_password: formData.password,
          confirm_password: formData.confirmPassword,
        });
      }

      // UPDATE PROFILE — send only fields allowed for this role
      await updateMyProfile(buildPayload(role, formData));

      // REFRESH
      const response = await getMyProfile();
      setProfile(response.data);

      setSuccessMessage("Profile Updated Successfully");
      setTimeout(() => setSuccessMessage(""), 3000);
      setOpenEditDrawer(false);
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Update failed";
      (window as any).setAdministratorErrors?.({ currentPassword: message });
    }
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
          initialData={{
            fullName: profile?.full_name || "",
            username: profile?.username || "",
            email: profile?.email || "",
            phone: profile?.phone || "",
            country: profile?.country || "",
            password: "",
            confirmPassword: "",
          }}
        />
      );
    }

    if (role === "administrator") {
      return (
        <AdministratorProfileForm
          key={commonKey}
          initialData={{
            fullName: profile?.full_name || "",
            username: profile?.username || "",
            email: profile?.email || "",
            phone: profile?.phone || "",
            companyAddress: profile?.company_address || "",
            password: "",
            confirmPassword: "",
          }}
        />
      );
    }

    if (role === "admin") {
      return (
        <AdminProfileForm
          key={commonKey}
          initialData={{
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
          }}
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
                  {profile?.full_name || "Loading..."}
                </h2>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {profile?.username || "Loading..."}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="text-red-500">
              <X size={20} />
            </button>
          </div>
        </div>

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
              className="w-full flex items-center justify-between p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50"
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
          onClose={() => setOpenEditDrawer(false)}
          title="Edit Profile"
          submitLabel="Update Profile"
          onSubmit={handleSubmitProfile}
        >
          {renderEditForm()}
        </RightDrawer>
      )}

      {/* LOGOUT POPUP */}
      <DeleteConfirmPopup
        open={openLogoutPopup}
        title="Sign Out"
        message="Are you sure you want to sign out?"
        onClose={() => setOpenLogoutPopup(false)}
        onConfirm={handleConfirmLogout}
      />
    </>
  );
}
