// Print Settings > Restaurant Bill: which layout the restaurant / cafe customer bill prints with, kept apart
// from the retail thermal receipt. Layouts are picked in Select Restaurant Template (presets and the shop's own).
// Paper width and font follow the Thermal Print settings.
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import { printHtmlDocument } from "../../../../utils/printHtml";
import { slipCss } from "../../../../utils/laundryPrint";
import { restaurantBillLayoutName, resolveRestaurantBillBlocks } from "../../../../utils/restaurantBillLayout";
import { RESTAURANT_SAMPLE_KINDS, restaurantSampleBill, type RestaurantSampleKind } from "../../../../utils/restaurantBillSample";
import { RESTAURANT_BILL_CSS, buildRestaurantBillHtml, restaurantPresetBlocks } from "../../../../utils/restaurantBillSlip";
import PrintSettingsCard from "../cards/PrintSettingsCard";
import SettingsField from "../cards/SettingsField";
import { restaurantSlipPaper } from "../../templates/thermal/RestaurantBillSlip";
import SlipPreview from "./SlipPreview";

const SEARCH_TERMS = ["restaurant", "cafe", "bill", "restaurant bill", "template", "designer", "layout", "token", "table", "dine in", "delivery"];

export default function RestaurantBillSettings({ search = "" }: { search?: string }) {
  const navigate = useNavigate();
  const { settings } = usePrintSettings();
  const query = search.trim().toLowerCase();
  const visible = !query || SEARCH_TERMS.some((label) => label.includes(query));
  const [kind, setKind] = useState<RestaurantSampleKind>("dine_in");

  const paper = restaurantSlipPaper(settings);
  const companyName = settings.thermalHeaderText || "Your Restaurant";
  const blocks = useMemo(() => resolveRestaurantBillBlocks(settings), [settings]);
  const sample = useMemo(() => restaurantSampleBill(kind, companyName), [kind, companyName]);
  const layoutName = restaurantBillLayoutName(settings);
  // Classic shows the Dine-in preset as a stand-in only for the paper preview; the card says it is the shared receipt.
  const previewHtml = useMemo(
    () => buildRestaurantBillHtml(sample, blocks ?? restaurantPresetBlocks("dine_in"), { logo: settings.thermalLogo }),
    [sample, blocks, settings.thermalLogo],
  );

  if (!visible) return null;

  const testPrint = () => {
    void printHtmlDocument(previewHtml, paper.printable_mm, `${slipCss(paper)}${RESTAURANT_BILL_CSS}`);
  };

  return (
    <section className="mt-2 rounded-xl border-2 border-[#0073c8]/30 bg-blue-50/30 p-4" aria-label="Restaurant bill settings">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">Restaurant Bill</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            The customer bill for dine-in, takeaway, delivery and online orders. It is separate from the kitchen ticket and from the retail receipt.
          </p>
        </div>
        <button type="button" onClick={testPrint} disabled={!blocks}
          title={blocks ? "" : "Pick a layout first: the classic bill prints from Thermal Print"}
          className="h-9 shrink-0 rounded-lg bg-[#0073c8] px-3 text-[13px] font-semibold text-white hover:bg-[#005fa6] disabled:cursor-not-allowed disabled:opacity-50">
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
              </div>
            </SettingsField>
            <div className="py-1 text-[12px] text-slate-500">
              {blocks
                ? "Restaurant and cafe bills print with this layout. Retail bills are not affected."
                : "Classic prints the shared thermal receipt (set under Thermal Print). Pick a restaurant layout to get table, token, platform and Due lines laid out for restaurants."}
            </div>
          </PrintSettingsCard>
          <PrintSettingsCard title="Paper and font">
            <div className="py-1 text-[12px] text-slate-500">
              Prints {paper.printable_mm} mm wide on {settings.thermalReceiptWidth || "80mm"} paper, {paper.font_size} font. Change these under Thermal Print.
            </div>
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
          {!blocks && <div className="mt-2 text-[12px] text-slate-500">Preview shows the Dine-in layout. Classic is not changed.</div>}
        </PrintSettingsCard>
      </div>
    </section>
  );
}
