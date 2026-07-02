import { Palette } from "lucide-react";
import type { DesignerSettings } from "../designerTypes";

export default function PresetPicker({
  value,
  onChange,
}: {
  value: DesignerSettings["preset"];
  onChange: (value: DesignerSettings["preset"]) => void;
}) {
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
          <p className="text-sm font-bold text-slate-700">Design Presets</p>
          <p className="text-xs font-semibold uppercase text-slate-500">
            Choose template style
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3">
        {presets.map((preset) => {
          const active = preset.value === value;

          return (
            <button
              key={preset.value}
              type="button"
              onClick={() => onChange(preset.value)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? "border-[#0072bc] bg-blue-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-[#0072bc]"
              }`}
            >
              <div className="flex h-[90px] items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-600">
                {preset.label}
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-600">
                  {preset.label}
                </span>

                {active && (
                  <span className="h-3 w-3 rounded-full bg-[#0072bc]" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
