import { useState } from "react";
import axios from "axios";
import { useAuthStore } from "../store/authStore";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, User as UserIcon } from "lucide-react";
import { useLanguage } from "../i18n";
import { unifiedLogin, userLogin } from "../services/authService";

type Mode = "admin" | "user";

const Login = () => {
  const { t } = useLanguage();
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  // Two login modes: ADMIN covers the existing Super Admin / Administrator
  // / Admin waterfall (unchanged), USER is the operational-user login,
  // scoped to a parent Admin/company via Company Email + Username +
  // Password. Company Email is the parent Admin's own email — it's typed
  // fresh every login, never stored/remembered client-side, so it also
  // disambiguates duplicate usernames across different companies (e.g.
  // Admin A's "user1" vs Admin B's "user1") without any Company ID/tenant
  // number ever being shown.
  const [mode, setMode] = useState<Mode>("admin");

  const [email, setEmail] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
        const data = await unifiedLogin(email, password);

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

        navigate("/dashboard");

        return;
      } catch (error) {
        const detail = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
        if (handleAuthenticationError(error, detail === "Account Disabled" ? "Account Disabled" : "Admin Not Approved")) return;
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
        const data = await userLogin(companyEmail, username, password);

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

        // Waiter/Kitchen Staff structure (2026-09-01): these two roles
        // never land on the generic dashboard -- kitchen_staff always
        // opens straight into their station's KDS queue, waiter always
        // opens straight into the POS table-ordering view. Every other
        // staff_role (admin/cashier/null) keeps the normal dashboard
        // landing.
        if (data.user.staff_role === "kitchen_staff") {
          navigate("/kds");
        } else if (data.user.staff_role === "waiter") {
          navigate("/waiter");
        } else {
          navigate("/dashboard");
        }

        return;
      } catch (error) {
        if (handleAuthenticationError(error, "User Suspended")) return;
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
        {/* LEFT BLUE */}
        <div className="hidden max-md:!hidden bg-linear-to-br from-blue-700 to-blue-900 p-6 text-white md:flex md:w-[42%] md:shrink-0 md:flex-col md:items-center md:justify-center lg:p-8 xl:w-1/2">
          <div className="bg-white/20 p-6 rounded-xl w-64 mb-6">
            <div className="h-12 bg-white/30 rounded mb-4"></div>
            <div className="h-3 bg-white/30 rounded mb-2"></div>
            <div className="h-3 bg-white/30 rounded"></div>
          </div>

          <h2 className="text-lg font-semibold mb-2">
            {t("Enterprise Unified Access")}
          </h2>

          <p className="text-sm opacity-80 text-center">
            {t(
              "Access all modules through a single secure portal. Our system automatically redirects you to your dashboard.",
            )}
          </p>
        </div>

        {/* RIGHT SIDE */}
        <div className="relative flex w-full min-w-0 flex-1 flex-col md:p-5">
          {/* LOGO */}
          <div className="mb-5 flex justify-center md:mb-3 md:justify-end">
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
                  {t(
                    "Secure access for all user roles and administrative functions.",
                  )}
                </p>
              </div>

              {/* MODE TOGGLE */}
              <div className="flex mb-4 bg-slate-100 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => switchMode("admin")}
                  className={`flex-1 py-2 rounded-md text-sm font-semibold transition ${
                    mode === "admin"
                      ? "bg-white text-blue-700 shadow"
                      : "text-slate-500"
                  }`}
                >
                  {t("ADMIN")}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("user")}
                  className={`flex-1 py-2 rounded-md text-sm font-semibold transition ${
                    mode === "user"
                      ? "bg-white text-blue-700 shadow"
                      : "text-slate-500"
                  }`}
                >
                  {t("USER")}
                </button>
              </div>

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
                      {t("Forgot?")}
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
                  <input type="checkbox" className="me-2 h-4 w-4 shrink-0" />
                  <span className="text-sm text-slate-600">
                    {t("Keep me logged in for 30 days")}
                  </span>
                </div>

                {/* BUTTON */}
                <button
                  type="submit"
                  className="min-h-11 w-full rounded-lg bg-blue-700 py-3 font-medium text-white transition hover:bg-blue-800"
                >
                  {loading ? t("Signing in...") : t("Login to Dashboard")}
                </button>
              </form>
              <p className="mt-4 text-center text-sm text-slate-600">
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
