import { Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import CustomerPage from "../../pages/creation/CustomerPage";
import BranchPage from "../../pages/creation/BranchPage";
import WarehousePage from "../../pages/creation/WarehousePage";
import SupplierPage from "../../pages/creation/SupplierPage";
import BarcodeSeriesPage from "../../pages/creation/BarcodeSeriesPage";
import UnitsCategoriesPage from "../../pages/creation/UnitsCategoriesPage";
import TaxTaxModelsPage from "../../pages/creation/TaxTaxModelsPage";
import StockAdjustmentTypePage from "../../pages/creation/StockAdjustmentTypePage";
import LedgerPage from "../../pages/creation/LedgerPage";
import TaxDetailsPage from "../../pages/creation/TaxDetailsPage";
import OffersCombosPage from "../../pages/creation/OffersCombosPage";
import OfferCampaignDetailsPage from "../../pages/creation/OfferCampaignDetailsPage";
import BankPage from "../../pages/creation/BankPage";
import PaymentModePage from "../../pages/creation/PaymentModePage";
import EmployeePage from "../../pages/creation/EmployeePage";
import VehiclePage from "../../pages/creation/VehiclePage";
import StockLocationPage from "../../pages/creation/StockLocationPage";
import CounterPage from "../../pages/creation/CounterPage";
import DepartmentsPage from "../../pages/creation/DepartmentPage";
import AccountGroupsPage from "../../pages/creation/AccountGroupPage";

export const creationRoutes = (
  <>
      {/* ====================================================== */}
      {/* CREATION */}
      {/* ====================================================== */}

      <Route
        path="/creation/combo-builder"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="BUNDLE">
            <Navigate to="/creation/offers-combos?tab=combos" replace />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/offers-combos"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="OFFERS_COMBOS">
            <OffersCombosPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/customer"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="CUSTOMER"
          >
            <CustomerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/branch"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="BRANCH">
            <BranchPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/warehouse"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <WarehousePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/supplier"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SUPPLIER"
          >
            <SupplierPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/units-categories"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="UNITS_CATEGORIES"
          >
            <UnitsCategoriesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/unit"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="UNIT">
            <Navigate to="/creation/units-categories?tab=units" replace />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/barcode-series"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="BARCODE_SERIES"
          >
            <BarcodeSeriesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/category"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="CATEGORY"
          >
            <Navigate to="/creation/units-categories" replace />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/stock-adjustment-type"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="STOCK_ADJUSTMENT_TYPE"
          >
            <StockAdjustmentTypePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/ledger"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="LEDGER">
            <LedgerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/tax-tax-models"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="TAX_MASTER">
            <TaxTaxModelsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/tax-model"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="TAX_MASTER">
            <Navigate to="/creation/tax-tax-models" replace />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/tax"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="TAX_MASTER">
            <Navigate to="/creation/tax-tax-models?tab=tax" replace />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/tax/:taxId"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="TAX_MASTER">
            <TaxDetailsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/offers"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="OFFER">
            <Navigate to="/creation/offers-combos" replace />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/offers/:campaignId"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="OFFER">
            <OfferCampaignDetailsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/bank"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="BANK">
            <BankPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/payment-mode"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="BANK">
            <PaymentModePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/employee"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="EMPLOYEE"
          >
            <EmployeePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/vehicle"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="VEHICLE">
            <VehiclePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/stock-location"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="STOCK_LOCATION"
          >
            <StockLocationPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/counter"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="COUNTRIES"
          >
            <CounterPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/departments"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="DEPARTMENTS"
          >
            <DepartmentsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/creation/account-groups"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="ACCOUNT_GROUPS"
          >
            <AccountGroupsPage />
          </ProtectedRoute>
        }
      />
  </>
);
