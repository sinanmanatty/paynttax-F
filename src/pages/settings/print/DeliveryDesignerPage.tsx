// Delivery Slip Studio (/settings/print/delivery-designer): build or edit a named layout for the rider's delivery slip.
// Same studio as the laundry slips and the restaurant bill. ?id=<template> edits a saved layout; ?from=<preset>
// starts a new one from a preset.
import { useMemo } from "react";
import { useCompanyName, withCompanyName } from "../../../hooks/useCompanyName";
import { useSearchParams } from "react-router-dom";

import SlipStudio, { type StudioDraft, type StudioRecord, type StudioSpec } from "../../../components/print/settings/thermal/SlipStudio";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { DEFAULT_DELIVERY_PRESET, resolveDeliverySlip } from "../../../utils/deliveryLayout";
import {
  DELIVERY_BLOCK_KINDS, DELIVERY_PRESETS, DELIVERY_SLIP_CSS, MAX_DELIVERY_TEMPLATES, buildDeliverySlipHtml, cleanDeliveryTemplates,
  deliveryBlockPreviewHtml, deliveryPresetBlocks,
} from "../../../utils/deliverySlip";
import { sampleDeliverySlip } from "../../../utils/deliverySlipSample";
import { slipCss } from "../../../utils/laundryPrint";
import { printHtmlDocument } from "../../../utils/printHtml";

function initialDraft(params: URLSearchParams, saved: ReturnType<typeof cleanDeliveryTemplates>): StudioDraft {
  const existing = saved.find((t) => t.id === params.get("id"));
  if (existing) return { id: existing.id, name: existing.name, blocks: existing.blocks.map((b) => ({ ...b })) };
  const preset = DELIVERY_PRESETS.find((p) => p.value === params.get("from")) ?? DELIVERY_PRESETS.find((p) => p.value === DEFAULT_DELIVERY_PRESET)!;
  return { id: null, name: `My slip (${preset.label})`, blocks: deliveryPresetBlocks(preset.value) };
}

export default function DeliveryDesignerPage() {
  const [params, setParams] = useSearchParams();
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const saved = useMemo(() => cleanDeliveryTemplates(settings.deliveryTemplates), [settings.deliveryTemplates]);
  const initial = useMemo(() => initialDraft(params, saved), [settingsReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const companyName = useCompanyName();
  const cfg = useMemo(() => withCompanyName(resolveDeliverySlip(settings), companyName), [settings, companyName]);
  const sample = useMemo(() => sampleDeliverySlip("delivery_cod", cfg.company_name), [cfg.company_name]);
  const NOW = "2026-01-15T19:45:00";

  if (!settingsReady) return <div className="flex h-screen items-center justify-center text-[14px] text-slate-500">Loading print settings...</div>;

  const spec: StudioSpec = {
    studioName: "Delivery Slip Studio",
    slipLabel: "Delivery slip",
    kinds: DELIVERY_BLOCK_KINDS,
    presets: DELIVERY_PRESETS,
    presetBlocks: deliveryPresetBlocks,
    max: MAX_DELIVERY_TEMPLATES,
    manageHint: "Select Delivery Slip Template",
    paper: cfg,
    paperLabel: `${cfg.printable_mm} mm print`,
    css: `${slipCss(cfg)}${DELIVERY_SLIP_CSS}`,
    renderBlock: (b) => deliveryBlockPreviewHtml(b, sample, cfg, NOW),
    fullHtml: (blocks) => buildDeliverySlipHtml(sample, { ...cfg, blocks }, NOW),
    warnings: (blocks) => {
      const shown = blocks.filter((b) => b.visible).map((b) => b.type);
      const out: string[] = [];
      if (!shown.includes("address")) out.push("The address is hidden: the rider will not know where to deliver.");
      if (!shown.includes("cod")) out.push("The collect box is hidden: the rider will not see what to collect.");
      return out;
    },
    paperControls: (
      <div className="text-[12px] text-slate-500">Paper width, font size and header are set in Print Settings &gt; Thermal &gt; Customer Bill. The slip prints on that paper.</div>
    ),
    sampleNote: "Sample delivery order with cash on delivery. Real slips use the order's own customer, address and total.",
    backTo: "/settings/print",
  };

  const onSave = (record: StudioRecord, use: boolean) => {
    const all = cleanDeliveryTemplates(settings.deliveryTemplates);
    const exists = all.some((t) => t.id === record.id);
    updateSetting("deliveryTemplates", exists ? all.map((t) => (t.id === record.id ? record : t)) : [...all, record]);
    if (use) {
      updateSetting("deliveryTemplateId", record.id);
      updateSetting("deliveryLayout", "custom");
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
      inUse={(id) => id !== null && settings.deliveryLayout === "custom" && settings.deliveryTemplateId === id}
      onTestPrint={(blocks) => void printHtmlDocument(buildDeliverySlipHtml(sample, { ...cfg, blocks }), cfg.printable_mm, `${slipCss(cfg)}${DELIVERY_SLIP_CSS}`)}
    />
  );
}
