import { useEffect, useState } from "react";
import axios from "axios";
import { useAuthStore } from "../store/authStore";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, User as UserIcon } from "lucide-react";
import { useLanguage } from "../i18n";
import { unifiedLogin, userLogin } from "../services/authService";
import AuthBrandPanel from "../components/auth/AuthBrandPanel";
import { clearPlatformNotice, readPlatformNotice } from "../utils/platformSignOut";

// The server names where each account opens. Only these paths are followed, so a
// tampered or unexpected value can never send the browser somewhere else.
const ALLOWED_LANDINGS = new Set(["/dashboard", "/kds", "/waiter"]);
const safeLanding = (landing: unknown) =>
  typeof landing === "string" && ALLOWED_LANDINGS.has(landing) ? landing : "/dashboard";

// One answer for every account that cannot sign in even with the right password.
const ACCOUNT_UNAVAILABLE = "Account Not Available";

type Mode = "admin" | "user";

const Login = () => {
  const { t } = useLanguage();
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  // Set by the sign-up page: show a "created" notice and prefill the email.
  const locationState = useLocation().state as { signupEmail?: string; notice?: string } | null;
  const signupEmail = locationState?.signupEmail ?? "";
  // Set when the app signs the user out on purpose (e.g. after a password change).
  // A sign-out that ends a platform session leaves with a full page load, so its
  // notice comes through sessionStorage; it is shown once.
  const [storedNotice] = useState(readPlatformNotice);
  useEffect(() => {
    clearPlatformNotice();
  }, []);
  const notice = (locationState?.notice ?? "") || storedNotice;

  // Two login modes (no visible tabs): "admin" is the default single
  // email + password form (server resolves the account tier); "user" is
  // reached only via the "Staff member?" link. ADMIN covers the existing Super Admin / Administrator
  // / Admin waterfall (unchanged), USER is the operational-user login,
  // scoped to a parent Admin/company via Company Email + Username +
  // Password. Company Email is the parent Admin's own email — it's typed
  // fresh every login, never stored/remembered client-side, so it also
  // disambiguates duplicate usernames across different companies (e.g.
  // Admin A's "user1" vs Admin B's "user1") without any Company ID/tenant
  // number ever being shown.
  const [mode, setMode] = useState<Mode>("admin");

  const [email, setEmail] = useState(signupEmail);
  const [companyEmail, setCompanyEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
  };

  // Continue account-type fallback only after a rejected credential check.
  const handleAuthenticationError = (error: unknown, accountError?: string) => {
    const response = (error as { response?: { status?: number; data?: { detail?: string } } })?.response;
    if (axios.isAxiosError(error) && !error.response) {
      setError(t("Cannot connect to server. Check your connection and try again."));
      return true;
    }
    if (response?.status === 429) {
      setError(t("Too many attempts. Try again later."));
      return true;
    }
    if (accountError && response?.status === 403 && response.data?.detail === accountError) {
      setError(accountError);
      return true;
    }
    if (response?.status === 401) return false;
    setError(t("Login failed"));
    return true;
  };

  const handleAdminLogin = async () => {
    if (!email.trim()) {
      setError(t("Email required"));

      return;
    }

    if (!password.trim()) {
      setError(t("Password required"));

      return;
    }

    try {
      setLoading(true);

      // One request: the server works out whether this email belongs to
      // the platform Administrator, a Super Admin or a company Admin.
      try {
        const data = await unifiedLogin(email, password, rememberMe);

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.account));

        if (data.tier === "administrator") {
          login(data.account.full_name, "administrator", ["ALL"], data.account.id);
        } else if (data.tier === "superAdmin") {
          login(data.account.full_name, "superAdmin", ["ALL"], data.account.id);
        } else {
          login(
            data.account.company_name,
            "admin",
            data.account.custom_roles || [],
            data.account.id,
            data.account.business_category || null,
            null,
            null,
          );
        }

        navigate(safeLanding(data.landing));

        return;
      } catch (error) {
        if (handleAuthenticationError(error, ACCOUNT_UNAVAILABLE)) return;
      }

      setError(t("Invalid credentials"));
    } catch {
      setError(t("Login failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleUserLogin = async () => {
    if (!companyEmail.trim()) {
      setError(t("Company Email required"));

      return;
    }

    if (!username.trim()) {
      setError(t("Username required"));

      return;
    }

    if (!password.trim()) {
      setError(t("Password required"));

      return;
    }

    try {
      setLoading(true);

      try {
        const data = await userLogin(companyEmail, username, password, rememberMe);

        localStorage.setItem("token", data.token);

        localStorage.setItem("user", JSON.stringify(data.user));

        login(
          data.user.username,
          "user",
          data.user.permissions || [],
          data.user.id,
          data.user.business_category || null,
          data.user.staff_role || null,
          data.user.assigned_kitchen_id ?? null,
        );

        // Waiter/Kitchen Staff structure (2026-09-01): the server says where each
        // staff role opens (kitchen_staff -> /kds, waiter -> /waiter, everyone
        // else -> /dashboard). ProtectedRoute still locks those two roles to
        // their screens.
        navigate(safeLanding(data.landing));

        return;
      } catch (error) {
        if (handleAuthenticationError(error, ACCOUNT_UNAVAILABLE)) return;
      }

      setError(t("Invalid credentials"));
    } catch {
      setError(t("Login failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = () => {
    setError("");

    if (mode === "admin") {
      handleAdminLogin();
    } else {
      handleUserLogin();
    }
  };

  return (
    <div className="flex min-h-dvh w-full min-w-0 items-center justify-center overflow-x-hidden bg-slate-50 px-4 py-6 md:px-0 md:py-6">
      {/* MAIN CONTAINER */}
      <div className="mx-auto flex w-full max-w-md min-w-0 flex-col md:h-[min(760px,calc(100dvh-3rem))] md:min-h-[620px] md:w-[90%] md:max-w-5xl md:flex-row md:overflow-hidden md:rounded-xl md:bg-white md:shadow-2xl xl:h-[620px] xl:min-h-0 xl:max-w-[900px]">
        {/* LEFT: PAYNTTAX brand panel (shared with Signup) */}
        <AuthBrandPanel variant="login" />

        {/* RIGHT SIDE */}
        <div className="relative flex w-full min-w-0 flex-1 flex-col md:p-5">
          {/* LOGO */}
          <div className="mb-5 flex justify-center md:hidden">
            <span className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
              PAYNTTAX
            </span>
          </div>

          {/* LOGIN CARD */}
          <div className="flex flex-1 items-center justify-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full max-w-md rounded-2xl border border-slate-200 border-t-4 border-t-blue-700 bg-white p-4 shadow-lg sm:p-6 md:border-t md:border-t-slate-100 md:p-5 md:shadow-xl"
            >
              <div className="mb-4 text-center md:mb-3 md:text-start">
                <h2 className="mb-1 text-xl font-bold text-slate-900 sm:text-2xl">
                  {t("Sign In to PAYNTTAX")}
                </h2>
                <p className="text-sm leading-5 text-slate-500">
                  {mode === "admin"
                    ? t("Sign in to your business.")
                    : t("Staff sign in. Use the company email and username your admin gave you.")}
                </p>
              </div>

              {signupEmail && (
                <p
                  role="status"
                  className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
                >
                  {t("Account created. Sign in to start your free trial.")}
                </p>
              )}

              {notice && !signupEmail && (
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
                {mode === "admin" && (
                  <div>
                    <label className="text-xs font-semibold text-slate-700 uppercase">
                      {t("Email")}
                    </label>

                    <div className="relative mt-2">
                      <Mail
                        className="absolute start-3 top-3 text-slate-400"
                        size={18}
                      />

                      <input
                        type="text"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError("");
                        }}
                        placeholder={t("Email")}
                        className={`w-full ps-10 pe-4 py-3 bg-slate-50 border rounded-lg focus:ring-2 outline-none ${
                          error
                            ? "border-red-500 focus:ring-red-500"
                            : "border-slate-200 focus:ring-blue-500"
                        }`}
                      />
                    </div>
                  </div>
                )}

                {mode === "user" && (
                  <>
                    {/* COMPANY EMAIL — the parent Admin/company's own
                        email. Identifies which company's "user1" this
                        login means; typed fresh every time, never
                        stored, never a numeric id. */}
                    <div>
                      <label className="text-xs font-semibold text-slate-700 uppercase">
                        {t("Company Email")}
                      </label>

                      <div className="relative mt-2">
                        <Mail
                          className="absolute start-3 top-3 text-slate-400"
                          size={18}
                        />

                        <input
                          type="text"
                          value={companyEmail}
                          onChange={(e) => {
                            setCompanyEmail(e.target.value);
                            setError("");
                          }}
                          placeholder={t("Company Email")}
                          className={`w-full ps-10 pe-4 py-3 bg-slate-50 border rounded-lg focus:ring-2 outline-none ${
                            error
                              ? "border-red-500 focus:ring-red-500"
                              : "border-slate-200 focus:ring-blue-500"
                          }`}
                        />
                      </div>
                    </div>

                    {/* USERNAME */}
                    <div>
                      <label className="text-xs font-semibold text-slate-700 uppercase">
                        {t("Username")}
                      </label>

                      <div className="relative mt-2">
                        <UserIcon
                          className="absolute start-3 top-3 text-slate-400"
                          size={18}
                        />

                        <input
                          type="text"
                          value={username}
                          onChange={(e) => {
                            setUsername(e.target.value);
                            setError("");
                          }}
                          placeholder={t("Username")}
                          className={`w-full ps-10 pe-4 py-3 bg-slate-50 border rounded-lg focus:ring-2 outline-none ${
                            error
                              ? "border-red-500 focus:ring-red-500"
                              : "border-slate-200 focus:ring-blue-500"
                          }`}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* PASSWORD */}
                <div>
                  <div className="flex justify-between">
                    <label className="text-xs font-semibold text-slate-700 uppercase">
                      {t("Password")}
                    </label>
                    <button
                      type="button"
                      onClick={() => navigate("/forgot-password")}
                      className="text-xs text-blue-600 cursor-pointer hover:underline"
                    >
                      {t("Forgot password?")}
                    </button>
                  </div>

                  <div className="relative mt-2">
                    <Lock
                      className="absolute start-3 top-3 text-slate-400"
                      size={18}
                    />

                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError("");
                      }}
                      placeholder="••••••••"
                      className={`w-full ps-10 pe-10 py-3 bg-slate-50 border rounded-lg focus:ring-2 outline-none ${
                        error
                          ? "border-red-500 focus:ring-red-500"
                          : "border-slate-200 focus:ring-blue-500"
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute end-3 top-3 text-slate-400"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {error && (
                    <p className="text-red-500 text-xs mt-2 font-medium">
                      {error}
                    </p>
                  )}
                </div>

                {/* REMEMBER */}
                <div className="flex min-w-0 items-center">
                  <input
                    id="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="me-2 h-4 w-4 shrink-0"
                  />
                  <label htmlFor="remember-me" className="text-sm text-slate-600">
                    {t("Keep me logged in for 30 days")}
                  </label>
                </div>

                {/* BUTTON */}
                <button
                  type="submit"
                  className="min-h-11 w-full rounded-lg bg-blue-700 py-3 font-medium text-white transition hover:bg-blue-800"
                >
                  {loading ? t("Signing in...") : t("Sign In")}
                </button>
              </form>
              <p className="mt-4 text-center text-sm text-slate-600">
                {mode === "admin" ? (
                  <button
                    type="button"
                    onClick={() => switchMode("user")}
                    className="font-medium text-slate-600 hover:text-blue-700 hover:underline"
                  >
                    {t("Staff member? Sign in with company email")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode("admin")}
                    className="font-medium text-slate-600 hover:text-blue-700 hover:underline"
                  >
                    {t("Back to owner / admin sign in")}
                  </button>
                )}
              </p>
              <p className="mt-3 text-center text-sm text-slate-600">
                {t("New to PAYNTTAX?")}{" "}
                <button
                  type="button"
                  onClick={() => navigate("/signup")}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  {t("Start free trial")}
                </button>
              </p>
            </motion.div>
          </div>

          {/* FOOTER */}
          <div className="mt-5 text-center text-xs text-slate-400 md:mt-auto">
            {t("Powered by PAYNTTEK")}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
