import { useState } from "react";
import { LayoutList, ListChecks, QrCode } from "lucide-react";

import Layout from "../../../components/layout/Layout";
import BarcodePreviewPanel from "../../../components/print/settings/barcode/BarcodePreviewPanel";
import BarcodeFieldsPanel from "../../../components/print/settings/barcode/BarcodeFieldsPanel";
import BarcodePrintSettings from "../../../components/print/settings/barcode/BarcodePrintSettings";

const TABS = [
  { key: "preview", label: "Barcode Preview", icon: LayoutList },
  { key: "fields", label: "Barcode Fields", icon: ListChecks },
  { key: "designer", label: "Barcode Designer", icon: QrCode },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function BarcodeDesignerPage() {
  const [tab, setTab] = useState<TabKey>("preview");

  return (
    <Layout>
      <div className="space-y-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">
            Barcode Label
          </h1>
          <p className="text-[13px] text-gray-500">
            Manage fields, design labels, and preview the barcode list
          </p>
        </div>

        <div className="mb-1 flex justify-center gap-2">
          {TABS.map(({ key, label, icon: Icon }) => {
            const active = tab === key;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-6 text-[13px] font-semibold transition ${
                  active
                    ? "border-[#2f73d8] bg-[#2f73d8] text-white"
                    : "border-gray-300 bg-white text-gray-600 hover:border-[#2f73d8]"
                }`}
              >
                <Icon size={15} />
                {label}
              </button>
            );
          })}
        </div>

        {tab === "preview" ? <BarcodePreviewPanel /> : null}
        {tab === "fields" ? <BarcodeFieldsPanel /> : null}
        {tab === "designer" ? <BarcodePrintSettings /> : null}
      </div>
    </Layout>
  );
}
