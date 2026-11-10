import { Link } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import { BranchWarehouseManager } from "./BranchPage";

export default function WarehousePage() {
  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="warehouse" />
        <ModuleTabs type="creation" />
        <div className="rounded-lg bg-white p-4">
          <h1 className="text-xl font-semibold">Warehouse Management</h1>
          <p className="text-sm text-slate-600">Manage tenant warehouses and branch access without changing stock ownership.</p>
          <nav className="mt-3 flex gap-4 text-sm text-blue-700" aria-label="Warehouse navigation">
            <Link to="/creation/branch">Branches</Link>
            <Link to="/creation/stock-location">Stock locations</Link>
          </nav>
        </div>
        <BranchWarehouseManager />
      </div>
    </Layout>
  );
}
