import { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { KeyRound, Lock, Mail } from "lucide-react";
import { useLanguage } from "../i18n";
import { confirmPasswordReset, requestPasswordReset } from "../services/authService";

type Step = "email" | "code" | "done";

const MIN_PASSWORD = 8;

const inputCls =
  "w-full ps-10 pe-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none";

const ForgotPassword = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const readError = (err: unknown) => {
    if (axios.isAxiosError(err)) {
      if (!err.response) return t("Cannot connect to server. Check your connection and try again.");
      if (err.response.status === 429) return t("Too many attempts. Try again later.");
      const detail = (err.response.data as { detail?: unknown })?.detail;
      if (typeof detail === "string") return t(detail);
    }
    return t("Something went wrong. Try again.");
  };

  const sendCode = async () => {
    setError("");
    if (!email.trim()) {
      setError(t("Email required"));
      return;
    }
    try {
      setLoading(true);
      const res = await requestPasswordReset(email.trim());
      setInfo(t(res.message));
      setStep("code");
    } catch (err) {
      setError(readError(err));
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async () => {
    setError("");
    if (!/^\d{6}$/.test(code.trim())) {
      setError(t("Enter the 6-digit code"));
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(t("Password must be at least 8 characters"));
      return;
    }
    if (password !== confirm) {
      setError(t("Passwords do not match"));
      return;
    }
    try {
      setLoading(true);
      await confirmPasswordReset(email.trim(), code.trim(), password);
      setStep("done");
    } catch (err) {
      setError(readError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 border-t-4 border-t-blue-700 bg-white p-6 shadow-lg">
        <h2 className="mb-1 text-xl font-bold text-slate-900">{t("Reset your password")}</h2>
        <p className="mb-5 text-sm text-slate-500">
          {t("For company admin accounts. Staff users: ask your company admin.")}
        </p>

        {step === "email" && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              sendCode();
            }}
          >
            <label className="text-xs font-semibold uppercase text-slate-700">{t("Email")}</label>
            <div className="relative">
              <Mail className="absolute start-3 top-3 text-slate-400" size={18} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("Email")}
                className={inputCls}
                autoComplete="email"
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-700 py-3 font-semibold text-white disabled:opacity-60"
            >
              {loading ? t("Sending...") : t("Send reset code")}
            </button>
          </form>
        )}

        {step === "code" && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              resetPassword();
            }}
          >
            {info && <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{info}</p>}
            <div className="relative">
              <KeyRound className="absolute start-3 top-3 text-slate-400" size={18} />
              <input
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder={t("6-digit code")}
                className={inputCls}
                autoComplete="one-time-code"
              />
            </div>
            <div className="relative">
              <Lock className="absolute start-3 top-3 text-slate-400" size={18} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("New password")}
                className={inputCls}
                autoComplete="new-password"
              />
            </div>
            <div className="relative">
              <Lock className="absolute start-3 top-3 text-slate-400" size={18} />
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder={t("Confirm new password")}
                className={inputCls}
                autoComplete="new-password"
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-700 py-3 font-semibold text-white disabled:opacity-60"
            >
              {loading ? t("Saving...") : t("Set new password")}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setError("");
              }}
              className="w-full text-sm text-blue-600 hover:underline"
            >
              {t("Send a new code")}
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="space-y-4">
            <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
              {t("Password updated. Log in with your new password.")}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-5 w-full text-sm text-slate-600 hover:underline"
        >
          {t("Back to login")}
        </button>
      </div>
    </div>
  );
};

export default ForgotPassword;
