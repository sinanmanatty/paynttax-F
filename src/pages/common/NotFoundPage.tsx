import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";

// An address that matches no screen showed a blank page (2026-12-26). It now says so and offers the way back.
export default function NotFoundPage() {
  const location = useLocation();
  const role = useAuthStore((state) => state.role);
  const home = !role ? "/" : role === "admin" || role === "user" ? "/dashboard" : "/superAdmin";
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          There is no screen at <span className="font-mono text-slate-800">{location.pathname}</span>.
        </p>
        <Link
          to={home}
          className="mt-5 inline-block rounded-md bg-[#0146AD] px-4 py-2 text-sm font-medium text-white hover:bg-[#013a8f]"
        >
          {role ? "Go to dashboard" : "Go to sign in"}
        </Link>
      </div>
    </main>
  );
}
