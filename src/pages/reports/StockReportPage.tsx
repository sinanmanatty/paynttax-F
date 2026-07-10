import Layout from "../../components/layout/Layout";
import StockTableLayout from "../../components/pages/StockTableLayout";

export default function StockReportPage() {
  return (
    <Layout>
      <StockTableLayout breadcrumbType="stock_report" />
    </Layout>
  );
}
