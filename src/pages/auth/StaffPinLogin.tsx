// Terminal PIN lock/login screen -- "fast terminal switching" for
// Waiter/Kitchen Staff/Cashier. Reached either directly (a terminal that
// already had an admin/cashier sign in once, establishing tenantAdminId
// in authStore) or via the "Lock Terminal" button in the POS top bar
// (TopNav.tsx), which clears the active identity but keeps
// tenantAdminId so this screen never has to ask which company again.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { staffPinLogin } from "../../services/authService";

const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];

export default function StaffPinLogin() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const tenantAdminId = useAuthStore((state) => state.tenantAdminId);

  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // No tenantAdminId means no admin/cashier has ever signed in on this
  // device/browser -- this screen has nothing to scope a staff PIN
  // against, so it's a dead end (see the file-header comment above).
  // Bounce back to / immediately with a message rather than letting the
  // keypad sit there and only fail on submit.
  useEffect(() => {
    if (!tenantAdminId) {
      navigate("/", {
        state: {
          message:
            "Please sign in as an admin first to authorize this device for staff use.",
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantAdminId]);

  const press = (key: string) => {
    if (loading) return;
    setError(null);
    if (key === "back") {
      setPin((p) => p.slice(0, -1));
    } else if (key && pin.length < 6) {
      setPin((p) => p + key);
    }
  };

  const submit = async () => {
    if (!tenantAdminId) {
      setError("No terminal session found -- sign in with your admin/cashier account first.");
      return;
    }
    if (pin.length < 4) {
      setError("PIN must be at least 4 digits");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await staffPinLogin(tenantAdminId, pin);

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      login(
        data.user.name || data.user.username,
        "user",
        data.user.permissions || [],
        data.user.id,
        null,
        data.user.staff_role || null,
        data.user.assigned_kitchen_id ?? null,
        data.user.admin_id ?? tenantAdminId,
      );

      if (data.user.staff_role === "kitchen_staff") {
        navigate("/kds");
      } else if (data.user.staff_role === "waiter") {
        navigate("/waiter");
      } else {
        navigate("/billing/pos");
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Invalid PIN");
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0D47A1]">
      <div className="w-full max-w-xs rounded-xl bg-white p-6 shadow-xl">
        <h1 className="mb-1 text-center text-lg font-extrabold text-[#0D47A1]">Staff PIN Login</h1>
        <p className="mb-4 text-center text-xs text-slate-500">
          Enter your PIN to switch active staff on this terminal
        </p>

        <div className="mb-4 flex justify-center gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className={`h-3 w-3 rounded-full border border-[#0D47A1] ${
                i < pin.length ? "bg-[#0D47A1]" : "bg-white"
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="mb-3 rounded bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {KEYPAD_KEYS.map((key, i) =>
            key === "" ? (
              <div key={i} />
            ) : (
              <button
                key={i}
                type="button"
                onClick={() => press(key)}
                className="h-14 rounded-md bg-slate-100 text-lg font-bold text-[#0D47A1] transition hover:bg-slate-200"
              >
                {key === "back" ? "⌫" : key}
              </button>
            ),
          )}
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={loading || pin.length < 4}
          className="mt-4 h-11 w-full rounded-md bg-[#2E7D32] text-sm font-bold text-white transition hover:bg-[#276b2a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Checking…" : "Unlock"}
        </button>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-2 h-9 w-full text-xs font-semibold text-slate-500 hover:text-slate-700"
        >
          Use full company login instead
        </button>
      </div>
    </div>
  );
}
