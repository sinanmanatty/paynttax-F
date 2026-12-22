import { Navigate, Route } from "react-router-dom";
import Login from "../../pages/login";
import ForgotPassword from "../../pages/ForgotPassword";
import Signup from "../../pages/Signup";

export const authRoutes = (
  <>
      {/* ====================================================== */}
      {/* LOGIN */}
      {/* ====================================================== */}

      <Route path="/" element={<Login />} />
      {/* The marketing site links here. Same page as "/". */}
      <Route path="/login" element={<Login />} />
      {/* Old platform sign-in address: there is one sign-in page for every account type. */}
      <Route path="/platform/login" element={<Navigate to="/login" replace />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/signup" element={<Signup />} />
  </>
);
