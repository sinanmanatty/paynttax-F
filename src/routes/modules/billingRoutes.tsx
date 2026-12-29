import { Route, Navigate, useParams } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import POSEntry from "../../pages/billing/POSEntry";
import BillingPage from "../../pages/billing/billingPage";
import TransactionHistoryPage from "../../pages/billing/TransactionHistoryPage";
import SalesReturnPage from "../../pages/billing/salesReturnPage";
// @ts-ignore Units, Pricing & Returns is JavaScript, matching the existing frontend runtime.
import UomGovernancePage from "../../pages/inventory/UomGovernancePage";
import QuotationPage from "../../pages/billing/QuotationPage";
import SalesOrderPage from "../../pages/billing/SalesOrderPage";
import DeliveryNotePage from "../../pages/billing/DeliveryNotePage";
import ProformaInvoicePage from "../../pages/billing/ProformaInvoicePage";
import LedgerFundPage from "../../pages/billing/LedgerFundPage";
import CreditNotePage from "../../pages/billing/CreditNotePage";
import KotDetailPage from "../../pages/billing/kot-masters/KotDetailPage";
import FloorPage from "../../pages/billing/kot-masters/FloorPage";
import SectionPage from "../../pages/billing/kot-masters/SectionPage";
import TablePage from "../../pages/billing/kot-masters/TablePage";
import KitchenPage from "../../pages/billing/kot-masters/KitchenPage";
import KitchenPrintersPage from "../../pages/billing/kot-masters/KitchenPrintersPage";
import OrderTypePage from "../../pages/billing/kot-masters/OrderTypePage";
import ChargeTypesPage from "../../pages/billing/kot-masters/ChargeTypesPage";
import PreparationMessagePage from "../../pages/billing/kot-masters/PreparationMessagePage";
import RestaurantMenuConfigPage from "../../pages/billing/kot-masters/RestaurantMenuConfigPage";
import BranchItemsPage from "../../pages/billing/kot-masters/BranchItemsPage";
import LedgerTransactionsPage from "../../components/pages/Ledger/LedgerTransactionsPage";
import LedgerFundReport from "../../components/pages/Ledger/LedgerFundReportPage";
import LedgerFundVoucher from "../../components/pages/Ledger/LedgerVoucherPage";

// Old /billing/kot/:kotId bookmarks: Navigate's `to` can't interpolate a
// route param directly, so read it via useParams and build the real target.
function KotDetailRedirect() {
  const { kotId } = useParams();
  return <Navigate to={`/kot/${kotId}`} replace />;
}

export const billingRoutes = (
  <>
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

      {/* The Returned goods tab of Units, Pricing & Returns, on its own under Sales (see UomGovernancePage). */}
      <Route
        path="/billing/returned-goods"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} anyPermission={["SALES_RETURN", "INVENTORY"]}>
            <UomGovernancePage returnsOnly />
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
        path="/kot-masters/printers"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <KitchenPrintersPage />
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
        path="/kot-masters/charges"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <ChargeTypesPage />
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

      <Route
        path="/kot-masters/branch-items"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="ITEM" requiresCategory={["RESTAURANT", "CAFE"]}>
            <BranchItemsPage />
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
  </>
);
