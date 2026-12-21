import { Route, Navigate, useParams } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import LaundryPosPage from "../../pages/laundry/LaundryPosPage";
import { LAUNDRY_ORDER_VIEW } from "../../config/laundrySidebar";
import LaundryMastersPage from "../../pages/laundry/LaundryMastersPage";
import LaundrySettingsPage from "../../pages/laundry/LaundrySettingsPage";
import LaundryReportsPage from "../../pages/laundry/LaundryReportsPage";
import LaundryOffersPage from "../../pages/laundry/LaundryOffersPage";
import LaundrySetupGate from "../../pages/laundry/LaundrySetupGate";
import KDSPage from "../../pages/kds/KDSPage";
import WaiterTableGrid from "../../pages/waiter/WaiterTableGrid";
import WaiterOrderScreen from "../../pages/waiter/WaiterOrderScreen";

// Old order links (/laundry/orders/:id) open that order in the POS Orders view.
function LaundryOrderRedirect() {
  const { id } = useParams();
  return <Navigate to={`/laundry/new?view=orders&tab=all&order=${id ?? ""}`} replace />;
}

export const laundryKitchenRoutes = (
  <>
      {/* ====================================================== */}
      {/* LAUNDRY (Laundry & Dry Cleaning, Phase 1): LAUNDRY companies only */}
      {/* ====================================================== */}
      <Route path="/laundry/new" element={<ProtectedRoute allowedRoles={["user", "admin"]} anyPermission={LAUNDRY_ORDER_VIEW} requiresCategory={["LAUNDRY"]}><LaundrySetupGate><LaundryPosPage /></LaundrySetupGate></ProtectedRoute>} />
      {/* The old Orders, Processing, Handover, Billing and Pickup & Delivery pages are now the POS Orders view. */}
      <Route path="/laundry/orders" element={<Navigate to="/laundry/new?view=orders&tab=all" replace />} />
      <Route path="/laundry/orders/:id" element={<LaundryOrderRedirect />} />
      <Route path="/laundry/processing" element={<Navigate to="/laundry/new?view=orders&tab=process" replace />} />
      <Route path="/laundry/handover" element={<Navigate to="/laundry/new?view=orders&tab=ready" replace />} />
      <Route path="/laundry/billing" element={<Navigate to="/laundry/new?view=orders&tab=ready" replace />} />
      <Route path="/laundry/delivery" element={<Navigate to="/laundry/new?view=orders&tab=out" replace />} />
      <Route path="/laundry/offers" element={<ProtectedRoute allowedRoles={["user", "admin"]} permission="LAUNDRY_MASTERS" requiresCategory={["LAUNDRY"]}><LaundrySetupGate><LaundryOffersPage /></LaundrySetupGate></ProtectedRoute>} />
      <Route path="/laundry/masters/:tab" element={<ProtectedRoute allowedRoles={["user", "admin"]} permission="LAUNDRY_MASTERS" requiresCategory={["LAUNDRY"]}><LaundrySetupGate><LaundryMastersPage /></LaundrySetupGate></ProtectedRoute>} />
      <Route path="/laundry/settings" element={<ProtectedRoute allowedRoles={["user", "admin"]} permission="LAUNDRY_SETTINGS" requiresCategory={["LAUNDRY"]}><LaundrySetupGate><LaundrySettingsPage /></LaundrySetupGate></ProtectedRoute>} />
      <Route path="/laundry/reports" element={<ProtectedRoute allowedRoles={["user", "admin"]} permission="LAUNDRY_REPORT" requiresCategory={["LAUNDRY"]}><LaundrySetupGate><LaundryReportsPage /></LaundrySetupGate></ProtectedRoute>} />

      {/* Kitchen Display Screen -- kitchen_staff is force-redirected here
          by ProtectedRoute from every other route (see
          src/routes/ProtectedRoute.tsx), so this is the only screen that
          account type ever actually lands on. */}
      <Route
        path="/kds"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KDS_SCREEN">
            <KDSPage />
          </ProtectedRoute>
        }
      />

      {/* Captain / Waiter mobile view -- waiter is hard-locked to these two
          routes by ProtectedRoute (see src/routes/ProtectedRoute.tsx),
          mirroring the kitchen_staff -> /kds lock above. */}
      <Route
        path="/waiter"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="WAITER_SCREEN">
            <WaiterTableGrid />
          </ProtectedRoute>
        }
      />

      <Route
        path="/waiter/order"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="WAITER_SCREEN">
            <WaiterOrderScreen />
          </ProtectedRoute>
        }
      />
  </>
);
