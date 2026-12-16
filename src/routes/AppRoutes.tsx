// src/routes/AppRoutes.tsx

import { Routes, Route, Navigate, useParams } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";

// Old /billing/kot/:kotId bookmarks — Navigate's `to` can't interpolate a
// route param directly, so read it via useParams and build the real target.
function KotDetailRedirect() {
  const { kotId } = useParams();
  return <Navigate to={`/kot/${kotId}`} replace />;
}

// ======================================================
// AUTH
// ======================================================

import Login from "../pages/login";
import PlatformLogin from "../pages/PlatformLogin";
import ForgotPassword from "../pages/ForgotPassword";
import Signup from "../pages/Signup";

// ======================================================
// DASHBOARD
// ======================================================

import Dashboard from "../pages/dashboards/Dashboard";
import LaundryPosPage from "../pages/laundry/LaundryPosPage";
import { LAUNDRY_ORDER_VIEW } from "../config/laundrySidebar";
import LaundryMastersPage from "../pages/laundry/LaundryMastersPage";
import LaundrySettingsPage from "../pages/laundry/LaundrySettingsPage";
import LaundryReportsPage from "../pages/laundry/LaundryReportsPage";
import LaundryOffersPage from "../pages/laundry/LaundryOffersPage";
import LaundrySetupGate from "../pages/laundry/LaundrySetupGate";
import KDSPage from "../pages/kds/KDSPage";
import WaiterTableGrid from "../pages/waiter/WaiterTableGrid";
import WaiterOrderScreen from "../pages/waiter/WaiterOrderScreen";

// ======================================================
// BILLING
// ======================================================

import POSEntry from "../pages/billing/POSEntry";
import BillingPage from "../pages/billing/billingPage";
import ServiceInvoicePage from "../pages/billing/ServiceInvoicePage";
import TransactionHistoryPage from "../pages/billing/TransactionHistoryPage";
import SalesReturnPage from "../pages/billing/salesReturnPage";
import QuotationPage from "../pages/billing/QuotationPage";
import SalesOrderPage from "../pages/billing/SalesOrderPage";
import DeliveryNotePage from "../pages/billing/DeliveryNotePage";
import ProformaInvoicePage from "../pages/billing/ProformaInvoicePage";
import LedgerFundPage from "../pages/billing/LedgerFundPage";
import CreditNotePage from "../pages/billing/CreditNotePage";

import KotDetailPage from "../pages/billing/kot-masters/KotDetailPage";

import FloorPage from "../pages/billing/kot-masters/FloorPage";
import SectionPage from "../pages/billing/kot-masters/SectionPage";
import TablePage from "../pages/billing/kot-masters/TablePage";
import KitchenPage from "../pages/billing/kot-masters/KitchenPage";
import OrderTypePage from "../pages/billing/kot-masters/OrderTypePage";
import PreparationMessagePage from "../pages/billing/kot-masters/PreparationMessagePage";
import RestaurantMenuConfigPage from "../pages/billing/kot-masters/RestaurantMenuConfigPage";

// ======================================================
// LEDGER
// ======================================================

import LedgerTransactionsPage from "../components/pages/Ledger/LedgerTransactionsPage";
import LedgerFundReport from "../components/pages/Ledger/LedgerFundReportPage";
import LedgerFundVoucher from "../components/pages/Ledger/LedgerVoucherPage";

// ======================================================
// ACCOUNTING
// ======================================================

import PaymentPage from "../pages/accounting/PaymentPage";
import ReceiptPage from "../pages/accounting/ReceiptPage";
import JournalPage from "../pages/accounting/JournalPage";
import PettyCashPage from "../pages/accounting/PettyCashPage";
import BankReconciliationPage from "../pages/accounting/BankReconciliationPage";
import ContraVoucherPage from "../pages/accounting/ContraVoucherPage";

// ======================================================
// INVENTORY
// ======================================================

import AddProductPage from "../pages/inventory/AddProductPage";
import StockPage from "../pages/inventory/StockPage";
import InventoryUnitsPage from "../pages/inventory/InventoryUnitsPage";
import InventoryUnitTransfersPage from "../pages/inventory/InventoryUnitTransfersPage";
import PurchasePage from "../pages/inventory/PurchasePage";
import PurchaseReturnPage from "../pages/inventory/PurchaseReturn";
import StockAdjustmentPage from "../pages/inventory/StockAdjustmentPage";
// @ts-expect-error UOM v3 governance page is authored in JavaScript (like the product unit configurator).
import UomGovernancePage from "../pages/inventory/UomGovernancePage";
import PurchaseOrderPage from "../pages/inventory/PurchaseOrderPage";
import DebitNotePage from "../pages/inventory/DebitNotePage";

