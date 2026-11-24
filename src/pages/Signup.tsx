import { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Building2, Check, Eye, EyeOff, KeyRound, Lock, Mail, Phone, User } from "lucide-react";
import { useLanguage } from "../i18n";
import { useAuthStore } from "../store/authStore";
import { BUSINESS_CATEGORIES } from "../components/auth/roleGroups";
import AuthBrandPanel from "../components/auth/AuthBrandPanel";
import {
  completeSignup,
  getSignupOptions,
  requestSignupCode,
  type SignupCountryOption,
  type SignupOptions,
} from "../services/authService";

type Step = "verify" | "business" | "account";

const STEPS: { key: Step; label: string }[] = [
  { key: "verify", label: "Verify" },
  { key: "business", label: "Business" },
  { key: "account", label: "Account" },
];

const MIN_PASSWORD = 8;
const WEBSITE_URL = (import.meta.env.VITE_WEBSITE_URL || (import.meta.env.DEV ? "http://localhost:5174" : "https://paynttax.com")).replace(/\/$/, "");
const FALLBACK_PHONE_PREFIX: Record<string, string> = {
  India: "+91 ",
  "United Arab Emirates": "+971 ",
  "Saudi Arabia": "+966 ",
  Qatar: "+974 ",
  Oman: "+968 ",
  Kuwait: "+965 ",
  Bahrain: "+973 ",
  "United Kingdom": "+44 ",
  "United States": "+1 ",
};

const getCountryPrefix = (countryName: string, availableCountries?: SignupCountryOption[]): string => {
  const match = availableCountries?.find(
    (c) => c.name.toLowerCase() === countryName.toLowerCase()
  );
  if (match?.prefix) return match.prefix;
  return FALLBACK_PHONE_PREFIX[countryName] ?? "+";
};

const inputCls =
  "w-full ps-10 pe-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none";
const plainCls =
  "w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none";
const labelCls = "text-xs font-semibold uppercase text-slate-600";
const iconCls = "absolute start-3 top-3 text-slate-400";
const primaryBtn =
  "flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-60";

const categories = BUSINESS_CATEGORIES.filter((c) => c.value !== "SELECT_ALL");

