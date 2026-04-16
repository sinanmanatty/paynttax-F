import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

const ProfileDrawer = ({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) => {
  const { user, role, logout } = useAuthStore();
  const navigate = useNavigate(); // ✅ FIX

  if (!open) return null;

  return (
    <>
      {/* OVERLAY */}
      <div
        className="fixed inset-0 bg-black/20 z-40"
        onClick={onClose}
      ></div>

      {/* DRAWER */}
      <div className="fixed top-0 right-0 h-full w-[350px] bg-white shadow-xl z-50 p-6 flex flex-col">

        {/* HEADER */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold">Profile</h2>
          <button onClick={onClose}>
            <X />
          </button>
        </div>

        {/* USER INFO */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-20 h-20 rounded-full bg-blue-100 mb-3"></div>
          <h3 className="font-semibold">{user}</h3>
          <p className="text-sm text-gray-500 capitalize">{role}</p>
        </div>

        {/* DETAILS */}
        <div className="space-y-3 flex-1">
          <div>
            <label className="text-xs text-gray-500">Email</label>
            <p className="text-sm">admin@test.com</p>
          </div>

          <div>
            <label className="text-xs text-gray-500">Role</label>
            <p className="text-sm capitalize">{role}</p>
          </div>
        </div>

        {/* ACTIONS */}
        <div className="space-y-3 mt-6">

          <button className="w-full py-2 border rounded hover:bg-gray-100">
            Edit Profile
          </button>

          <button className="w-full py-2 border rounded hover:bg-gray-100">
            Change Password
          </button>

          {/* ✅ LOGOUT FIX */}
          <button
            onClick={() => {
              logout();        // clear store
              onClose();       // close drawer
              navigate("/");   // redirect login
            }}
            className="w-full py-2 bg-red-500 text-white rounded hover:bg-red-600"
          >
            Logout
          </button>

        </div>
      </div>
    </>
  );
};

export default ProfileDrawer;