import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import toast from "react-hot-toast";

import Layout from "../../../components/layout/Layout";
import PrintSettingsPanel from "../../../components/print/settings/panel/PrintSettingsPanel";

export default function PrintPage() {
  const location = useLocation();
  const shownToastRef = useRef<string | null>(null);

  useEffect(() => {
    const message = (location.state as { toast?: string } | null)?.toast;

    if (!message || shownToastRef.current === message) return;

    shownToastRef.current = message;
    toast.success(message, { id: "print-settings-page-toast" });
    window.history.replaceState({}, document.title);
  }, [location.state]);

  return (
    <Layout>
      <div className="space-y-3">
        <PrintSettingsPanel />
      </div>
    </Layout>
  );
}
