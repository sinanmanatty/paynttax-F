// Print Settings > Laundry Receipt and Bag Copy > Select: the template gallery for the laundry slips.
// Built-in presets plus the shop's own named layouts (made in the Laundry Print Studio), for the customer
// receipt and for the bag copy. "Use" picks the layout that prints; the pencil opens it in the studio.
import { useMemo, useState, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import Layout from "../../../components/layout/Layout";
import LaundryConfirmDialog, { type ConfirmRequest } from "../../../components/print/settings/thermal/LaundryConfirmDialog";
import SlipPreview from "../../../components/print/settings/thermal/SlipPreview";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { buildOrderReceiptHtml, buildTokenSlipHtml } from "../../../utils/laundryPrint";
import { PRESETS, previewOverride, samplePayload, type SlipKind } from "../../../utils/laundryPrintSample";
import { cleanTemplates, resolveTokenPrint, type LaundryTemplate, type ReceiptLayout, type TokenLayout } from "../../../utils/tokenPrintProfiles";

const SLIPS: { value: SlipKind; label: string }[] = [
  { value: "receipt", label: "Customer receipt" },
  { value: "bag", label: "Bag copy" },
];

export default function LaundryTemplatesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const slip: SlipKind = params.get("slip") === "bag" ? "bag" : "receipt";
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const cfg = useMemo(() => resolveTokenPrint(settings), [settings]);
  const templates = useMemo(() => cleanTemplates(settings.laundryTemplates).filter((t) => t.slip === slip), [settings.laundryTemplates, slip]);
  const [toast, setToast] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const companyName = settings.thermalHeaderText || "Your Laundry";

  const layoutInUse = slip === "receipt" ? cfg.receipt_layout : cfg.token_layout;
  const templateInUse = slip === "receipt" ? settings.receiptTemplateId : settings.tokenTemplateId;

  const html = (override: ReturnType<typeof previewOverride>) => {
    const payload = samplePayload(cfg, companyName, override);
    return slip === "receipt" ? buildOrderReceiptHtml(payload) : buildTokenSlipHtml(payload);
  };

  const flash = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(""), 2200);
  };

  const pickPreset = (preset: string) => {
    if (slip === "receipt") updateSetting("receiptLayout", preset as ReceiptLayout);
    else updateSetting("tokenLayout", preset as TokenLayout);
    flash("Layout selected");
  };

  const pickTemplate = (template: LaundryTemplate) => {
    if (slip === "receipt") {
      updateSetting("receiptTemplateId", template.id);
      updateSetting("receiptLayout", "custom");
    } else {
      updateSetting("tokenTemplateId", template.id);
      updateSetting("tokenLayout", "custom");
    }
    flash(`"${template.name}" selected`);
  };

  const removeTemplate = (template: LaundryTemplate) =>
    setConfirm({ title: "Delete layout", message: `Delete the layout "${template.name}"? This cannot be undone.`, confirmLabel: "Delete", danger: true,
      onConfirm: () => deleteTemplate(template) });

  const deleteTemplate = (template: LaundryTemplate) => {
    updateSetting("laundryTemplates", cleanTemplates(settings.laundryTemplates).filter((t) => t.id !== template.id));
    if (templateInUse === template.id) {
      if (slip === "receipt") {
        updateSetting("receiptTemplateId", null);
        updateSetting("receiptLayout", "standard");
      } else {
        updateSetting("tokenTemplateId", null);
        updateSetting("tokenLayout", "standard");
      }
    }
    flash("Layout deleted");
  };

  const card = (key: string, title: string, hint: string, body: string, inUse: boolean, onUse: () => void, actions?: ReactNode) => (
    <div key={key} className={`relative flex flex-col items-center rounded-xl border bg-white p-4 ${inUse ? "border-2 border-green-500" : "border-gray-200"}`}>
      {actions ? <div className="absolute right-3 top-3 flex gap-1.5">{actions}</div> : null}
      <div className="h-[340px] overflow-hidden" aria-hidden>
        <div style={{ transform: "scale(0.62)", transformOrigin: "top center" }}>
          <SlipPreview html={body} cfg={cfg} />
        </div>
      </div>
      <div className="mt-3 text-center">
        <div className="text-[16px] font-semibold text-slate-800">{title}</div>
        <div className="text-[12px] text-slate-500">{hint}</div>
      </div>
      <div className="mt-3">
        {inUse ? (
          <span className="rounded-full bg-green-100 px-3 py-1 text-[12px] font-semibold text-green-800">In use</span>
        ) : (
          <button type="button" disabled={!settingsReady} onClick={onUse}
            className="h-8 rounded-lg border border-[#0073c8] bg-white px-4 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
            Use this
          </button>
        )}
      </div>
    </div>
  );

  return (
    <Layout>
      <LaundryConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      <div className="min-h-screen bg-[#f5f7fb] px-6 py-6">
        {toast && (
          <div className="fixed right-6 top-6 z-50 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg">{toast}</div>
        )}
        <div className="rounded-2xl bg-white px-6 py-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <button type="button" onClick={() => navigate("/settings/print")} className="text-[13px] text-[#0073c8] hover:underline">
                &larr; Print Settings
              </button>
              <h1 className="mt-1 text-[18px] font-semibold text-slate-900">Select Laundry Template</h1>
            </div>
            <button type="button" onClick={() => navigate(`/settings/print/laundry-designer?slip=${slip}&from=standard`)}
              className="rounded-lg bg-[#0072bc] px-7 py-3 font-semibold text-white shadow-sm hover:bg-[#005f9e]">
              + New Custom Template
            </button>
          </div>

          <div className="mb-8 inline-flex rounded-lg border border-gray-200 p-1" role="tablist">
            {SLIPS.map((s) => (
              <button key={s.value} type="button" role="tab" aria-selected={slip === s.value}
                onClick={() => setParams({ slip: s.value })}
                className={`h-9 rounded-md px-4 text-[13px] font-semibold ${slip === s.value ? "bg-[#0073c8] text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                {s.label}
              </button>
            ))}
          </div>

          {templates.length > 0 && (
            <>
              <div className="mb-6 flex items-center gap-3">
                <span className="h-7 w-1 rounded-full bg-[#0072bc]" />
                <h2 className="text-[20px] font-semibold text-slate-900">Your Custom Templates</h2>
              </div>
              <div className="mb-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {templates.map((t) => card(t.id, t.name, `${t.blocks.filter((b) => b.visible).length} parts`,
                  html(previewOverride(slip, "", t)), layoutInUse === "custom" && templateInUse === t.id, () => pickTemplate(t),
                  <>
                    <button type="button" aria-label={`Edit ${t.name}`} onClick={() => navigate(`/settings/print/laundry-designer?id=${encodeURIComponent(t.id)}`)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-[#0073c8] shadow-sm hover:bg-blue-50">
                      <Pencil size={15} />
                    </button>
                    <button type="button" aria-label={`Delete ${t.name}`} onClick={() => removeTemplate(t)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-red-500 shadow-sm hover:bg-red-50">
                      <Trash2 size={15} />
                    </button>
                  </>))}
              </div>
            </>
          )}

          <div className="mb-6 flex items-center gap-3">
            <span className="h-7 w-1 rounded-full bg-[#0072bc]" />
            <h2 className="text-[20px] font-semibold text-slate-900">Professional Presets</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {PRESETS[slip].map((p) => card(p.value, p.label, p.hint, html(previewOverride(slip, p.value)), layoutInUse === p.value, () => pickPreset(p.value),
              <button type="button" aria-label={`Customize ${p.label}`} title="Customize a copy"
                onClick={() => navigate(`/settings/print/laundry-designer?slip=${slip}&from=${p.value}`)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-[#0073c8] shadow-sm hover:bg-blue-50">
                <Pencil size={15} />
              </button>))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
