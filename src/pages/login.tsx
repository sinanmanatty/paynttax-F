import { useState } from "react";
import { useAuthStore } from "../store/authStore";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import {
  administratorLogin,
  superAdminLogin,
  adminLogin,
  userLogin,
} from "../services/authService";

const Login = () => {
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async () => {

    setError("");

    if (!email.trim()) {

      setError("Email or Username required");

      return;
    }

    if (!password.trim()) {

      setError("Password required");

      return;
    }

    try {

      setLoading(true);

      try {

        const data = await administratorLogin(
          email,
          password
        );

        localStorage.setItem(
          "token",
          data.access_token
        );

        localStorage.setItem(
          "user",
          JSON.stringify(data.administrator)
        );

        login(
          data.administrator.full_name,
          "administrator",
          ["ALL"]
        );

        navigate("/dashboard");

        return;

      } catch { }

      try {

        const data = await superAdminLogin(
          email,
          password
        );

        localStorage.setItem(
          "token",
          data.access_token
        );

        localStorage.setItem(
          "user",
          JSON.stringify(data.super_admin)
        );

        login(
          data.super_admin.full_name,
          "superAdmin",
          ["ALL"]
        );

        navigate("/dashboard");

        return;

      } catch (err: any) {

        const message =
          err?.response?.data?.detail;

        if (
          message === "Account Disabled"
        ) {

          setError(message);

          return;
        }
      }

      try {

        const data = await adminLogin(
          email,
          password
        );

        localStorage.setItem(
          "token",
          data.token
        );

        localStorage.setItem(
          "user",
          JSON.stringify(data.data)
        );

        login(
          data.data.company_name,
          "admin",
          data.data.custom_roles || []
        );

        navigate("/dashboard");

        return;

      } catch (err: any) {

        const message =
          err?.response?.data?.detail;

        if (
          message === "Admin Not Approved"
        ) {

          setError(message);

          return;
        }
      }
      try {

        const data = await userLogin(

          email,

          password

        );

        localStorage.setItem(
          "token",
          data.token
        );

        localStorage.setItem(
          "user",
          JSON.stringify(data.user)
        );

        login(
          data.user.username,
          "user",
          data.user.permissions || []
        );

        navigate("/dashboard");

        return;

      } catch (err: any) {

        const message =
          err?.response?.data?.detail;

        if (
          message === "User Suspended"
        ) {

          setError(message);

          return;
        }
      }

      setError(
        "Invalid credentials"
      );

    } catch (error) {

      console.log(error);

      setError(
        "Login failed"
      );

    } finally {

      setLoading(false);
    }
  };

  return (
    <div className="h-screen flex items-center justify-center bg-white">

      {/* MAIN CONTAINER */}
      <div className="w-[900px] h-[500px] bg-white shadow-2xl rounded-xl overflow-hidden flex">

        {/* LEFT BLUE */}
        <div className="w-1/2 bg-linear-to-br from-blue-700 to-blue-900 text-white flex flex-col justify-center items-center p-8">

          <div className="bg-white/20 p-6 rounded-xl w-64 mb-6">
            <div className="h-12 bg-white/30 rounded mb-4"></div>
            <div className="h-3 bg-white/30 rounded mb-2"></div>
            <div className="h-3 bg-white/30 rounded"></div>
          </div>

          <h2 className="text-lg font-semibold mb-2">
            Enterprise Unified Access
          </h2>

          <p className="text-sm opacity-80 text-center">
            Access all modules through a single secure portal.
            Our system automatically redirects you to your dashboard.
          </p>
        </div>

        {/* RIGHT SIDE */}
        <div className="flex-1 flex flex-col p-5 relative">

          {/* LOGO */}
          <div className="flex justify-end mb-3">
            <span className="text-2xl font-black tracking-tight text-slate-900">
              PAYNTTAX
            </span>
          </div>

          {/* LOGIN CARD */}
          <div className="flex-1 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full max-w-md  bg-white rounded-2xl shadow-xl border border-slate-100 p-4"
            >
              <div className="mb-3">
                <h2 className="text-2xl font-bold text-slate-900 mb-1">
                  Sign In to PAYNTTAX
                </h2>
                <p className="text-slate-500 text-sm">
                  Secure access for all user roles and administrative functions.
                </p>
              </div>

              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleLogin();
                }}
              >
                {/* EMAIL */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 uppercase">
                    Email / Username
                  </label>

                  <div className="relative mt-2">
                    <Mail className="absolute left-3 top-3 text-slate-400" size={18} />

                    <input
                      type="text"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError("");
                      }}
                      placeholder="Email or Username"
                      className={`w-full pl-10 pr-4 py-3 bg-slate-50 border rounded-lg focus:ring-2 outline-none ${error
                        ? "border-red-500 focus:ring-red-500"
                        : "border-slate-200 focus:ring-blue-500"
                        }`}
                    />
                  </div>
                </div>

                {/* PASSWORD */}
                <div>
                  <div className="flex justify-between">
                    <label className="text-xs font-semibold text-slate-700 uppercase">
                      Password
                    </label>
                    <span className="text-xs text-blue-600 cursor-pointer">
                      Forgot?
                    </span>
                  </div>

                  <div className="relative mt-2">
                    <Lock className="absolute left-3 top-3 text-slate-400" size={18} />

                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError("");
                      }}
                      placeholder="••••••••"
                      className={`w-full pl-10 pr-10 py-3 bg-slate-50 border rounded-lg focus:ring-2 outline-none ${error
                        ? "border-red-500 focus:ring-red-500"
                        : "border-slate-200 focus:ring-blue-500"
                        }`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400"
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
                <div className="flex items-center">
                  <input type="checkbox" className="mr-2" />
                  <span className="text-sm text-slate-600">
                    Keep me logged in for 30 days
                  </span>
                </div>

                {/* BUTTON */}
                <button
                  type="submit"
                  className="w-full bg-blue-700 text-white py-3 rounded-lg"
                >
                  {loading ? "Signing in..." : "Login to Dashboard"}
                </button>
              </form>
            </motion.div>
          </div>

          {/* FOOTER */}
          <div className="mt-auto text-center text-xs text-slate-400">
            Powered by PAYNTTEK
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;