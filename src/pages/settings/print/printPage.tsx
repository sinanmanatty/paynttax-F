import Layout from "../../../components/layout/Layout";
import PrintSettingsPanel from "../../../components/print/settings/panel/PrintSettingsPanel";

export default function PrintPage() {
  return (
    <Layout>
      <div className="min-h-screen bg-[#f5f7fb] px-4 py-6">
        <PrintSettingsPanel />
      </div>
    </Layout>
  );
}