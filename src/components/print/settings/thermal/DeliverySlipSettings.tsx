// Print Settings > Thermal > Delivery Slip (restaurants and cafes): the rider's copy. It prints on the thermal receipt
// paper, with the layout picked in the Select page and built in the Delivery Slip Studio.
import { useMemo, useState } from "react";
import { useCompanyName, withCompanyName } from "../../../../hooks/useCompanyName";
import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import { deliveryLayoutName, resolveDeliverySlip } from "../../../../utils/deliveryLayout";
import { DELIVERY_SLIP_CSS, buildDeliverySlipHtml } from "../../../../utils/deliverySlip";
import { DELIVERY_SAMPLE_KINDS, sampleDeliverySlip, type DeliverySampleKind } from "../../../../utils/deliverySlipSample";
import { printDeliverySlip } from "../../../../utils/kotPrint";
import PrintSettingsCard from "../cards/PrintSettingsCard";
import SettingsField from "../cards/SettingsField";
import SlipPreview from "./SlipPreview";

const SEARCH_TERMS = ["delivery", "delivery slip", "rider", "rider copy", "cod", "cash on delivery", "address"];

export default function DeliverySlipSettings({ search = "" }: { search?: string }) {
  const navigate = useNavigate();
  const { settings } = usePrintSettings();
  const [kind, setKind] = useState<DeliverySampleKind>("delivery_cod");
  const query = search.trim().toLowerCase();
  const visible = !query || SEARCH_TERMS.some((label) => label.includes(query));
  const companyName = useCompanyName();
  const cfg = useMemo(() => withCompanyName(resolveDeliverySlip(settings), companyName), [settings, companyName]);
  const sample = useMemo(() => sampleDeliverySlip(kind, cfg.company_name), [kind, cfg.company_name]);
  const html = useMemo(() => buildDeliverySlipHtml(sample, cfg, "2026-01-15T19:45:00"), [sample, cfg]);

  if (!visible) return null;

  return (
    <section className="mt-2 rounded-xl border-2 border-[#0073c8]/30 bg-blue-50/30 p-4" aria-label="Delivery slip settings">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[15px] font-bold text-slate-800">Delivery Slip (Rider Copy)</h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            The slip handed to the delivery rider: address, phone, rider PIN and the amount to collect. It prints on the
            thermal receipt paper set in the Customer Bill view.
          </p>
        </div>
        <button type="button" onClick={() => void printDeliverySlip(sample, cfg)}
          className="h-9 shrink-0 rounded-lg bg-[#0073c8] px-3 text-[13px] font-semibold text-white hover:bg-[#005fa6]">
          Test print delivery slip
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <PrintSettingsCard title="Slip layout">
          <SettingsField label="Layout">
            <div className="flex flex-wrap items-center gap-3">
              <span className="max-w-[200px] truncate text-[13px] font-semibold text-slate-700" title={deliveryLayoutName(settings)}>{deliveryLayoutName(settings)}</span>
              <button type="button" onClick={() => navigate("/settings/print/delivery-templates")} className="text-[13px] font-semibold text-[#0073c8] hover:underline">
                Select
              </button>
              <button type="button" onClick={() => navigate("/settings/print/delivery-designer")}
                className="h-8 rounded-lg border border-[#0073c8] bg-white px-3 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50">
                Open Designer
              </button>
            </div>
          </SettingsField>
          <div className="py-1 text-[12px] text-slate-500">
            The paper width, font size and header come from the Customer Bill view. Printed from the Delivery order screen.
          </div>
        </PrintSettingsCard>

        <PrintSettingsCard title="Preview">
          <div className="mb-2 inline-flex rounded-lg border border-gray-200 bg-white p-1" role="tablist" aria-label="Sample order">
            {DELIVERY_SAMPLE_KINDS.map((k) => (
              <button key={k.value} type="button" role="tab" aria-selected={kind === k.value} onClick={() => setKind(k.value)}
                className={`h-8 rounded-md px-3 text-[12px] font-semibold ${kind === k.value ? "bg-[#0073c8] text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                {k.label}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto bg-slate-100 p-3" aria-label="Delivery slip preview">
            <style>{DELIVERY_SLIP_CSS.replace(/\.slip/g, ".token-preview .slip")}</style>
            <SlipPreview html={html} cfg={cfg} />
          </div>
        </PrintSettingsCard>
      </div>
    </section>
  );
}
