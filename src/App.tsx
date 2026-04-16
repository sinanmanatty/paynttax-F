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
import UserBilling from "./modules/user/pages/billing";
import UserInventory from "./modules/user/pages/inventory";
import UserCreation from "./modules/user/pages/creation";
import UserReport from "./modules/user/pages/report";
import UserSettings from "./modules/user/pages/settings";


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
        <Route path="/user/billing" element={<UserBilling />} />
        <Route path="/user/inventory" element={<UserInventory />} />
        <Route path="/user/creation" element={<UserCreation />} />
        <Route path="/user/report" element={<UserReport />} />
        <Route path="/user/settings" element={<UserSettings />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;