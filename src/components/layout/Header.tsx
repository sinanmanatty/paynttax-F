import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ProfileDrawer from "./ProfileDrawer";
import { useAuthStore } from "../../store/authStore";
import { getMyProfile } from "../../services/profileService";

export const Header: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const navigate = useNavigate();

  const { role } = useAuthStore();

  // LOAD PROFILE (for username)
  useEffect(() => {
    getMyProfile()
      .then((res) => setProfile(res.data))
      .catch(() => setProfile(null));
  }, []);

  return (
    <>
      <header className="h-14 bg-white border-b border-gray-200 px-6 flex items-center justify-between sticky top-0 z-10">
        {/* LEFT */}
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="text-xl font-semibold text-gray-800 hover:text-[#0146AD]"
          title="Go to dashboard"
        >
          PAYNTTAX
        </button>

        {/* RIGHT */}
        <div className="flex items-center gap-3">
          {/* ROLE + USERNAME */}
          <div className="text-right leading-tight">
            <p className="text-[15px] text-gray-600 capitalize">
              {role || "—"}
            </p>

            <p className="text-[12px] text-gray-400">
              {profile?.username || "Loading..."}
            </p>
          </div>

          {/* AVATAR */}
          <div
            onClick={() => setOpen(true)}
            className="w-8 h-8 rounded-full bg-blue-100 cursor-pointer hover:bg-blue-200 transition"
          />
        </div>
      </header>

      {/* DRAWER */}
      <ProfileDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
};
