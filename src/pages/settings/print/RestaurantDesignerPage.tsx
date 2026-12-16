// Restaurant Bill Studio (/settings/print/restaurant-designer): build or edit a named layout for the customer bill of
// a restaurant or cafe. Same studio as the laundry slips. ?id=<template> edits a saved layout; ?from=<preset> starts a
// new one from a preset.
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import SlipStudio, { type StudioDraft, type StudioRecord, type StudioSpec } from "../../../components/print/settings/thermal/SlipStudio";
import { restaurantSlipPaper } from "../../../components/print/templates/thermal/RestaurantBillSlip";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { slipCss } from "../../../utils/laundryPrint";
import { printHtmlDocument } from "../../../utils/printHtml";
import { resizeLogo } from "../../../utils/resizeLogo";
import { DEFAULT_BILL_PRESET } from "../../../utils/restaurantBillLayout";
import { RESTAURANT_SAMPLE_KINDS, restaurantSampleBill, type RestaurantSampleKind } from "../../../utils/restaurantBillSample";
import {
  MAX_RESTAURANT_TEMPLATES, RESTAURANT_BILL_CSS, RESTAURANT_BLOCK_KINDS, RESTAURANT_PRESETS, buildRestaurantBillHtml, cleanRestaurantTemplates,
  restaurantBlockPreviewHtml, restaurantPresetBlocks,
} from "../../../utils/restaurantBillSlip";

const select = "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-[14px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";

function initialDraft(params: URLSearchParams, saved: ReturnType<typeof cleanRestaurantTemplates>): StudioDraft {
  const existing = saved.find((t) => t.id === params.get("id"));
  if (existing) return { id: existing.id, name: existing.name, blocks: existing.blocks.map((b) => ({ ...b })) };
  const preset = RESTAURANT_PRESETS.find((p) => p.value === params.get("from")) ?? RESTAURANT_PRESETS.find((p) => p.value === DEFAULT_BILL_PRESET)!;
  return { id: null, name: `My bill (${preset.label})`, blocks: restaurantPresetBlocks(preset.value) };
}

/** Waits for the saved print settings, then opens the studio with the layout to edit. */
export default function RestaurantDesignerPage() {
  const [params, setParams] = useSearchParams();
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const [kind, setKind] = useState<RestaurantSampleKind>("dine_in");
  const saved = useMemo(() => cleanRestaurantTemplates(settings.restaurantBillTemplates), [settings.restaurantBillTemplates]);
  const initial = useMemo(() => initialDraft(params, saved), [settingsReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const paper = restaurantSlipPaper(settings);
  const companyName = settings.thermalHeaderText || "Your Restaurant";
  const sample = useMemo(() => restaurantSampleBill(kind, companyName), [kind, companyName]);
  const logo = settings.thermalLogo || "";
  const opts = { logo: settings.thermalLogo, footer: settings.thermalFooterText };
  const css = `${slipCss(paper)}${RESTAURANT_BILL_CSS}`;

  if (!settingsReady) return <div className="flex h-screen items-center justify-center text-[14px] text-slate-500">Loading print settings...</div>;

  const spec: StudioSpec = {
    studioName: "Restaurant Bill Studio",
    slipLabel: "Customer bill",
    kinds: RESTAURANT_BLOCK_KINDS,
    presets: RESTAURANT_PRESETS,
    presetBlocks: restaurantPresetBlocks,
    max: MAX_RESTAURANT_TEMPLATES,
    manageHint: "Select Restaurant Template",
    paper,
    paperLabel: `${settings.thermalReceiptWidth || "80mm"} paper · ${paper.printable_mm} mm print`,
    css,
    renderBlock: (b) => restaurantBlockPreviewHtml(b, sample, opts),
    fullHtml: (blocks) => buildRestaurantBillHtml(sample, blocks, opts),
    warnings: (blocks) => {
      const shown = blocks.filter((b) => b.visible).map((b) => b.type);
      const out: string[] = [];
      if (!shown.includes("items")) out.push("The item table is hidden: the bill will not list what was ordered.");
      if (!shown.includes("grand_total")) out.push("The grand total is hidden.");
      return out;
    },
    paperControls: (
      <>
        <label className="block text-[13px] text-slate-600">Sample order
          <select value={kind} onChange={(e) => setKind(e.target.value as RestaurantSampleKind)} className={select}>
            {RESTAURANT_SAMPLE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </label>
        <label className="block text-[13px] text-slate-600">Paper size
          <select value={settings.thermalReceiptWidth} onChange={(e) => updateSetting("thermalReceiptWidth", e.target.value as typeof settings.thermalReceiptWidth)} className={select}>
            {["58mm", "80mm"].map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
        </label>
        <label className="block text-[13px] text-slate-600">Base font size
          <select value={settings.thermalFontSize} onChange={(e) => updateSetting("thermalFontSize", e.target.value as typeof settings.thermalFontSize)} className={select}>
            <option value="small">Small</option>
            <option value="normal">Normal</option>
            <option value="large">Large</option>
          </select>
        </label>
        <div className="text-[12px] text-slate-500">Applies to the restaurant bill and saves at once. The logo and footer are set in Thermal.</div>
      </>
    ),
    sampleNote: "Sample order. Real prints use the order's own details.",
    logo,
    onLogo: (file) => {
      if (!file) updateSetting("thermalLogo", "");
      else void resizeLogo(file).then((image) => updateSetting("thermalLogo", image)).catch(() => undefined);
    },
    backTo: "/settings/print",
  };

  const onSave = (record: StudioRecord, use: boolean) => {
    const all = cleanRestaurantTemplates(settings.restaurantBillTemplates);
    const exists = all.some((t) => t.id === record.id);
    updateSetting("restaurantBillTemplates", exists ? all.map((t) => (t.id === record.id ? record : t)) : [...all, record]);
    if (use) {
      updateSetting("restaurantBillTemplateId", record.id);
      updateSetting("restaurantBillLayout", "custom");
    }
  };

  return (
    <SlipStudio
      spec={spec}
      initial={initial}
      savedCount={saved.length}
      ready={settingsReady}
      onSave={onSave}
      onCreated={(id) => setParams({ id }, { replace: true })}
      inUse={(id) => id !== null && settings.restaurantBillLayout === "custom" && settings.restaurantBillTemplateId === id}
      onTestPrint={(blocks) => void printHtmlDocument(buildRestaurantBillHtml(sample, blocks, opts), paper.printable_mm, css)}
    />
  );
}
