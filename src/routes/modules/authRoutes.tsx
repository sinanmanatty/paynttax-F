import { Route } from "react-router-dom";
import Login from "../../pages/login";
import PlatformLogin from "../../pages/PlatformLogin";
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
      {/* Platform owner (Administrator / Super Admin) sign-in. Not linked publicly. */}
      <Route path="/platform/login" element={<PlatformLogin />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/signup" element={<Signup />} />
  </>
);
