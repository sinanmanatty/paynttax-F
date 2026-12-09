import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { useAuthStore } from "../store/authStore";
import { useLanguage } from "../i18n";
import { platformLogin } from "../services/authService";
import { clearPlatformNotice, readPlatformNotice } from "../utils/platformSignOut";

// Platform owner sign-in (Administrator / Super Admin). Not linked from the
// public company login or the marketing site: it is reached by its address.
const PlatformLogin = () => {
  const { t } = useLanguage();
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  // Set when the app signs the user out on purpose (e.g. after a password change).
  const stateNotice = (useLocation().state as { notice?: string } | null)?.notice ?? "";
  // A sign-out or a new email leaves with a full page load (utils/platformSignOut),
  // so its notice comes through sessionStorage; it is shown once.
  const [storedNotice] = useState(readPlatformNotice);
  useEffect(() => {
    clearPlatformNotice();
  }, []);
  const notice = stateNotice || storedNotice;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Set synchronously, so a second Enter or click in the same moment (before
  // React re-renders with loading=true) cannot send a second sign-in request.
  const submitting = useRef(false);

  const handleLogin = async () => {
    if (submitting.current) return;
    setError("");
    if (!email.trim()) return setError(t("Email required"));
    if (!password.trim()) return setError(t("Password required"));

    submitting.current = true;
    try {
      setLoading(true);
      const data = await platformLogin(email, password);
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.account));
      login(
        data.account.full_name,
        data.tier === "administrator" ? "administrator" : "superAdmin",
        ["ALL"],
        data.account.id,
      );
      navigate("/dashboard");
    } catch (err) {
      const response = (err as { response?: { status?: number; data?: { detail?: string } } })?.response;
      if (axios.isAxiosError(err) && !err.response) {
        setError(t("Cannot connect to server. Check your connection and try again."));
      } else if (response?.status === 429) {
        setError(t("Too many attempts. Try again later."));
      } else if (response?.status === 403 && response.data?.detail === "Account Disabled") {
        setError(t("Account Disabled"));
      } else if (response?.status === 401) {
        setError(t("Invalid credentials"));
      } else {
        setError(t("Login failed"));
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const inputClass = `w-full ps-10 pe-4 py-3 bg-slate-50 border rounded-lg focus:ring-2 outline-none ${
    error ? "border-red-500 focus:ring-red-500" : "border-slate-200 focus:ring-blue-500"
  }`;

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-slate-50 px-4 py-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 border-t-4 border-t-slate-800 bg-white p-6 shadow-lg">
        <p className="text-xl font-black tracking-tight text-slate-900">PAYNTTAX</p>
        <h1 className="mt-3 text-xl font-bold text-slate-900">{t("Platform sign in")}</h1>
        <p className="mb-4 text-sm text-slate-500">{t("For PAYNTTAX platform administrators only.")}</p>

        {notice && (
          <p
            role="status"
            className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            {t(notice)}
          </p>
        )}

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin();
          }}
        >
          <div>
            <label className="text-xs font-semibold uppercase text-slate-700">{t("Email")}</label>
            <div className="relative mt-2">
              <Mail className="absolute start-3 top-3 text-slate-400" size={18} />
              <input
                type="text"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); }}
                placeholder={t("Email")}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase text-slate-700">{t("Password")}</label>
            <div className="relative mt-2">
              <Lock className="absolute start-3 top-3 text-slate-400" size={18} />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                placeholder="••••••••"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute end-3 top-3 text-slate-400"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {error && <p className="mt-2 text-xs font-medium text-red-500">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            aria-busy={loading || undefined}
            className="min-h-11 w-full rounded-lg bg-slate-900 py-3 font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? t("Signing in...") : t("Sign in")}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          <button type="button" onClick={() => navigate("/login")} className="hover:text-blue-700 hover:underline">
            {t("Back to company sign in")}
          </button>
        </p>
      </div>
    </div>
  );
};

export default PlatformLogin;
