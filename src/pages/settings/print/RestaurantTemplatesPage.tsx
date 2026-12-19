// Print Settings > Restaurant Bill > Select: the template gallery for the restaurant / cafe customer bill.
// The presets are block layouts made for restaurants; the shop's own named
// layouts (made in the Restaurant Bill Studio) sit above them. "Use this" picks the layout that prints.
import { useMemo, useState, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import Layout from "../../../components/layout/Layout";
import LaundryConfirmDialog, { type ConfirmRequest } from "../../../components/print/settings/thermal/LaundryConfirmDialog";
import SlipPreview from "../../../components/print/settings/thermal/SlipPreview";
import { restaurantSlipPaper } from "../../../components/print/templates/thermal/RestaurantBillSlip";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { DEFAULT_BILL_PRESET } from "../../../utils/restaurantBillLayout";
import { RESTAURANT_SAMPLE_KINDS, restaurantSampleBill, type RestaurantSampleKind } from "../../../utils/restaurantBillSample";
import {
  RESTAURANT_BILL_CSS, RESTAURANT_PRESETS, buildRestaurantBillHtml, cleanRestaurantTemplates, restaurantPresetBlocks,
  type RestaurantBillTemplate,
} from "../../../utils/restaurantBillSlip";

export default function RestaurantTemplatesPage() {
  const navigate = useNavigate();
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const templates = useMemo(() => cleanRestaurantTemplates(settings.restaurantBillTemplates), [settings.restaurantBillTemplates]);
  const [kind, setKind] = useState<RestaurantSampleKind>("dine_in");
  const [toast, setToast] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const paper = restaurantSlipPaper(settings);
  const companyName = settings.thermalHeaderText || "Your Restaurant";
  const sample = useMemo(() => restaurantSampleBill(kind, companyName), [kind, companyName]);
  const layout = RESTAURANT_PRESETS.some((p) => p.value === settings.restaurantBillLayout) || settings.restaurantBillLayout === "custom" ? settings.restaurantBillLayout : DEFAULT_BILL_PRESET;

  const html = (blocks: RestaurantBillTemplate["blocks"]) => buildRestaurantBillHtml(sample, blocks, { logo: settings.thermalLogo });

  const flash = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(""), 2200);
  };

  const usePreset = (preset: string) => {
    updateSetting("restaurantBillLayout", preset);
    flash("Layout selected");
  };
  const useTemplate = (template: RestaurantBillTemplate) => {
    updateSetting("restaurantBillTemplateId", template.id);
    updateSetting("restaurantBillLayout", "custom");
    flash(`"${template.name}" selected`);
  };
  const removeTemplate = (template: RestaurantBillTemplate) =>
    setConfirm({
      title: "Delete layout", message: `Delete the layout "${template.name}"? This cannot be undone.`, confirmLabel: "Delete", danger: true,
      onConfirm: () => {
        updateSetting("restaurantBillTemplates", templates.filter((t) => t.id !== template.id));
        if (settings.restaurantBillTemplateId === template.id) {
          updateSetting("restaurantBillTemplateId", null);
          updateSetting("restaurantBillLayout", DEFAULT_BILL_PRESET);
        }
        flash("Layout deleted");
      },
    });

  const card = (key: string, title: string, hint: string, body: ReactNode, inUse: boolean, onUse: () => void, actions?: ReactNode) => (
    <div key={key} className={`relative flex flex-col items-center rounded-xl border bg-white p-4 ${inUse ? "border-2 border-green-500" : "border-gray-200"}`}>
      {actions ? <div className="absolute right-3 top-3 flex gap-1.5">{actions}</div> : null}
      <div className="h-[340px] overflow-hidden" aria-hidden>
        <div style={{ transform: "scale(0.62)", transformOrigin: "top center" }}>{body}</div>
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

  const slip = (blocks: RestaurantBillTemplate["blocks"]) => <SlipPreview html={html(blocks)} cfg={paper} />;

  return (
    <Layout>
      <LaundryConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      <div className="min-h-screen bg-[#f5f7fb] px-6 py-6">
        {toast && (
          <div className="fixed right-6 top-6 z-50 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg">{toast}</div>
        )}
        <style>{RESTAURANT_BILL_CSS.replace(/\.slip/g, ".token-preview .slip")}</style>
        <div className="rounded-2xl bg-white px-6 py-6 shadow-sm">
          <div className="mb-6">
            <button type="button" onClick={() => navigate("/settings/print")} className="text-[13px] text-[#0073c8] hover:underline">
              &larr; Print Settings
            </button>
            <div className="mt-1 flex items-center justify-between">
              <h1 className="text-[18px] font-semibold text-slate-900">Select Restaurant Bill Template</h1>
              <button type="button" onClick={() => navigate("/settings/print/restaurant-designer")}
                className="h-9 rounded-lg bg-[#0073c8] px-4 text-[13px] font-semibold text-white hover:bg-[#005fa6]">
                Open Designer
              </button>
            </div>
          </div>

          <div className="mb-8 inline-flex flex-wrap rounded-lg border border-gray-200 p-1" role="tablist" aria-label="Sample order type">
            {RESTAURANT_SAMPLE_KINDS.map((k) => (
              <button key={k.value} type="button" role="tab" aria-selected={kind === k.value} onClick={() => setKind(k.value)}
                className={`h-9 rounded-md px-4 text-[13px] font-semibold ${kind === k.value ? "bg-[#0073c8] text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                {k.label}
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
                {templates.map((t) => card(t.id, t.name, `${t.blocks.filter((b) => b.visible).length} parts`, slip(t.blocks),
                  layout === "custom" && settings.restaurantBillTemplateId === t.id, () => useTemplate(t),
                  <>
                    <button type="button" aria-label={`Edit ${t.name}`} onClick={() => navigate(`/settings/print/restaurant-designer?id=${encodeURIComponent(t.id)}`)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50">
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
            {RESTAURANT_PRESETS.map((p) => card(p.value, p.label, p.hint, slip(restaurantPresetBlocks(p.value)), layout === p.value, () => usePreset(p.value),
              <button type="button" aria-label={`Customise ${p.label}`} onClick={() => navigate(`/settings/print/restaurant-designer?from=${p.value}`)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50">
                <Pencil size={15} />
              </button>))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
