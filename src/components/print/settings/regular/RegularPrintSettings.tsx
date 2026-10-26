import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import PrintSettingsCard from "../cards/PrintSettingsCard";
import { getPrintTemplates } from "../../../../services/printSettingsService";
import {
  describeTemplate,
  resolveRegularTemplate,
} from "../../../../utils/printTemplateResolution";

// Regular Print previously showed ~60 toggles that wrote into
// regular_settings.regular_panel — a blob confirmed (by a full-repo audit)
// to have zero consumers anywhere in the rendering pipeline. Everything
// below is wired to fields that are actually read by PrintRenderer.tsx /
// the invoice templates. See print_settings_final_verification.md for the
// full audit this redesign is based on.
//
// Default-mode status is shown by the PrintModeCard in the workspace
// header now, so this no longer repeats a standalone "Regular Print
// Default" toggle — only real per-mode configuration (invoice template)
// lives here.
export default function RegularPrintSettings({
  search = "",
}: {
  search?: string;
}) {
  const navigate = useNavigate();
  const { settings } = usePrintSettings();

  // Effective template for Sales ("Invoice" category) - the same resolver
  // PrintRenderer uses. With no explicit pick, a backend is_default custom
  // template (if any) wins at print time, so look that up too.
  const { template: effectiveTemplate, hasLocalSelection } =
    resolveRegularTemplate(settings, "Invoice");
  const [defaultCustomName, setDefaultCustomName] = useState<string | null>(
    null,
  );
  const [defaultCustomId, setDefaultCustomId] = useState<number | null>(null);

  useEffect(() => {
    if (hasLocalSelection) {
      setDefaultCustomId(null);
      setDefaultCustomName(null);
      return;
    }
    let cancelled = false;
    getPrintTemplates({ print_type: "sales_invoice", print_mode: "regular" })
      .then((response) => {
        if (cancelled) return;
        const def = response.data.data.find((tpl) => tpl.is_default);
        setDefaultCustomId(def ? def.id : null);
        setDefaultCustomName(def ? def.template_name : null);
      })
      .catch(() => {
        if (cancelled) return;
        setDefaultCustomId(null);
        setDefaultCustomName(null);
      });
    return () => {
      cancelled = true;
    };
  }, [hasLocalSelection]);

  const currentTemplateLabel = hasLocalSelection
    ? describeTemplate(effectiveTemplate)
    : defaultCustomId !== null
      ? describeTemplate(`custom:${defaultCustomId}`, defaultCustomName)
      : describeTemplate(effectiveTemplate);

  const query = search.trim().toLowerCase();
  const cardMatches = (...labels: string[]) =>
    !query || labels.some((label) => label.toLowerCase().includes(query));

  if (!cardMatches("Invoice Design", "Choose Invoice Design", "Template")) {
    return (
      <p className="text-[13px] text-slate-400">
        No print settings match "{search}".
      </p>
    );
  }

  return (
    <div className="max-w-[560px]">
      <PrintSettingsCard
        title="Invoice Design"
        description="Used for regular invoice printing"
      >
        <div className="flex flex-col gap-3 py-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wide text-slate-400">
              Current Template (Sales)
            </div>
            <div className="text-[14px] font-medium text-slate-700">
              {currentTemplateLabel}
            </div>
          </div>

          {/* Same behavior as the previous "Choose Invoice Design" button
              — navigates to the existing template picker route. */}
          <button
            type="button"
            onClick={() => navigate("/settings/print/templates")}
            className="h-9 rounded-lg bg-[#0073c8] px-4 text-[13px] font-semibold text-white hover:bg-[#005fa6]"
          >
            Change Template
          </button>
        </div>
      </PrintSettingsCard>
    </div>
  );
}