/** Public sign-up in three steps: contact verification first, then business and account details. */
const Signup = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  // The website's "Start free trial" passes ?country=... from its price tab.
  const [searchParams] = useSearchParams();
  const requestedCountry = searchParams.get("country");
  const initialCountry = requestedCountry || "India";

  const [options, setOptions] = useState<SignupOptions | null>(null);
  const [optionsError, setOptionsError] = useState(false);
  const [step, setStep] = useState<Step>("verify");
  const [codeSent, setCodeSent] = useState(false);
  const [form, setForm] = useState({
    company_name: "",
    admin_name: "",
    email: "",
    phone: getCountryPrefix(initialCountry),
    country: initialCountry,
    business_category: "",
    tax_number: "",
    password: "",
    confirm: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    getSignupOptions()
      .then((opts) => {
        setOptions(opts);
        if (opts.countries && opts.countries.length > 0) {
          const matched = requestedCountry
            ? opts.countries.find((c) => c.name.toLowerCase() === requestedCountry.toLowerCase())
            : null;
          const selected = matched || opts.countries[0];
          setForm((f) => {
            const prefix = selected.prefix || getCountryPrefix(selected.name, opts.countries);
            const isInitialPrefix =
              !f.phone.trim() ||
              f.phone === "+91 " ||
              Object.values(FALLBACK_PHONE_PREFIX).includes(f.phone);
            return {
              ...f,
              country: selected.name,
              phone: isInitialPrefix ? prefix : f.phone,
            };
          });
        }
      })
      .catch(() => setOptionsError(true));
  }, [requestedCountry]);

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setError("");
  };

  const goTo = (next: Step) => {
    setError("");
    setStep(next);
  };

  const changeCountry = (country: string) => {
    setForm((f) => {
      const oldPrefix = getCountryPrefix(f.country, options?.countries);
      const newPrefix = getCountryPrefix(country, options?.countries);
      let digits = f.phone;
      if (oldPrefix && digits.startsWith(oldPrefix)) {
        digits = digits.slice(oldPrefix.length);
      } else if (digits.startsWith("+")) {
        digits = digits.replace(/^\+[0-9]{1,4}\s*/, "");
      }
      const phone = digits.trim() ? `${newPrefix}${digits.trim()}` : newPrefix;
      return { ...f, country, phone };
    });
    setError("");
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

  const validateContact = () => {
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return t("Enter a valid email");
    if (form.phone.replace(/\D/g, "").length < 7) return t("Enter your mobile number");
    return "";
  };

  const validateBusiness = () => {
    if (form.company_name.trim().length < 2) return t("Enter your company name");
    if (!form.business_category) return t("Choose your business type");
    return "";
  };

  const validateAccount = () => {
    if (form.admin_name.trim().length < 2) return t("Enter your name");
    if (form.password.length < MIN_PASSWORD) return t("Password must be at least 8 characters");
    if (form.password !== form.confirm) return t("Passwords do not match");
    if (!acceptTerms) return t("Please accept the Terms of Service and Privacy Policy");
    return "";
  };

  const sendCode = async () => {
    const problem = validateContact();
    if (problem) return setError(problem);
    try {
      setLoading(true);
      setError("");
      const res = await requestSignupCode({
        email: form.email.trim(),
        phone: form.phone.trim(),
        country: form.country,
      });
      setInfo(t(res.message));
      setCodeSent(true);
    } catch (err) {
      setError(readError(err));
    } finally {
      setLoading(false);
    }
  };

  const continueToBusiness = () => {
    if (!/^\d{6}$/.test(code.trim())) return setError(t("Enter the 6-digit code"));
    goTo("business");
  };

  const continueToAccount = () => {
    const problem = validateBusiness();
    if (problem) return setError(problem);
    goTo("account");
  };

  const createAccount = async () => {
    const problem = validateContact() || validateBusiness() || validateAccount();
    if (problem) return setError(problem);
    if (!/^\d{6}$/.test(code.trim())) {
      goTo("verify");
      return setError(t("Enter the 6-digit code"));
    }
    try {
      setLoading(true);
      setError("");
      const session = await completeSignup({
        email: form.email.trim(),
        code: code.trim(),
        company_name: form.company_name.trim(),
        admin_name: form.admin_name.trim(),
        phone: form.phone.trim(),
        country: form.country,
        business_category: form.business_category,
        tax_number: form.tax_number.trim() || undefined,
        password: form.password,
        accept_terms: true,
      });
      // The server returns a signed-in session: go straight in, no second login.
      if (session?.token && session.account) {
        localStorage.setItem("token", session.token);
        localStorage.setItem("user", JSON.stringify(session.account));
        login(
          session.account.company_name,
          "admin",
          session.account.custom_roles || [],
          session.account.id,
          session.account.business_category || null,
          null,
          null,
        );
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/login", { replace: true, state: { signupEmail: form.email.trim() } });
      }
    } catch (err) {
      setError(readError(err));
    } finally {
      setLoading(false);
    }
  };

  const unavailable = optionsError || (options !== null && (!options.available || options.countries.length === 0));
  const stepIndex = STEPS.findIndex((s) => s.key === step);
  const errorBox = error && (
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
  );

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-slate-100 px-4 py-6">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl md:min-h-[600px] md:max-w-5xl md:flex-row">
        <AuthBrandPanel variant="signup" trialDays={options?.trial_days ?? 14} />

        <div className="flex flex-1 flex-col p-6 sm:p-8 lg:p-10">
          <p className="mb-5 text-xl font-black tracking-tight text-slate-900 md:hidden">PAYNTTAX</p>

          <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}
            className="mx-auto flex w-full max-w-md flex-1 flex-col">
            <h1 className="text-2xl font-bold text-slate-900">{t("Start your free trial")}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {options
                ? `${options.trial_days} ${t("days free, every module open. No card needed.")}`
                : t("Every module open during the trial. No card needed.")}
            </p>

            {/* step indicator */}
            {!unavailable && (
              <ol className="mt-5 mb-6 flex items-center gap-1.5 sm:gap-2" aria-label={t("Sign-up steps")}>
                {STEPS.map((s, i) => {
                  const done = i < stepIndex;
                  const current = i === stepIndex;
                  return (
                    <li key={s.key} className="flex flex-1 items-center gap-1 sm:gap-2 min-w-0" aria-current={current ? "step" : undefined}>
                      <span className={`flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        done ? "bg-green-600 text-white" : current ? "bg-blue-700 text-white" : "bg-slate-200 text-slate-500"}`}>
                        {done ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" /> : i + 1}
                      </span>
                      <span className={`truncate text-xs sm:text-sm ${current ? "font-semibold text-slate-900" : "text-slate-500"}`}>{t(s.label)}</span>
                      {i < STEPS.length - 1 && <span className={`h-px flex-1 min-w-2 ${done ? "bg-green-600" : "bg-slate-200"}`} />}
                    </li>
                  );
                })}
              </ol>
            )}

            {unavailable && (
              <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                {t("Sign-up is not available right now. Please contact us.")}
              </p>
            )}

            {/* STEP 1: VERIFY CONTACT */}
            {!unavailable && step === "verify" && (
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (codeSent) continueToBusiness(); else sendCode(); }}>
                {!codeSent ? (
                  <>
                    <div>
                      <label className={labelCls} htmlFor="su-country">{t("Country")}</label>
                      <select id="su-country" className={`${plainCls} mt-1`} value={form.country}
                        onChange={(e) => changeCountry(e.target.value)}>
                        {(options?.countries ?? []).map((c) => (
                          <option key={c.name} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="su-email">{t("Work email")}</label>
                      <div className="relative mt-1">
                        <Mail className={iconCls} size={18} />
                        <input id="su-email" type="email" className={inputCls} value={form.email} autoFocus
                          autoComplete="email" onChange={(e) => set("email", e.target.value)} />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="su-phone">{t("Mobile number")}</label>
                      <div className="relative mt-1">
                        <Phone className={iconCls} size={18} />
                        <input id="su-phone" type="tel" className={inputCls} value={form.phone} maxLength={20}
                          autoComplete="tel" onChange={(e) => set("phone", e.target.value)} />
                      </div>
                    </div>
                    {errorBox}
                    <button type="submit" disabled={loading || options === null} className={primaryBtn}>
                      {loading ? t("Sending code...") : t("Send verification code")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <>
                    {info && <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{info}</p>}
                    <p className="text-sm text-slate-600">
                      {t("Enter the 6-digit code sent to")} <span className="font-semibold">{form.email.trim()}</span>
                    </p>
                    <div className="relative">
                      <KeyRound className={iconCls} size={18} />
                      <input inputMode="numeric" maxLength={6} value={code} autoComplete="one-time-code" autoFocus
                        onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }}
                        placeholder={t("6-digit code")} className={`${inputCls} text-lg tracking-[0.4em]`} />
                    </div>
                    {errorBox}
                    <button type="submit" disabled={loading} className={primaryBtn}>
                      {t("Continue to Business Details")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="flex justify-between text-sm">
                      <button type="button" className="text-blue-600 hover:underline" disabled={loading}
                        onClick={() => { setCodeSent(false); setError(""); }}>
                        {t("Change email or phone")}
                      </button>
                      <button type="button" className="text-blue-600 hover:underline" disabled={loading} onClick={sendCode}>
                        {t("Resend code")}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {/* STEP 2: BUSINESS DETAILS */}
            {!unavailable && step === "business" && (
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); continueToAccount(); }}>
                <div>
                  <label className={labelCls} htmlFor="su-company">{t("Company name")}</label>
                  <div className="relative mt-1">
                    <Building2 className={iconCls} size={18} />
                    <input id="su-company" className={inputCls} value={form.company_name} maxLength={120} autoFocus
                      autoComplete="organization" onChange={(e) => set("company_name", e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className={labelCls} htmlFor="su-category">{t("Business type")}</label>
                  <select id="su-category" className={`${plainCls} mt-1`} value={form.business_category}
                    onChange={(e) => set("business_category", e.target.value)}>
                    <option value="">{t("Select")}</option>
                    {categories.map((c) => (
                      <option key={c.value} value={c.value}>{t(c.label)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="su-tax">
                    {form.country === "India" ? t("GSTIN (optional)") : t("TRN / VAT number (optional)")}
                  </label>
                  <input id="su-tax" className={`${plainCls} mt-1`} value={form.tax_number} maxLength={40}
                    onChange={(e) => set("tax_number", e.target.value)} />
                  <p className="mt-1 text-xs text-slate-500">{t("Printed on your invoices. You can add it later.")}</p>
                </div>
                {errorBox}
                <div className="flex gap-3">
                  <button type="button" onClick={() => goTo("verify")}
                    className="flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t("Back")}
                  </button>
                  <button type="submit" className={primaryBtn}>
                    {t("Continue to Account")} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: ACCOUNT & PASSWORD */}
            {!unavailable && step === "account" && (
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); createAccount(); }}>
                <div>
                  <label className={labelCls} htmlFor="su-name">{t("Your name")}</label>
                  <div className="relative mt-1">
                    <User className={iconCls} size={18} />
                    <input id="su-name" className={inputCls} value={form.admin_name} maxLength={120} autoFocus
                      autoComplete="name" onChange={(e) => set("admin_name", e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelCls} htmlFor="su-password">{t("Password")}</label>
                    <div className="relative mt-1">
                      <Lock className={iconCls} size={18} />
                      <input id="su-password" type={showPassword ? "text" : "password"} className={`${inputCls} pe-10`}
                        value={form.password} autoComplete="new-password" onChange={(e) => set("password", e.target.value)} />
                      <button type="button" className="absolute end-3 top-3 text-slate-400 hover:text-slate-600"
                        aria-label={showPassword ? t("Hide password") : t("Show password")}
                        onClick={() => setShowPassword((v) => !v)}>
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="su-confirm">{t("Confirm password")}</label>
                    <div className="relative mt-1">
                      <Lock className={iconCls} size={18} />
                      <input id="su-confirm" type={showPassword ? "text" : "password"} className={inputCls}
                        value={form.confirm} autoComplete="new-password" onChange={(e) => set("confirm", e.target.value)} />
                    </div>
                  </div>
                </div>
                <p className="-mt-2 text-xs text-slate-500">{t("At least 8 characters.")}</p>
                <label className="flex items-start gap-2 text-sm text-slate-600">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-700" checked={acceptTerms}
                    onChange={(e) => { setAcceptTerms(e.target.checked); setError(""); }} />
                  <span>
                    {t("I agree to the")}{" "}
                    <a href={`${WEBSITE_URL}/terms`} target="_blank" rel="noopener noreferrer"
                      className="font-semibold text-blue-600 hover:underline">{t("Terms of Service")}</a>{" "}
                    {t("and")}{" "}
                    <a href={`${WEBSITE_URL}/privacy`} target="_blank" rel="noopener noreferrer"
                      className="font-semibold text-blue-600 hover:underline">{t("Privacy Policy")}</a>
                  </span>
                </label>
                {errorBox}
                <div className="flex gap-3">
                  <button type="button" disabled={loading} onClick={() => goTo("business")}
                    className="flex items-center gap-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t("Back")}
                  </button>
                  <button type="submit" disabled={loading} className={primaryBtn}>
                    {loading ? t("Creating your account...") : t("Start free trial")}
                  </button>
                </div>
              </form>
            )}

            <p className="mt-auto pt-6 text-center text-sm text-slate-600">
              {t("Already have an account?")}{" "}
              <button type="button" onClick={() => navigate("/")} className="font-semibold text-blue-600 hover:underline">
                {t("Log in")}
              </button>
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Signup;
