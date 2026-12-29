import { Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../ProtectedRoute";
import ServiceInvoicePage from "../../pages/billing/ServiceInvoicePage";
import PurchaseReportPage from "../../pages/reports/PurchaseReport";
import PurchaseReturnReportPage from "../../pages/reports/PurchaseReturnReportPage";
import SalesReportPage from "../../pages/reports/SalesReportPage";
import OffersReportPage from "../../pages/reports/OffersReportPage";
import ServiceReportPage from "../../pages/reports/ServiceReportPage";
import SalesReturnReportPage from "../../pages/reports/SalesReturnReportPage";
import StockReportPage from "../../pages/reports/StockReportPage";
import OpeningStockReportPage from "../../pages/reports/OpeningStockReportPage";
import StockAdjustmentReportPage from "../../pages/reports/StockAdjustmentReportPage";
import ItemExpiryReportPage from "../../pages/reports/ItemExpiryReportPage";
import TaxSummaryReportPage from "../../pages/reports/TaxSummaryReportPage";
import OutputTaxReportPage from "../../pages/reports/OutputTaxReportPage";
import InputTaxReportPage from "../../pages/reports/InputTaxReportPage";
import LedgerReportPage from "../../pages/reports/LedgerReportPage";
import UserActivityReportPage from "../../pages/reports/UserActivityReportPage";
import UserWiseReportPage from "../../pages/reports/UserWiseReportPage";
import CounterShiftReportPage from "../../pages/reports/CounterShiftReportPage";
import AuditReportPage from "../../pages/reports/AuditReportPage";
import BranchReportPage from "../../pages/reports/BranchReportPage";
import BankBookReportPage from "../../pages/reports/BankBookReportPage";
import ChequeRegisterReportPage from "../../pages/reports/ChequeRegisterReportPage";
import CashBookReportPage from "../../pages/reports/CashBookReportPage";
import DayBookReportPage from "../../pages/reports/DayBookReportPage";
import PdcReportPage from "../../pages/reports/PdcReportPage";
import BalanceSheetReportPage from "../../pages/reports/BalanceSheetReportPage";
import TrialBalanceReportPage from "../../pages/reports/TrialBalanceReportPage";
import ProfitLossReportPage from "../../pages/reports/ProfitLossReportPage";
import KotReportPage from "../../pages/reports/KotReportPage";
import RefireReportPage from "../../pages/reports/RefireReportPage";
import ItemSalesReportPage from "../../pages/reports/ItemSalesReportPage";
import AccountingVoucherReportPage from "../../pages/reports/AccountingVoucherReportPage";
import NoteVoucherReportPage from "../../pages/reports/NoteVoucherReportPage";
import GeneralSettingsPage from "../../pages/settings/GeneralSettingsPage";
import PlanBillingPage from "../../pages/settings/BillingPage";
import DashboardShortcutsPage from "../../pages/settings/DashboardShortcutsPage";
import PrintPage from "../../pages/settings/print/printPage";
import ChooseTemplatePage from "../../pages/settings/print/chooseTemplatePage";
import TemplateDesignerPage from "../../pages/settings/print/TemplateDesignerPage";
import ThermalTemplatesPage from "../../pages/settings/print/ThermalTemplatesPage";
import ThermalDesignerPage from "../../pages/settings/print/ThermalDesignerPage";
import LaundryTemplatesPage from "../../pages/settings/print/LaundryTemplatesPage";
import LaundryDesignerPage from "../../pages/settings/print/LaundryDesignerPage";
import RestaurantTemplatesPage from "../../pages/settings/print/RestaurantTemplatesPage";
import RestaurantDesignerPage from "../../pages/settings/print/RestaurantDesignerPage";
import KotTemplatesPage from "../../pages/settings/print/KotTemplatesPage";
import DeliveryTemplatesPage from "../../pages/settings/print/DeliveryTemplatesPage";
import DeliveryDesignerPage from "../../pages/settings/print/DeliveryDesignerPage";
import KotDesignerPage from "../../pages/settings/print/KotDesignerPage";
import DotMatrixDesignerPage from "../../pages/settings/print/DotMatrixDesignerPage";
import ChooseDotMatrixTemplatePage from "../../pages/settings/print/ChooseDotMatrixTemplatePage";
import BarcodeDesignerPage from "../../pages/settings/barcode/BarcodeDesignerPage";

export const reportsSettingsRoutes = (
  <>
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
        path="/report/item-sales-report"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="SALES_REPORT">
            <ItemSalesReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/refire-report"
        element={
          <ProtectedRoute allowedRoles={["user", "admin"]} permission="KOT_MASTERS" requiresCategory={["RESTAURANT", "CAFE"]}>
            <RefireReportPage />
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
        path="/report/user-wise"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} anyPermission={["USER_ACTIVITY_REPORT", "AUDIT_REPORT", "REPORT"]}>
            <UserWiseReportPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/report/counter-shifts"
        element={
          <ProtectedRoute allowedRoles={["admin", "user"]} anyPermission={["SALES_REPORT", "CASH_BOOK_REPORT", "AUDIT_REPORT", "REPORT"]}>
            <CounterShiftReportPage />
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
  </>
);
