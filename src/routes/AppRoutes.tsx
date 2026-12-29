// src/routes/AppRoutes.tsx

import { Route, Routes } from "react-router-dom";

import { authRoutes } from "./modules/authRoutes";
import { dashboardRoutes } from "./modules/dashboardRoutes";
import { laundryKitchenRoutes } from "./modules/laundryKitchenRoutes";
import { billingRoutes } from "./modules/billingRoutes";
import { inventoryRoutes } from "./modules/inventoryRoutes";
import { accountingRoutes } from "./modules/accountingRoutes";
import { creationRoutes } from "./modules/creationRoutes";
import { reportsSettingsRoutes } from "./modules/reportsSettingsRoutes";
import { adminRoutes } from "./modules/adminRoutes";
import { platformRoutes } from "./modules/platformRoutes";
import NotFoundPage from "../pages/common/NotFoundPage";

export default function AppRoutes() {
  return (
    <Routes>
      {authRoutes}
      {dashboardRoutes}
      {laundryKitchenRoutes}
      {billingRoutes}
      {inventoryRoutes}
      {accountingRoutes}
      {creationRoutes}
      {reportsSettingsRoutes}
      {adminRoutes}
      {platformRoutes}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