// ======================================================
// CREATION
// ======================================================
import UsersPage from "../pages/creation/UserPage";
import UserDetailPage from "../pages/creation/UserDetailPage";
import CustomerPage from "../pages/creation/CustomerPage";
import BranchPage from "../pages/creation/BranchPage";
// @ts-ignore Existing Vite application also supports JavaScript pages.
import WarehousePage from "../pages/creation/WarehousePage";
import SupplierPage from "../pages/creation/SupplierPage";
import BarcodeSeriesPage from "../pages/creation/BarcodeSeriesPage";
import UnitsCategoriesPage from "../pages/creation/UnitsCategoriesPage";
import TaxTaxModelsPage from "../pages/creation/TaxTaxModelsPage";
import StockAdjustmentTypePage from "../pages/creation/StockAdjustmentTypePage";
import LedgerPage from "../pages/creation/LedgerPage";
import TaxDetailsPage from "../pages/creation/TaxDetailsPage";
import OffersCombosPage from "../pages/creation/OffersCombosPage";
import OfferCampaignDetailsPage from "../pages/creation/OfferCampaignDetailsPage";
import BankPage from "../pages/creation/BankPage";
import PaymentModePage from "../pages/creation/PaymentModePage";
import EmployeePage from "../pages/creation/EmployeePage";
import VehiclePage from "../pages/creation/VehiclePage";
import StockLocationPage from "../pages/creation/StockLocationPage";
import CounterPage from "../pages/creation/CounterPage";
import DepartmentsPage from "../pages/creation/DepartmentPage";
import AccountGroupsPage from "../pages/creation/AccountGroupPage";

// ======================================================
// REPORTS
// ======================================================

import PurchaseReportPage from "../pages/reports/PurchaseReport";
import PurchaseReturnReportPage from "../pages/reports/PurchaseReturnReportPage";
import SalesReportPage from "../pages/reports/SalesReportPage";
import OffersReportPage from "../pages/reports/OffersReportPage";
import ServiceReportPage from "../pages/reports/ServiceReportPage";
import SalesReturnReportPage from "../pages/reports/SalesReturnReportPage";
import StockReportPage from "../pages/reports/StockReportPage";
import OpeningStockReportPage from "../pages/reports/OpeningStockReportPage";
import StockAdjustmentReportPage from "../pages/reports/StockAdjustmentReportPage";
import ItemExpiryReportPage from "../pages/reports/ItemExpiryReportPage";
import TaxSummaryReportPage from "../pages/reports/TaxSummaryReportPage";
import OutputTaxReportPage from "../pages/reports/OutputTaxReportPage";
import InputTaxReportPage from "../pages/reports/InputTaxReportPage";
import LedgerReportPage from "../pages/reports/LedgerReportPage";
import UserActivityReportPage from "../pages/reports/UserActivityReportPage";
import AuditReportPage from "../pages/reports/AuditReportPage";
import BranchReportPage from "../pages/reports/BranchReportPage";
import BankBookReportPage from "../pages/reports/BankBookReportPage";
import ChequeRegisterReportPage from "../pages/reports/ChequeRegisterReportPage";
import CashBookReportPage from "../pages/reports/CashBookReportPage";
import DayBookReportPage from "../pages/reports/DayBookReportPage";
import PdcReportPage from "../pages/reports/PdcReportPage";
import BalanceSheetReportPage from "../pages/reports/BalanceSheetReportPage";
import TrialBalanceReportPage from "../pages/reports/TrialBalanceReportPage";
import ProfitLossReportPage from "../pages/reports/ProfitLossReportPage";
import KotReportPage from "../pages/reports/KotReportPage";
import AccountingVoucherReportPage from "../pages/reports/AccountingVoucherReportPage";
import NoteVoucherReportPage from "../pages/reports/NoteVoucherReportPage";


// ======================================================
// SETTINGS
// ======================================================

