import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import DeleteConfirmPopup from "./DeleteConfirmPopup";

/** Log out for the full-screen staff pages (waiter, kitchen display), which have no profile menu. */
export default function StaffLogoutButton({ className, label }: { className: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} title="Log out" aria-label="Log out">
        {label ?? <LogOut size={16} />}
      </button>
      <DeleteConfirmPopup
        open={open}
        title="Log out"
        message="Log out of this device?"
        onClose={() => setOpen(false)}
        onConfirm={() => {
          logout();
          navigate("/");
        }}
      />
    </>
  );
}
