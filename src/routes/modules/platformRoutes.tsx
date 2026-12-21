import { Route } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import CompanyPage from "../../pages/superAdmin/AdminPage";
import AdminDetailPage from "../../pages/superAdmin/AdminDetailPage";
import PlatformAuditPage from "../../pages/administrator/PlatformAuditPage";
import SA_reportPage from "../../pages/superAdmin/ReportsPage";
import SuperAdminPage from "../../pages/administrator/SuperAdminPage";
import A_reportPage from "../../pages/administrator/ReportsPage";
import PlansPage from "../../pages/administrator/PlansPage";
import PlanRequestsPage from "../../pages/administrator/PlanRequestsPage";
import A_SettingsPage from "../../pages/administrator/SettingsPage";
import SA_SettingsPage from "../../pages/superAdmin/SettingsPage";
import AdminRequestsPage from "../../pages/administrator/AdminRequestsPage";

export const platformRoutes = (
  <>
      {/* ====================================================== */}
      {/* SUPER ADMIN*/}
      {/* ====================================================== */}

      <Route
        path="/companies"
        element={
          <ProtectedRoute allowedRoles={["superAdmin"]}>
            <CompanyPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/platform-audit"
        element={
          <ProtectedRoute allowedRoles={["superAdmin", "administrator"]}>
            <PlatformAuditPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/companies/:adminId"
        element={
          <ProtectedRoute allowedRoles={["superAdmin", "administrator"]}>
            <AdminDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports"
        element={
          <ProtectedRoute allowedRoles={["superAdmin"]}>
            <SA_reportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/SA_SettingsPage"
        element={
          <ProtectedRoute allowedRoles={["superAdmin"]}>
            <SA_SettingsPage />
          </ProtectedRoute>
        }
      />

      {/* ====================================================== */}
      {/* SUPER ADMIN */}
      {/* ====================================================== */}

      <Route
        path="/superAdmin"
        element={
          <ProtectedRoute allowedRoles={["administrator"]}>
            <SuperAdminPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/A_reports"
        element={
          <ProtectedRoute allowedRoles={["administrator"]}>
            <A_reportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/plan-requests"
        element={
          <ProtectedRoute allowedRoles={["administrator", "superAdmin"]}>
            <PlanRequestsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/A_plans"
        element={
          <ProtectedRoute allowedRoles={["administrator"]}>
            <PlansPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/adminRequests"
        element={
          <ProtectedRoute allowedRoles={["administrator"]}>
            <AdminRequestsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/A_SettingsPage"
        element={
          <ProtectedRoute allowedRoles={["administrator"]}>
            <A_SettingsPage />
          </ProtectedRoute>
        }
      />
  </>
);
