import { Route } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import Dashboard from "../../pages/dashboards/Dashboard";

export const dashboardRoutes = (
  <>
      {/* ====================================================== */}
      {/* DASHBOARD */}
      {/* ====================================================== */}

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin", "superAdmin", "administrator"]}
          >
            <Dashboard />
          </ProtectedRoute>
        }
      />
  </>
);