import GeneralSettingsPage from "../pages/settings/GeneralSettingsPage";
import PlanBillingPage from "../pages/settings/BillingPage";
import DashboardShortcutsPage from "../pages/settings/DashboardShortcutsPage";

// ======================================================
// SUPER ADMIN
// ======================================================

import CompanyPage from "../pages/superAdmin/AdminPage";
import AdminDetailPage from "../pages/superAdmin/AdminDetailPage";
import PlatformAuditPage from "../pages/administrator/PlatformAuditPage";
import SA_reportPage from "../pages/superAdmin/ReportsPage";

// ======================================================
// ADMINISTRATOR
// ======================================================
import SuperAdminPage from "../pages/administrator/SuperAdminPage";
import A_reportPage from "../pages/administrator/ReportsPage";
import PlansPage from "../pages/administrator/PlansPage";
import PlanRequestsPage from "../pages/administrator/PlanRequestsPage";
import A_SettingsPage from "../pages/administrator/SettingsPage";
import SA_SettingsPage from "../pages/superAdmin/SettingsPage";
import AdminRequestsPage from "../pages/administrator/AdminRequestsPage";

import PrintPage from "../pages/settings/print/printPage";
import ChooseTemplatePage from "../pages/settings/print/chooseTemplatePage";
import TemplateDesignerPage from "../pages/settings/print/TemplateDesignerPage";
import ThermalTemplatesPage from "../pages/settings/print/ThermalTemplatesPage";
import ThermalDesignerPage from "../pages/settings/print/ThermalDesignerPage";
import LaundryTemplatesPage from "../pages/settings/print/LaundryTemplatesPage";
import LaundryDesignerPage from "../pages/settings/print/LaundryDesignerPage";
import RestaurantTemplatesPage from "../pages/settings/print/RestaurantTemplatesPage";
import RestaurantDesignerPage from "../pages/settings/print/RestaurantDesignerPage";
import KotTemplatesPage from "../pages/settings/print/KotTemplatesPage";
import DeliveryTemplatesPage from "../pages/settings/print/DeliveryTemplatesPage";
import DeliveryDesignerPage from "../pages/settings/print/DeliveryDesignerPage";
import KotDesignerPage from "../pages/settings/print/KotDesignerPage";
import DotMatrixDesignerPage from "../pages/settings/print/DotMatrixDesignerPage";
import ChooseDotMatrixTemplatePage from "../pages/settings/print/ChooseDotMatrixTemplatePage";
import BarcodeDesignerPage from "../pages/settings/barcode/BarcodeDesignerPage";



