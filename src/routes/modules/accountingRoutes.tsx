import { Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import PaymentPage from "../../pages/accounting/PaymentPage";
import ReceiptPage from "../../pages/accounting/ReceiptPage";
import JournalPage from "../../pages/accounting/JournalPage";
import PettyCashPage from "../../pages/accounting/PettyCashPage";
import BankReconciliationPage from "../../pages/accounting/BankReconciliationPage";
import ContraVoucherPage from "../../pages/accounting/ContraVoucherPage";

export const accountingRoutes = (
  <>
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
  </>
);
