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

import {
  getAdministratorProfile,
  updateAdministratorProfile,
  changeAdministratorPassword,
} from "../../services/profileService";

import RightDrawer from "../common/RightDrawer";

import AdminForm from "../superAdmin/AdminForm";
import SuperAdminForm from "../administrator/SuperAdminForm";
import AdministratorProfileForm from "../administrator/AdministratorProfileForm";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function ProfileDrawer({
  open,
  onClose,
}: Props) {

  const [profile, setProfile] = useState<any>(null);

  const navigate = useNavigate();

  const [openEditDrawer, setOpenEditDrawer] =
    useState(false);

  const [successMessage, setSuccessMessage] =
    useState("");

  useEffect(() => {

    const loadProfile = async () => {

      try {

        const response =
          await getAdministratorProfile();

        setProfile(response.data);

      } catch (error) {

        console.log(error);
      }
    };

    if (open) {

      loadProfile();
    }

  }, [open]);

  const {
    role,
    logout,
  } = useAuthStore();

  if (!open) return null;

  const isSuperAdmin =
    role === "superAdmin";

  const isAdmin =
    role === "admin";


  // CURRENT USER DATA

  return (
    <>

      {/* TOAST */}

      {
        successMessage && (

          <Toast
            message={successMessage}
            type="success"
          />
        )
      }

      {/* OVERLAY */}
      <div
        onClick={onClose}
        className="
          fixed
          inset-0
          bg-black/20
          backdrop-blur-[1px]
          z-40
        "
      />

      {/* DRAWER */}
      <div
        className="
          fixed
          top-0
          right-0
          h-full
          w-[350px]
          bg-white
          shadow-2xl
          z-50
          overflow-y-auto
          text-[13px]
        "
      >

        {/* HEADER */}
        <div className="p-5 border-b border-gray-200">

          <div className="flex items-start justify-between">

            {/* PROFILE */}
            <div className="flex gap-3">

              {/* IMAGE */}
              <div
                className="
                  w-14
                  h-14
                  rounded-xl
                  bg-linear-to-br
                  from-blue-500
                  to-indigo-600
                  flex
                  items-center
                  justify-center
                  text-white
                  text-xl
                  font-bold
                "
              >
                {
                  profile?.full_name
                    ?.charAt(0)
                    ?.toUpperCase() || "A"
                }
              </div>

              {/* INFO */}
              <div>

                <div className="flex items-center gap-2">

                  <h2 className="text-[15px] font-semibold text-slate-800">

                    {
                      profile?.role ||
                      "Administrator"
                    }

                  </h2>

                </div>

                <p className="text-[11px] text-gray-500 mt-0.5">

                  {
                    profile?.username ||
                    "Administrator"
                  }

                </p>

              </div>

            </div>

            {/* CLOSE */}
            <button
              onClick={onClose}
              className="text-red-500"
            >
              <X size={20} />
            </button>

          </div>

        </div>

        {/* ACCOUNT */}
        <div className="border-b border-gray-200 px-5 py-3">

          <div className="flex items-center justify-between">

            <div className="flex items-center gap-2">

              <User2
                size={14}
                className="text-slate-700"
              />

              <span className="text-[13px] font-medium">
                Account
              </span>

            </div>

            <button
              onClick={() => {

                logout();

                onClose();

                navigate("/");
              }}
              className="
                flex
                items-center
                gap-1.5
                text-red-500
                text-[12px]
                font-medium
              "
            >
              <LogOut size={14} />

              Sign Out
            </button>

          </div>

        </div>

        {/* COMPANY */}
        {(isAdmin || isSuperAdmin) && (
          <div className="border-b border-gray-200 px-5 py-3">

            <div className="flex items-center justify-between">

              <div className="flex items-center gap-2">

                <Building2
                  size={15}
                  className="text-blue-600"
                />

                <div>

                  <p className="font-medium text-slate-800 text-[13px]">
                    My Company
                  </p>

                  <p className="text-[11px] text-gray-500">
                    PAYNTTAX ERP
                  </p>

                </div>

              </div>

            </div>

          </div>
        )}

        {/* ROLE DETAILS */}
        <div className="border-b border-gray-200 px-5 py-3 space-y-3">

          <div className="flex items-center gap-2">

            <ShieldCheck
              size={15}
              className="text-green-600"
            />

            <div>

              <p className="font-medium text-slate-800 text-[12px]">
                Role
              </p>

              <p className="capitalize text-gray-500 text-[11px]">

                {
                  profile?.role ||
                  role
                }

              </p>

            </div>

          </div>

          <div className="flex items-center gap-2">

            <Mail
              size={15}
              className="text-orange-500"
            />

            <div>

              <p className="font-medium text-slate-800 text-[12px]">
                Email
              </p>

              <p className="text-gray-500 text-[11px]">

                {
                  profile?.email ||
                  "administrator@test.com"
                }

              </p>

            </div>

          </div>

          <div className="flex items-center gap-2">

            <Phone
              size={15}
              className="text-purple-500"
            />

            <div>

              <p className="font-medium text-slate-800 text-[12px]">
                Phone
              </p>

              <p className="text-gray-500 text-[11px]">

                {
                  profile?.phone ||
                  "No Phone"
                }

              </p>

            </div>

          </div>

        </div>

        {/* ACTIONS */}
        <div className="px-5 py-3 space-y-2">

          {/* EDIT PROFILE */}
          <button
            onClick={() =>
              setOpenEditDrawer(true)
            }
            className="
              w-full
              flex
              items-center
              justify-between
              p-2.5
              rounded-lg
              border border-gray-200
              hover:bg-gray-50
            "
          >

            <div className="flex items-center gap-2">

              <Pencil
                size={14}
                className="text-blue-600"
              />

              <span className="text-[12px] font-medium">
                Edit Profile
              </span>

            </div>

            <Pencil size={12} />

          </button>

        </div>

      </div>

      {/* EDIT PROFILE DRAWER */}
      <RightDrawer
        open={openEditDrawer}
        onClose={() =>
          setOpenEditDrawer(false)
        }
        title={
          isSuperAdmin
            ? "Edit Super Admin"
            : role === "administrator"
              ? "Edit Administrator"
              : "Edit Admin"
        }
        submitLabel="Update Profile"


        onSubmit={async () => {

          try {

            if (
              role === "administrator"
            ) {

              const formData =
                await (
                  window as any
                ).administratorProfileSubmit?.();

              // CLEAR OLD ERRORS
              (
                window as any
              ).setAdministratorErrors?.({});

              // PASSWORD MATCH CHECK
              if (
                formData.password ||
                formData.confirmPassword
              ) {

                if (
                  formData.password !==
                  formData.confirmPassword
                ) {

                  (
                    window as any
                  ).setAdministratorErrors?.({

                    confirmPassword:
                      "Password not match",
                  });

                  return;
                }
              }

              // CHANGE PASSWORD
              if (
                formData.currentPassword &&
                formData.password &&
                formData.confirmPassword
              ) {

                const passwordResponse =
                  await changeAdministratorPassword(

                    formData.currentPassword,

                    formData.password
                  );

                // WRONG CURRENT PASSWORD
                if (
                  passwordResponse.success === false
                ) {

                  (
                    window as any
                  ).setAdministratorErrors?.({

                    currentPassword:
                      "Wrong password",
                  });

                  return;
                }
              }

              // UPDATE PROFILE
              await updateAdministratorProfile({

                full_name:
                  formData.fullName,

                username:
                  formData.username,

                email:
                  formData.email,

                phone:
                  formData.phone,

                company_address:
                  formData.companyAddress,
              });

              // REFRESH PROFILE
              const response =
                await getAdministratorProfile();

              setProfile(response.data);

              // SUCCESS POPUP
              setSuccessMessage(
                "Profile Updated Successfully"
              );

              setTimeout(() => {

                setSuccessMessage("");

              }, 3000);

              // CLOSE DRAWER
              setOpenEditDrawer(false);
            }

          } catch (error: any) {

            console.log(error);

            (
              window as any
            ).setAdministratorErrors?.({

              currentPassword:
                "Update failed",
            });
          }
        }}
      >
        {/* SUPER ADMIN */}
        {isSuperAdmin ? (

          <SuperAdminForm
            mode="edit"
            initialData={{
              fullName: "Super Admin",
              username: "superadmin",
              email: "superadmin@test.com",
              phone: "+971566585435",
              country: "UAE",
              currency: "AED",
              vat: "5",
              timezone: "Asia/Dubai",
            }}
          />

        ) : role === "administrator" ? (

          /* ADMINISTRATOR PROFILE */
          <AdministratorProfileForm
            initialData={{

              fullName:
                profile?.full_name || "",

              username:
                profile?.username || "",

              email:
                profile?.email || "",

              phone:
                profile?.phone || "",

              companyAddress:
                profile?.company_address || "",

              // PASSWORD EMPTY
              password: "",

              confirmPassword: "",
            }}
          />

        ) : (

          /* ADMIN PROFILE */
          <AdminForm
            role="admin"
            mode="edit"
            initialData={{
              fullName: "Admin User",
              username: "admin",
              email: "admin@test.com",
              phone: "+971566585435",
              company: "ABC Trading",
              plan: "Premium",
              allowedUsers: 25,
              allowedBranches: 5,
              expiryDate: "2026-12-31",
            }}
          />

        )}

      </RightDrawer >
    </>
  );
}