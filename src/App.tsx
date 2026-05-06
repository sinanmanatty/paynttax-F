import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/login";
import AdminDashboard from "./modules/admin/pages/dashboard";
import SuperAdminDashboard from "./modules/super-admin/pages/dashboard";
import SuperUsers from "./modules/super-user/pages/super-users";
import SuperUserDashboard from "./modules/super-user/pages/dashboard";
import Users from "./modules/admin/pages/users";
import Billing from "./modules/admin/pages/billing";
import Inventory from "./modules/admin/pages/inventory";
import Reports from "./modules/admin/pages/reports";
import UserDashboard from "./modules/user/pages/dashboard";

import POS from "./modules/user/pages/billing/pos";
import UserBilling from "./modules/user/pages/billing/billing";
import UserTransactionHistory from "./modules/user/pages/billing/transaction-history";
import UserSalesReturn from "./modules/user/pages/billing/sales-return";
import UserQuotation from "./modules/user/pages/billing/quotation";
import UserSalesOrder from "./modules/user/pages/billing/sales-order";
import UserDeliveryNote from "./modules/user/pages/billing/delivery-note";
import UserProformaInvoice from "./modules/user/pages/billing/proforma-invoice";
import UserLedgerFund from "./modules/user/pages/billing/ledger-fund";
import LedgerTransactionsPage from "./components/pages/Ledger/LedgerTransactionsPage";
import LedgerFundReport from "./components/pages/Ledger/LedgerFundReportPage";
import LedgerFundVoucher from "./components/pages/Ledger/LedgerVoucherPage";
import UserCreditNote from "./modules/user/pages/billing/credit-note";


import UserAddProduct from "./modules/user/pages/inventory/addProduct";
import UserCategory from "./modules/user/pages/inventory/category";
import UserStock from "./modules/user/pages/inventory/StockPage";
import UserPurchase from "./modules/user/pages/inventory/purchase";
import UserPurchaseReturn from "./modules/user/pages/inventory/purchaseReturn";
import UserPurchaseOrder from "./modules/user/pages/inventory/purchaseOrder";
import UserPurchaseHistory from "./modules/user/pages/inventory/purchaseHistory";
import UserDebitNote from "./modules/user/pages/inventory/debitNote";

import UserCustomer from "./modules/user/pages/creation/customerPage";
import UserSettings from "./modules/user/pages/settings";
import SupplierPage from "./modules/user/pages/creation/supplierPage";
import UnitPage from "./modules/user/pages/creation/unitPage";
import UserCategoryPage from "./modules/user/pages/creation/categoryPage";
import UserLedgerPage from "./modules/user/pages/creation/ledgerPage";
import UserBankPage from "./modules/user/pages/creation/bankPage";
import UserEmployeePage from "./modules/user/pages/creation/employeePage";
import UserVehiclePage from "./modules/user/pages/creation/vehiclePage";
import UserWarehousePage from "./modules/user/pages/creation/warehousePage";
import UserCountriesPage from "./modules/user/pages/creation/countriesPage";
import UserDepartmentsPage from "./modules/user/pages/creation/departmentsPage";
import UserAccountGroupsPage from "./modules/user/pages/creation/accountGroupsPage";
import UserBranchPage from "./modules/user/pages/creation/branchPage";

import UserPurchaseReport from "./modules/user/pages/reports/PurchaseReport";
import UserPurchaseReturnReport from "./modules/user/pages/reports/purchaseReturnReport";
import UserSalesReport from "./modules/user/pages/reports/salesReport";
import UserSalesReturnReport from "./modules/user/pages/reports/salesReturnReport";
import Stockreport from "./modules/user/pages/reports/stockReport";
import TaxReport from "./modules/user/pages/reports/taxReport";
import LedgerReport from "./modules/user/pages/reports/ledgerReport";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/super-admin" element={<SuperAdminDashboard />} />
        <Route path="/super-admin/super-users" element={<SuperUsers />} />
        <Route path="/super-user" element={<SuperUserDashboard />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/users" element={<Users />} />
        <Route path="/admin/billing" element={<Billing />} />
        <Route path="/admin/inventory" element={<Inventory />} />
        <Route path="/admin/reports" element={<Reports />} />

        <Route path="/user" element={<UserDashboard />} />
        <Route path="/user/billing/pos" element={<POS />} />
        <Route path="/user/billing" element={<UserBilling />} />
        <Route path="/user/billing/history" element={<UserTransactionHistory />} />
        <Route path="/user/billing/return" element={<UserSalesReturn />} />
        <Route path="/user/billing/quotation" element={<UserQuotation />} />
        <Route path="/user/billing/order" element={<UserSalesOrder />} />
        <Route path="/user/billing/delivery" element={<UserDeliveryNote />} />
        <Route path="/user/billing/proforma" element={<UserProformaInvoice />} />
        <Route path="/user/billing/ledger" element={<UserLedgerFund />} />
        <Route path="/user/billing/ledger/transactions/:type" element={<LedgerTransactionsPage />} />
        <Route path="/user/billing/ledger/report/:type" element={<LedgerFundReport />} />
        <Route path="/user/billing/ledger/voucher/:type" element={<LedgerFundVoucher />} />
        <Route path="/user/billing/credit-note" element={<UserCreditNote />} />

        <Route path="/user/inventory/add-product" element={<UserAddProduct />} />
        <Route path="/user/inventory/category" element={<UserCategory />} />
        <Route path="/user/inventory/stock" element={<UserStock />} />
        <Route path="/user/inventory/purchase" element={<UserPurchase />} />
        <Route path="/user/inventory/purchase-return" element={<UserPurchaseReturn />} />
        <Route path="/user/inventory/purchase-order" element={<UserPurchaseOrder />} />
        <Route path="/user/inventory/purchase-history" element={<UserPurchaseHistory />} />
        <Route path="/user/inventory/debit-note" element={<UserDebitNote />} />

        <Route path="/user/creation/customer" element={<UserCustomer />} />
        <Route path="/user/creation/branch" element={<UserBranchPage />} />
        <Route path="/user/creation/supplier" element={<SupplierPage />} />
        <Route path="/user/creation/unit" element={<UnitPage />} />
        <Route path="/user/creation/category" element={<UserCategoryPage />} />
        <Route path="/user/creation/ledger" element={<UserLedgerPage />} />
        <Route path="/user/creation/bank" element={<UserBankPage />} />
        <Route path="/user/creation/employee" element={<UserEmployeePage />} />
        <Route path="/user/creation/vehicle" element={<UserVehiclePage />} />
        <Route path="/user/creation/warehouse" element={<UserWarehousePage />} />
        <Route path="/user/creation/countries" element={<UserCountriesPage />} />
        <Route path="/user/creation/departments" element={<UserDepartmentsPage />} />
        <Route path="/user/creation/account-groups" element={<UserAccountGroupsPage />} />

        <Route path="/user/report/purchase-report" element={<UserPurchaseReport />} />
        <Route path="/user/report/purchase-return-report" element={<UserPurchaseReturnReport />} />
        <Route path="/user/report/sales-report" element={<UserSalesReport />} />
        <Route path="/user/report/sales-return-report" element={<UserSalesReturnReport />} />
        <Route path="/user/report/stock-report" element={<Stockreport />} />
        <Route path="/user/report/tax-report" element={<TaxReport />} />
        <Route path="/user/report/ledger-report" element={<LedgerReport />} />

        <Route path="/user/settings" element={<UserSettings />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;