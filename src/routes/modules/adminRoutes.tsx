import { Route } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import UsersPage from "../../pages/creation/UserPage";
import UserDetailPage from "../../pages/creation/UserDetailPage";

export const adminRoutes = (
  <>
      {/* ====================================================== */}
      {/* ADMIN */}
      {/* ====================================================== */}

      <Route
        path="/creation/users"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "administrator"]}
            permission="USERS"
          >
            <UsersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/users/:userId"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "administrator"]}
            permission="USERS"
          >
            <UserDetailPage />
          </ProtectedRoute>
        }
      />
  </>
);
