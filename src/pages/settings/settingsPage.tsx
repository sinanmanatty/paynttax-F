import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LayoutGrid, Boxes } from "lucide-react";
import { getPosSettings, updatePosSettings } from "../../services/creations/posSettingsService";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";

export default function SettingsPage() {
  const [allowNegative, setAllowNegative] = useState(true);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPosSettings()
      .then((r) => setAllowNegative(r.data?.data?.allow_negative_stock !== false))
      .catch(() => undefined);
  }, []);

  const toggleNegative = async (value: boolean) => {
    setSaving(true);
    setMsg("");
    try {
      await updatePosSettings({ allow_negative_stock: value });
      setAllowNegative(value);
    } catch (e: any) {
      setMsg(e?.response?.data?.detail || "Only the administrator can change this setting");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="settings" />
        <MineWhiteBody>
          <div className="flex flex-col items-center justify-center min-h-[70vh] py-12 px-4 text-center">
            <div className="relative flex items-center justify-center mb-6">
              <h1 className="relative text-4xl sm:text-5xl font-extrabold tracking-wide text-gray-700 drop-shadow-lg">
                ⚙️ Settings
              </h1>
            </div>

            {/* Dashboard Shortcuts Section */}
            <div className="mt-4 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-xs text-left">
              <div className="flex items-center gap-3 mb-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#0146AD]">
                  <LayoutGrid size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">Dashboard Shortcuts</h2>
                  <p className="text-xs text-gray-500">
                    Add, remove, and reorder quick-action shortcut buttons for your dashboard.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <Link
                  to="/settings/dashboard-shortcuts"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0146AD] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#003f98] transition-all"
                >
                  Manage Shortcuts &rarr;
                </Link>
              </div>
            </div>

            {/* Inventory Settings */}
            <div className="mt-4 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-xs text-left">
              <div className="flex items-center gap-3 mb-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#0146AD]">
                  <Boxes size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">Inventory Settings</h2>
                  <p className="text-xs text-gray-500">
                    Allow Negative Stock: when off, restaurant KOTs cannot deduct more than the source location holds.
                  </p>
                </div>
              </div>
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={allowNegative} disabled={saving}
                  onChange={(e) => toggleNegative(e.target.checked)} />
                Allow Negative Stock
              </label>
              {msg && <p className="mt-2 text-xs text-red-600">{msg}</p>}
            </div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
