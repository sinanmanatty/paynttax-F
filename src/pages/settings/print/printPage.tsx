import Layout from "../../../components/layout/Layout";
import PrintSettingsPanel from "../../../components/print/settings/panel/PrintSettingsPanel";

export default function PrintPage() {
  return (
    <Layout>
      <div className="space-y-3">
        <PrintSettingsPanel />
      </div>
    </Layout>
  );
}
