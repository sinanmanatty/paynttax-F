import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Building2, KeyRound, Lock, Mail, Phone, User } from "lucide-react";
import { useLanguage } from "../i18n";
import { useAuthStore } from "../store/authStore";
import { BUSINESS_CATEGORIES } from "../components/auth/roleGroups";
import {
  completeSignup,
  getSignupOptions,
  requestSignupCode,
  type SignupOptions,
} from "../services/authService";

type Step = "details" | "code";

const MIN_PASSWORD = 8;
const PHONE_PREFIX: Record<string, string> = {
  India: "+91 ",
  "United Arab Emirates": "+971 ",
  "Saudi Arabia": "+966 ",
};

const inputCls =
  "w-full ps-10 pe-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none";
const selectCls =
  "w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none";
const labelCls = "text-xs font-semibold uppercase text-slate-700";

const categories = BUSINESS_CATEGORIES.filter((c) => c.value !== "SELECT_ALL");

/** Public sign-up: company details, email code, then straight into a trial. */
const Signup = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const [options, setOptions] = useState<SignupOptions | null>(null);
  const [optionsError, setOptionsError] = useState(false);
  const [step, setStep] = useState<Step>("details");
  const [form, setForm] = useState({
    company_name: "",
    admin_name: "",
    email: "",
    phone: "+91 ",
    country: "India",
    business_category: "",
    tax_number: "",
    password: "",
    confirm: "",
  });
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    getSignupOptions()
      .then(setOptions)
      .catch(() => setOptionsError(true));
  }, []);

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setError("");
  };

  const changeCountry = (country: string) => {
    setForm((f) => {
      const oldPrefix = PHONE_PREFIX[f.country] ?? "";
      const phone = !f.phone.trim() || f.phone === oldPrefix ? PHONE_PREFIX[country] ?? "" : f.phone;
      return { ...f, country, phone };
    });
  };

  const readError = (err: unknown) => {
    if (axios.isAxiosError(err)) {
      if (!err.response) return t("Cannot connect to server. Check your connection and try again.");
      if (err.response.status === 429) return t("Too many attempts. Try again later.");
      const detail = (err.response.data as { detail?: unknown })?.detail;
      if (typeof detail === "string") return t(detail);
      if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, "");
    }
    return t("Something went wrong. Try again.");
  };

  const validateDetails = () => {
    if (form.company_name.trim().length < 2) return t("Enter your company name");
    if (form.admin_name.trim().length < 2) return t("Enter your name");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return t("Enter a valid email");
    if (form.phone.replace(/\D/g, "").length < 7) return t("Enter your mobile number");
    if (!form.business_category) return t("Choose your business type");
    if (form.password.length < MIN_PASSWORD) return t("Password must be at least 8 characters");
    if (form.password !== form.confirm) return t("Passwords do not match");
    return "";
  };

  const sendCode = async () => {
    const problem = validateDetails();
    if (problem) {
      setError(problem);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await requestSignupCode(form.email.trim());
      setInfo(t(res.message));
      setCode("");
      setStep("code");
    } catch (err) {
      setError(readError(err));
    } finally {
      setLoading(false);
    }
  };

  const createAccount = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setError(t("Enter the 6-digit code"));
      return;
    }
    try {
      setLoading(true);
      setError("");
      const data = await completeSignup({
        email: form.email.trim(),
        code: code.trim(),
        company_name: form.company_name.trim(),
        admin_name: form.admin_name.trim(),
        phone: form.phone.trim(),
        country: form.country,
        business_category: form.business_category,
        tax_number: form.tax_number.trim() || undefined,
        password: form.password,
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.account));
      login(
        data.account.company_name,
        "admin",
        data.account.custom_roles || [],
        data.account.id,
        data.account.business_category || null,
        null,
        null,
      );
      navigate("/dashboard");
    } catch (err) {
      setError(readError(err));
    } finally {
      setLoading(false);
    }
  };

  const unavailable = optionsError || (options !== null && !options.available);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-6">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 border-t-4 border-t-blue-700 bg-white p-6 shadow-lg">
        <h2 className="mb-1 text-xl font-bold text-slate-900">{t("Start your free trial")}</h2>
        <p className="mb-5 text-sm text-slate-500">
          {options
            ? `${options.trial_days} ${t("days free, every module open. No card needed.")}`
            : t("Every module open during the trial. No card needed.")}
        </p>

        {unavailable && (
          <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            {t("Sign-up is not available right now. Please contact us.")}
          </p>
        )}

        {!unavailable && step === "details" && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              sendCode();
            }}
          >
            <div>
              <label className={labelCls} htmlFor="su-company">{t("Company name")}</label>
              <div className="relative mt-1">
                <Building2 className="absolute start-3 top-3 text-slate-400" size={18} />
                <input id="su-company" className={inputCls} value={form.company_name} maxLength={120}
                  autoComplete="organization" onChange={(e) => set("company_name", e.target.value)} />
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="su-name">{t("Your name")}</label>
              <div className="relative mt-1">
                <User className="absolute start-3 top-3 text-slate-400" size={18} />
                <input id="su-name" className={inputCls} value={form.admin_name} maxLength={120}
                  autoComplete="name" onChange={(e) => set("admin_name", e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="su-country">{t("Country")}</label>
                <select id="su-country" className={`${selectCls} mt-1`} value={form.country}
                  onChange={(e) => changeCountry(e.target.value)}>
                  {(options?.countries ?? [{ name: "India", currency: "INR" }]).map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="su-category">{t("Business type")}</label>
                <select id="su-category" className={`${selectCls} mt-1`} value={form.business_category}
                  onChange={(e) => set("business_category", e.target.value)}>
                  <option value="">{t("Select")}</option>
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>{t(c.label)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="su-email">{t("Email")}</label>
              <div className="relative mt-1">
                <Mail className="absolute start-3 top-3 text-slate-400" size={18} />
                <input id="su-email" type="email" className={inputCls} value={form.email}
                  autoComplete="email" onChange={(e) => set("email", e.target.value)} />
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="su-phone">{t("Mobile number")}</label>
              <div className="relative mt-1">
                <Phone className="absolute start-3 top-3 text-slate-400" size={18} />
                <input id="su-phone" type="tel" className={inputCls} value={form.phone} maxLength={20}
                  autoComplete="tel" onChange={(e) => set("phone", e.target.value)} />
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="su-tax">
                {form.country === "India" ? t("GSTIN (optional)") : t("TRN / VAT number (optional)")}
              </label>
              <input id="su-tax" className={`${selectCls} mt-1`} value={form.tax_number} maxLength={40}
                onChange={(e) => set("tax_number", e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="su-password">{t("Password")}</label>
                <div className="relative mt-1">
                  <Lock className="absolute start-3 top-3 text-slate-400" size={18} />
                  <input id="su-password" type="password" className={inputCls} value={form.password}
                    autoComplete="new-password" onChange={(e) => set("password", e.target.value)} />
                </div>
              </div>
              <div>
                <label className={labelCls} htmlFor="su-confirm">{t("Confirm password")}</label>
                <div className="relative mt-1">
                  <Lock className="absolute start-3 top-3 text-slate-400" size={18} />
                  <input id="su-confirm" type="password" className={inputCls} value={form.confirm}
                    autoComplete="new-password" onChange={(e) => set("confirm", e.target.value)} />
                </div>
              </div>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={loading || options === null}
              className="w-full rounded-lg bg-blue-700 py-3 font-semibold text-white disabled:opacity-60">
              {loading ? t("Sending...") : t("Send verification code")}
            </button>
          </form>
        )}

        {!unavailable && step === "code" && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              createAccount();
            }}
          >
            {info && <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{info}</p>}
            <p className="text-sm text-slate-600">
              {t("Code sent to")} <span className="font-semibold">{form.email.trim()}</span>
            </p>
            <div className="relative">
              <KeyRound className="absolute start-3 top-3 text-slate-400" size={18} />
              <input inputMode="numeric" maxLength={6} value={code} autoComplete="one-time-code"
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, ""));
                  setError("");
                }}
                placeholder={t("6-digit code")} className={inputCls} />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full rounded-lg bg-blue-700 py-3 font-semibold text-white disabled:opacity-60">
              {loading ? t("Creating your account...") : t("Create account")}
            </button>
            <div className="flex justify-between text-sm">
              <button type="button" className="text-blue-600 hover:underline" disabled={loading}
                onClick={() => {
                  setStep("details");
                  setError("");
                }}>
                {t("Change details")}
              </button>
              <button type="button" className="text-blue-600 hover:underline" disabled={loading} onClick={sendCode}>
                {t("Send a new code")}
              </button>
            </div>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-slate-600">
          {t("Already have an account?")}{" "}
          <button type="button" onClick={() => navigate("/")} className="font-semibold text-blue-600 hover:underline">
            {t("Log in")}
          </button>
        </p>
      </div>
    </div>
  );
};

export default Signup;
