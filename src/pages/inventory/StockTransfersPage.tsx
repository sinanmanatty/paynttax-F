import Layout from '../../components/layout/Layout';
import ModuleTabs from '../../components/common/ModuleTabs';
import Breadcrumb from '../../components/common/Breadcrumb';
import QuantityTransfersPanel from './QuantityTransfersPanel';

// Stock moved between stores and branches (2026-12-26). A supermarket with two branches had no screen for it: the
// quantity transfers lived on the Serialized Transfers page, which is for hypermarkets (IMEI units).
export default function StockTransfersPage() {
  return (
    <Layout>
      <div className="space-y-3">
        <div className="mb-2">
          <Breadcrumb type="stock" label="Stock Transfer" modulePath="/inventory/stock" />
        </div>
        <ModuleTabs type="inventory" />
        <div className="p-6 max-w-7xl mx-auto">
          <QuantityTransfersPanel />
        </div>
      </div>
    </Layout>
  );
}
