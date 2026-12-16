// Kitchen Ticket Studio (/settings/print/kot-designer): build or edit a named layout for the kitchen ticket (KOT).
// Same studio as the laundry slips and the restaurant bill. ?id=<template> edits a saved layout; ?from=<preset>
// starts a new one from a preset.
import { useMemo } from "react";
import { useCompanyName, withCompanyName } from "../../../hooks/useCompanyName";
import { useSearchParams } from "react-router-dom";

import SlipStudio, { type StudioDraft, type StudioRecord, type StudioSpec } from "../../../components/print/settings/thermal/SlipStudio";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import { DEFAULT_KOT_PRESET } from "../../../utils/kotLayout";
import { kotCss } from "../../../utils/kotPrint";
import { resolveKotPrint } from "../../../utils/kotPrintProfile";
import { SAMPLE_KOT } from "../../../utils/kotPrintSample";
import { printHtmlDocument } from "../../../utils/printHtml";
import {
  KOT_BLOCK_KINDS, KOT_PRESETS, KOT_SLIP_CSS, MAX_KOT_TEMPLATES, buildKotSlipHtml, cleanKotTemplates, kotBlockPreviewHtml, kotPresetBlocks,
} from "../../../utils/kotSlip";
import { slipCss } from "../../../utils/laundryPrint";

const select = "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-[14px] text-[#061b44] focus:border-[#0073c8] focus:outline-none focus:ring-1 focus:ring-[#0073c8]";

function initialDraft(params: URLSearchParams, saved: ReturnType<typeof cleanKotTemplates>): StudioDraft {
  const existing = saved.find((t) => t.id === params.get("id"));
  if (existing) return { id: existing.id, name: existing.name, blocks: existing.blocks.map((b) => ({ ...b })) };
  const preset = KOT_PRESETS.find((p) => p.value === params.get("from")) ?? KOT_PRESETS.find((p) => p.value === DEFAULT_KOT_PRESET)!;
  return { id: null, name: `My ticket (${preset.label})`, blocks: kotPresetBlocks(preset.value) };
}

export default function KotDesignerPage() {
  const [params, setParams] = useSearchParams();
  const { settings, updateSetting, settingsReady } = usePrintSettings();
  const saved = useMemo(() => cleanKotTemplates(settings.kotTemplates), [settings.kotTemplates]);
  const initial = useMemo(() => initialDraft(params, saved), [settingsReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const companyName = useCompanyName();
  const cfg = useMemo(() => withCompanyName(resolveKotPrint(settings), companyName), [settings, companyName]);
  const ctx = useMemo(
    () => ({ kot: SAMPLE_KOT, items: (SAMPLE_KOT.items ?? []).filter((i) => i.kitchen_id === 1), station: "Grill", cfg, now: "2026-01-15T19:45:00" }),
    [cfg],
  );

  if (!settingsReady) return <div className="flex h-screen items-center justify-center text-[14px] text-slate-500">Loading print settings...</div>;

  const spec: StudioSpec = {
    studioName: "Kitchen Ticket Studio",
    slipLabel: "Kitchen ticket",
    kinds: KOT_BLOCK_KINDS,
    presets: KOT_PRESETS,
    presetBlocks: kotPresetBlocks,
    max: MAX_KOT_TEMPLATES,
    manageHint: "Select Kitchen Ticket Template",
    paper: cfg,
    paperLabel: `${cfg.paper} paper · ${cfg.printable_mm} mm print`,
    css: `${slipCss(cfg)}${KOT_SLIP_CSS}`,
    renderBlock: (b) => kotBlockPreviewHtml(b, ctx),
    fullHtml: (blocks) => buildKotSlipHtml(ctx, blocks),
    warnings: (blocks) => {
      const shown = blocks.filter((b) => b.visible).map((b) => b.type);
      const out: string[] = [];
      if (!shown.includes("items")) out.push("The items are hidden: the kitchen will not see what to cook.");
      if (!shown.includes("kot_no")) out.push("The KOT number is hidden: tickets cannot be matched to the order.");
      return out;
    },
    paperControls: (
      <>
        <label className="block text-[13px] text-slate-600">Base font size
          <select value={cfg.font_size} onChange={(e) => updateSetting("kotFontSize", e.target.value as typeof settings.kotFontSize)} className={select}>
            <option value="small">Small</option>
            <option value="normal">Normal</option>
            <option value="large">Large</option>
          </select>
        </label>
        <div className="text-[12px] text-slate-500">Printer, paper size and copies are set in Print Settings &gt; Thermal &gt; Kitchen Ticket. The order type, customer, waiter, notes and printed-at switches there still hide their parts.</div>
      </>
    ),
    sampleNote: "Sample ticket for one station. Real tickets use the order's own items, one ticket per station.",
    backTo: "/settings/print",
  };

  const onSave = (record: StudioRecord, use: boolean) => {
    const all = cleanKotTemplates(settings.kotTemplates);
    const exists = all.some((t) => t.id === record.id);
    updateSetting("kotTemplates", exists ? all.map((t) => (t.id === record.id ? record : t)) : [...all, record]);
    if (use) {
      updateSetting("kotTemplateId", record.id);
      updateSetting("kotLayout", "custom");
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
      inUse={(id) => id !== null && settings.kotLayout === "custom" && settings.kotTemplateId === id}
      onTestPrint={(blocks) => void printHtmlDocument(buildKotSlipHtml(ctx, blocks), cfg.printable_mm, kotCss({ ...cfg, blocks }))}
    />
  );
}
