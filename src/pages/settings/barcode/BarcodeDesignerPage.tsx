import { useState } from "react";

import Layout from "../../../components/layout/Layout";
import BarcodePreviewPanel from "../../../components/print/settings/barcode/BarcodePreviewPanel";
import BarcodeFieldsPanel from "../../../components/print/settings/barcode/BarcodeFieldsPanel";
import BarcodePrintSettings from "../../../components/print/settings/barcode/BarcodePrintSettings";

// Visual redesign only (Barcode Studio) — same three panels, same route
// (/settings/barcode), same state/handlers/API calls inside each panel.
// Tab labels shortened (Preview/Fields/Designer) and the pill-buttons swapped
// for a compact segmented control; nothing about what each panel does or how
// it talks to the backend changed here.
const TABS = [
  { key: "preview", label: "Preview" },
  { key: "fields", label: "Fields" },
  { key: "designer", label: "Designer" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function BarcodeDesignerPage() {
  const [tab, setTab] = useState<TabKey>("preview");

  return (
    <Layout>
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-800">
              Barcode Studio
            </h1>
            <p className="text-[13px] text-gray-500">
              Design, manage and print product barcode labels
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
          {TABS.map(({ key, label }) => {
            const active = tab === key;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`h-8 rounded-md px-4 text-[13px] font-medium transition ${
                  active
                    ? "bg-[#0146AD] text-white"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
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