// Old order links (/laundry/orders/:id) open that order in the POS Orders view.
function LaundryOrderRedirect() {
  const { id } = useParams();
  return <Navigate to={`/laundry/new?view=orders&tab=all&order=${id ?? ""}`} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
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

      {/* ====================================================== */}
      {/* BILLING */}
      {/* ====================================================== */}

      {/* One POS route -- POSEntry picks Restaurant/Cafe screen vs the
          original walk-in retail screen based on the logged-in Admin's
          business_category. See project_role_categorization_pos_kot_rebuild.md. */}
      <Route
        path="/billing/pos"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="POS">
            <POSEntry />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="BILLING">
            <BillingPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/transaction-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="TRANSACTION_HISTORY"
          >
            <TransactionHistoryPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/return"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SALES_RETURN"
          >
            <SalesReturnPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/quotation"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="QUOTATION"
          >
            <QuotationPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/order"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SALES_ORDER"
          >
            <SalesOrderPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/delivery"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="DELIVERY_NOTE"
          >
            <DeliveryNotePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/proforma"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="PROFORMA_INVOICE"
          >
            <ProformaInvoicePage />
          </ProtectedRoute>
        }
      />


      <Route
        path="/billing/ledger"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="LEDGER_FUND"
          >
            <LedgerFundPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/ledger/transactions/:type"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="LEDGER_FUND"
          >
            <LedgerTransactionsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/ledger/report/:type"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="LEDGER_FUND"
          >
            <LedgerFundReport />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/ledger/voucher/:type"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="LEDGER_FUND"
          >
            <LedgerFundVoucher />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/credit-note"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="CREDIT_NOTE"
          >
            <CreditNotePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kot/:kotId"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT" requiresCategory={["RESTAURANT", "CAFE"]}>
            <KotDetailPage />
          </ProtectedRoute>
        }
      />

      {/* ── KOT Masters ── */}

      <Route
        path="/kot-masters/floors"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <FloorPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kot-masters/sections"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <SectionPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kot-masters/tables"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <TablePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kot-masters/kitchens"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <KitchenPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kot-masters/order-type"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <OrderTypePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kot-masters/preparation-message"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <PreparationMessagePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kot-masters/menu"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <RestaurantMenuConfigPage />
          </ProtectedRoute>
        }
      />

      {/* ── Old /billing/kot* URLs (pre-rename) — redirect, don't 404 on
          stale bookmarks/links. ── */}
      <Route path="/billing/kot/:kotId" element={<KotDetailRedirect />} />
      <Route
        path="/billing/kot-masters/floors"
        element={<Navigate to="/kot-masters/floors" replace />}
      />
      <Route
        path="/billing/kot-masters/sections"
        element={<Navigate to="/kot-masters/sections" replace />}
      />
      <Route
        path="/billing/kot-masters/tables"
        element={<Navigate to="/kot-masters/tables" replace />}
      />
      <Route
        path="/billing/kot-masters/kitchens"
        element={<Navigate to="/kot-masters/kitchens" replace />}
      />
      <Route
        path="/billing/kot-masters/order-type"
        element={<Navigate to="/kot-masters/order-type" replace />}
      />
      <Route
        path="/billing/kot-masters/preparation-message"
        element={<Navigate to="/kot-masters/preparation-message" replace />}
      />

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

      {/* ====================================================== */}
      {/* ACCOUNTING */}
      {/* ====================================================== */}

      <Route
        path="/accounting/payment"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="PAYMENT"
          >
            <PaymentPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/accounting/receipt"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="RECEIPT"
          >
            <ReceiptPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/accounting/journal"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="JOURNAL">
            <JournalPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/accounting/contra"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="JOURNAL">
            <ContraVoucherPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/accounting/bank-reconciliation"
        element={
          <ProtectedRoute allowedRoles={["admin"]} permission="BANK_RECONCILIATION">
            <BankReconciliationPage />
          </ProtectedRoute>
        }
      />

      {/* Periodic Close was removed; old bookmarks land on Journal. */}
      <Route path="/accounting/periodic-close" element={<Navigate to="/accounting/journal" replace />} />

      <Route
        path="/accounting/petty-cash"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="PETTY_CASH">
            <PettyCashPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/accounting/vouchers"
        element={<Navigate to="/report/payment-report" replace />}
      />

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

      {/* ====================================================== */}
      {/* REPORTS */}
      {/* ====================================================== */}

      <Route
        path="/report/purchase-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="PURCHASE_REPORT"
          >
            <PurchaseReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/purchase-return-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="PURCHASE_RETURN_REPORT"
          >
            <PurchaseReturnReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/sales-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SALES_REPORT"
          >
            <SalesReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/offers-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SALES_REPORT"
          >
            <OffersReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/sales-return-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SALES_RETURN_REPORT"
          >
            <SalesReturnReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/kot-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SALES_REPORT"
            requiresCategory={["RESTAURANT", "CAFE"]}
          >
            <KotReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/stock-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="STOCK_REPORT"
          >
            <StockReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/opening-stock-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="OPENING_STOCK_REPORT"
          >
            <OpeningStockReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/stock-adjustment-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="STOCK_ADJUSTMENT_REPORT"
          >
            <StockAdjustmentReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/item-expiry-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="ITEM_EXPIRY_REPORT"
          >
            <ItemExpiryReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/tax-summary-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="TAX_SUMMARY_REPORT"
          >
            <TaxSummaryReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/service-report"
        element={
          <ProtectedRoute
            allowedRoles={["user", "admin"]}
            permission="SERVICE_REPORT"
          >
            <ServiceReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/billing/service"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="SERVICE_INVOICE">
            <ServiceInvoicePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/output-tax-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="OUTPUT_TAX_REPORT"
          >
            <OutputTaxReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/input-tax-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="INPUT_TAX_REPORT"
          >
            <InputTaxReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/tax-summary-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="TAX_SUMMARY_REPORT"
          >
            <TaxSummaryReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/ledger-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="LEDGER_REPORT"
          >
            <LedgerReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/user-activity"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="USER_ACTIVITY_REPORT">
            <UserActivityReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/audit-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="AUDIT_REPORT">
            <AuditReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/branch-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="BRANCH_REPORT">
            <BranchReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/day-book"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="DAY_BOOK_REPORT">
            <DayBookReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/cash-book"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="CASH_BOOK_REPORT">
            <CashBookReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/bank-book"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="BANK_BOOK_REPORT">
            <BankBookReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/cheque-register"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="CHEQUE_REGISTER_REPORT">
            <ChequeRegisterReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/pdc-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="PDC_REPORT">
            <PdcReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/payment-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="PAYMENT">
            <AccountingVoucherReportPage
              voucherType="payment"
              title="Payment Report"
              subtitle="Saved payment vouchers"
              breadcrumbType="payment_report"
              createRoute="/accounting/payment"
              permission="PAYMENT"
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/receipt-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="RECEIPT">
            <AccountingVoucherReportPage
              voucherType="receipt"
              title="Receipt Report"
              subtitle="Saved receipt vouchers"
              breadcrumbType="receipt_report"
              createRoute="/accounting/receipt"
              permission="RECEIPT"
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/journal-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="JOURNAL">
            <AccountingVoucherReportPage
              voucherType="journal"
              title="Journal Report"
              subtitle="Saved journal vouchers"
              breadcrumbType="journal_report"
              createRoute="/accounting/journal"
              permission="JOURNAL"
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/contra-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="JOURNAL">
            <AccountingVoucherReportPage
              voucherType="contra"
              title="Contra Report"
              subtitle="Saved contra vouchers"
              breadcrumbType="contra_report"
              createRoute="/accounting/contra"
              permission="JOURNAL"
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/credit-note-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="CREDIT_NOTE">
            <NoteVoucherReportPage
              kind="credit"
              title="Credit Note Report"
              subtitle="Saved credit notes"
              breadcrumbType="credit_note_report"
              createRoute="/billing/credit-note"
            />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/debit-note-report"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} permission="DEBIT_NOTE">
            <NoteVoucherReportPage
              kind="debit"
              title="Debit Note Report"
              subtitle="Saved debit notes"
              breadcrumbType="debit_note_report"
              createRoute="/inventory/debit-note"
            />
          </ProtectedRoute>
        }
      />
      
      <Route
        path="/report/profit-loss-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="PROFIT_LOSS_REPORT"
          >
            <ProfitLossReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/balance-sheet-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="BALANCE_SHEET_REPORT"
          >
            <BalanceSheetReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/trial-balance-report"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="TRIAL_BALANCE_REPORT"
          >
            <TrialBalanceReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/trial-balance"
        element={<Navigate to="/report/trial-balance-report" replace />}
      />
      <Route
        path="/trial-balance"
        element={<Navigate to="/report/trial-balance-report" replace />}
      />






      <Route
        path="/settings/billing"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <PlanBillingPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/general"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <GeneralSettingsPage />
          </ProtectedRoute>
        }
      />

      {/* Legacy Settings landing page -- kept so existing links/bookmarks still work. */}
      <Route
        path="/SettingsPage"
        element={<Navigate to="/settings/general" replace />}
      />

      <Route
        path="/settings/dashboard-shortcuts"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="DASHBOARD"
          >
            <DashboardShortcutsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <PrintPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/templates"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <ChooseTemplatePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/template-designer"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <TemplateDesignerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/thermal-templates"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <ThermalTemplatesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/thermal-designer"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <ThermalDesignerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/kot-templates"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <KotTemplatesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/kot-designer"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <KotDesignerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/delivery-templates"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <DeliveryTemplatesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/delivery-designer"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <DeliveryDesignerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/restaurant-designer"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <RestaurantDesignerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/restaurant-templates"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <RestaurantTemplatesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/laundry-templates"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <LaundryTemplatesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/laundry-designer"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <LaundryDesignerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/dot-matrix-designer"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <DotMatrixDesignerPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/print/dot-matrix-templates"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="SETTINGS"
          >
            <ChooseDotMatrixTemplatePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings/barcode"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "user"]}
            permission="BARCODE"
          >
            <BarcodeDesignerPage />
          </ProtectedRoute>
        }
      />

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
    </Routes>
  );
}
