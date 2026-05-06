import Layout from "../../components/layout/Layout";
import StockTableLayout from "../../components/pages/StockTableLayout";

export default function StockPage() {
  return (
    <Layout>
      <StockTableLayout
        breadcrumbType="stock"
        showTabs={true} // ✅ show tabs below breadcrumb
      />
    </Layout>
  );
}