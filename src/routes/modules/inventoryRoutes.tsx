import { Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import AddProductPage from "../../pages/inventory/AddProductPage";
import StockPage from "../../pages/inventory/StockPage";
import InventoryUnitsPage from "../../pages/inventory/InventoryUnitsPage";
import InventoryUnitTransfersPage from "../../pages/inventory/InventoryUnitTransfersPage";
import StockTransfersPage from "../../pages/inventory/StockTransfersPage";
import PurchasePage from "../../pages/inventory/PurchasePage";
import PurchaseReturnPage from "../../pages/inventory/PurchaseReturn";
import StockAdjustmentPage from "../../pages/inventory/StockAdjustmentPage";
// @ts-expect-error UOM v3 governance page is authored in JavaScript (like the product unit configurator).
import UomGovernancePage from "../../pages/inventory/UomGovernancePage";
import PurchaseOrderPage from "../../pages/inventory/PurchaseOrderPage";
import DebitNotePage from "../../pages/inventory/DebitNotePage";

export const inventoryRoutes = (
  <>
      {/* ====================================================== */}
      {/* INVENTORY */}
      {/* ====================================================== */}

      <Route
        path="/inventory/add-product"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="ITEM">
            <AddProductPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/stock"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="STOCK">
            <StockPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/purchase"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="PURCHASE"
          >
            <PurchasePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/purchase-return"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="PURCHASE_RETURN"
          >
            <PurchaseReturnPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/units-pricing"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            anyPermission={["INVENTORY", "PRICE_LIST", "PRICE_OVERRIDE_APPROVE", "SALES_RETURN"]}
          >
            <UomGovernancePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/stock-adjustment"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="STOCK_ADJUSTMENT"
          >
            <StockAdjustmentPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/purchase-order"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="PURCHASE_ORDER"
          >
            <PurchaseOrderPage />
          </ProtectedRoute>
        }
      />

      {/* Old Purchase tab link — one Purchase Report now, under Report */}
      <Route
        path="/inventory/purchase-report"
        element={<Navigate to="/report/purchase-report" replace />}
      />

      <Route
        path="/inventory/units"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="STOCK" requiresCategory={["HYPERMARKET"]}>
            <InventoryUnitsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/stock-transfers"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="STOCK" requiresCategory={["SUPERMARKET"]}>
            <StockTransfersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/unit-transfers"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="STOCK" requiresCategory={["HYPERMARKET"]}>
            <InventoryUnitTransfersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/inventory/debit-note"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="DEBIT_NOTE"
          >
            <DebitNotePage />
          </ProtectedRoute>
        }
      />
  </>
);
