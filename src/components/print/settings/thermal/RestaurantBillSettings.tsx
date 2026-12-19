// Print Settings > Thermal for restaurants and cafes: replaces the retail thermal receipt settings. Paper, font,
// logo and footer for the customer bill, and which layout it prints with (picked in Select Restaurant Template).
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import { printHtmlDocument } from "../../../../utils/printHtml";
import { slipCss } from "../../../../utils/laundryPrint";
import { resizeLogo } from "../../../../utils/resizeLogo";
import { restaurantBillLayoutName, resolveRestaurantBillBlocks } from "../../../../utils/restaurantBillLayout";
import { RESTAURANT_SAMPLE_KINDS, restaurantSampleBill, type RestaurantSampleKind } from "../../../../utils/restaurantBillSample";
import { RESTAURANT_BILL_CSS, buildRestaurantBillHtml } from "../../../../utils/restaurantBillSlip";
import PrintSettingsCard from "../cards/PrintSettingsCard";
import SettingsField from "../cards/SettingsField";
import { restaurantSlipPaper } from "../../templates/thermal/RestaurantBillSlip";
import SlipPreview from "./SlipPreview";

const inputClass = "h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";
const selectClass = "h-9 w-[220px] rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";
const SEARCH_TERMS = ["receipt width", "font size", "logo", "footer", "paper", "restaurant", "cafe", "bill", "restaurant bill", "template", "designer", "layout", "token", "table", "dine in", "delivery"];

export default function RestaurantBillSettings({ search = "" }: { search?: string }) {
  const navigate = useNavigate();
  const { settings, updateSetting } = usePrintSettings();
  const query = search.trim().toLowerCase();
  const visible = !query || SEARCH_TERMS.some((label) => label.includes(query));
  const [kind, setKind] = useState<RestaurantSampleKind>("dine_in");

  const paper = restaurantSlipPaper(settings);
  const companyName = settings.thermalHeaderText || "Your Restaurant";
  const blocks = useMemo(() => resolveRestaurantBillBlocks(settings), [settings]);
  const sample = useMemo(() => restaurantSampleBill(kind, companyName), [kind, companyName]);
  const layoutName = restaurantBillLayoutName(settings);
  const previewHtml = useMemo(
    () => buildRestaurantBillHtml(sample, blocks, { logo: settings.thermalLogo, footer: settings.thermalFooterText }),
    [sample, blocks, settings.thermalLogo, settings.thermalFooterText],
  );

  if (!visible) return null;

  const testPrint = () => {
    void printHtmlDocument(previewHtml, paper.printable_mm, `${slipCss(paper)}${RESTAURANT_BILL_CSS}`);
  };

  return (
    <section className="mt-2 rounded-xl border-2 border-[#0073c8]/30 bg-blue-50/30 p-4" aria-label="Restaurant bill settings">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">Restaurant Bill (Thermal)</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            The customer bill for dine-in, takeaway, delivery and online orders. It is separate from the kitchen ticket and from the retail receipt.
          </p>
        </div>
        <button type="button" onClick={testPrint} className="h-9 shrink-0 rounded-lg bg-[#0073c8] px-3 text-[13px] font-semibold text-white hover:bg-[#005fa6]">
          Test print restaurant bill
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <PrintSettingsCard title="Bill layout">
            <SettingsField label="Layout">
              <div className="flex items-center gap-3">
                <span className="max-w-[200px] truncate text-[13px] font-semibold text-slate-700" title={layoutName}>{layoutName}</span>
                <button type="button" onClick={() => navigate("/settings/print/restaurant-templates")}
                  className="text-[13px] font-semibold text-[#0073c8] hover:underline">
                  Select
                </button>
                <button type="button" onClick={() => navigate("/settings/print/restaurant-designer")}
                  className="h-8 rounded-lg border border-[#0073c8] bg-white px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
                  Open Designer
                </button>
              </div>
            </SettingsField>
            <div className="py-1 text-[12px] text-slate-500">
              Restaurant and cafe bills print with this layout. Retail bills are not affected.
            </div>
          </PrintSettingsCard>
          <PrintSettingsCard title="Receipt Setup">
            <SettingsField label="Receipt Width">
              <select value={settings.thermalReceiptWidth} className={selectClass}
                onChange={(e) => updateSetting("thermalReceiptWidth", e.target.value as typeof settings.thermalReceiptWidth)}>
                {["58mm", "80mm"].map((w) => <option key={w} value={w}>{w}</option>)}
              </select>
            </SettingsField>
            <SettingsField label="Font Size">
              <select value={settings.thermalFontSize} className={selectClass}
                onChange={(e) => updateSetting("thermalFontSize", e.target.value as typeof settings.thermalFontSize)}>
                {["small", "normal", "large"].map((f) => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
              </select>
            </SettingsField>
            <SettingsField label="Logo Image">
              <div className="flex flex-wrap items-center gap-2">
                {settings.thermalLogo && <img src={settings.thermalLogo} alt="" className="max-h-12 max-w-[120px] border border-gray-200" />}
                <input type="file" accept="image/png,image/jpeg" aria-label="Upload logo" className="text-[12px]"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void resizeLogo(file).then((logo) => updateSetting("thermalLogo", logo)).catch(() => {});
                  }} />
                {settings.thermalLogo && (
                  <button type="button" className="text-[12px] text-red-600" onClick={() => updateSetting("thermalLogo", "")}>Remove</button>
                )}
              </div>
            </SettingsField>
            <SettingsField label="Footer Text">
              <input type="text" value={settings.thermalFooterText} className={inputClass}
                onChange={(e) => updateSetting("thermalFooterText", e.target.value)} />
            </SettingsField>
          </PrintSettingsCard>
        </div>

        <PrintSettingsCard title="Preview">
          <div className="mb-3 inline-flex flex-wrap rounded-lg border border-gray-200 p-1" role="tablist" aria-label="Sample order type">
            {RESTAURANT_SAMPLE_KINDS.map((k) => (
              <button key={k.value} type="button" role="tab" aria-selected={kind === k.value} onClick={() => setKind(k.value)}
                className={`h-8 rounded-md px-3 text-[12px] font-semibold ${kind === k.value ? "bg-[#0073c8] text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                {k.label}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto bg-slate-100 p-3" aria-label="Restaurant bill preview">
            <div className="mx-auto w-fit">
              <style>{RESTAURANT_BILL_CSS.replace(/\.slip/g, ".token-preview .slip")}</style>
              <SlipPreview html={previewHtml} cfg={paper} />
            </div>
          </div>
        </PrintSettingsCard>
      </div>
    </section>
  );
}
