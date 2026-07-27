import { Palette } from "lucide-react";
import type { DesignerSettings } from "../designerTypes";
import { useLanguage } from "../../../../i18n";

export default function PresetPicker({
  value,
  onChange,
}: {
  value: DesignerSettings["preset"];
  onChange: (value: DesignerSettings["preset"]) => void;
}) {
  const { t } = useLanguage();
  const presets: { value: DesignerSettings["preset"]; label: string }[] = [
    { value: "minimal", label: "Minimal" },
    { value: "modern", label: "Modern" },
    { value: "minimalist", label: "Minimalist" },
    { value: "professional", label: "Professional" },
    { value: "squadraBusiness", label: "Squadra Business" },
    { value: "dotMatrix", label: "Dot Matrix" },
  ];

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0072bc] text-white">
          <Palette size={18} />
        </span>

        <div>
          <p className="text-[13px] font-bold text-slate-700">
            {t("Design Presets")}
          </p>
          <p className="text-xs font-semibold uppercase text-slate-500">
            {t("Choose template style")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-2">
        {presets.map((preset) => {
          const active = preset.value === value;

          return (
            <button
              key={preset.value}
              type="button"
              onClick={() => onChange(preset.value)}
              className={`rounded-lg border p-2 text-left transition ${
                active
                  ? "border-[#0072bc] bg-blue-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-[#0072bc]"
              }`}
            >
              <div className="flex h-[70px] items-center justify-center rounded-md bg-slate-100 text-[12px] text-slate-600">
                {t(preset.label)}
              </div>

              <div className="mt-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase text-slate-600">
                  {t(preset.label)}
                </span>

                {active && (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0072bc]" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
