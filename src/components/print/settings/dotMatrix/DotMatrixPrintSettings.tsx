import { useNavigate } from "react-router-dom";

import PrintSettingsCard from "../cards/PrintSettingsCard";

// Dot Matrix content stays fully designer-driven (DotMatrixPrintPreview.tsx
// never reads PrintSettingsContext) — this tab intentionally has no global
// content toggles, only template navigation. Default-mode status is shown
// by the PrintModeCard in the workspace header, not repeated here.
export default function DotMatrixPrintSettings({
  search = "",
}: {
  search?: string;
}) {
  const navigate = useNavigate();

  const query = search.trim().toLowerCase();
  const cardMatches = (...labels: string[]) =>
    !query || labels.some((label) => label.toLowerCase().includes(query));

  if (!cardMatches("Dot Matrix Template", "Template")) {
    return (
      <p className="text-[13px] text-slate-400">
        No print settings match "{search}".
      </p>
    );
  }

  return (
    <div className="max-w-[560px]">
      <PrintSettingsCard
        title="Dot Matrix Template"
        description="Content is fully controlled by the template designer"
      >
        <div className="flex flex-wrap items-center gap-6 py-1.5">
          <button
            type="button"
            onClick={() =>
              navigate("/settings/print/dot-matrix-templates")
            }
            className="text-[13px] font-semibold text-[#0073c8]"
          >
            Select Template
          </button>
          <button
            type="button"
            onClick={() => navigate("/settings/print/dot-matrix-designer")}
            className="h-9 rounded-lg border border-[#0073c8] px-4 text-[13px] font-semibold text-[#0073c8] hover:bg-blue-50"
          >
            Open Designer
          </button>
        </div>
      </PrintSettingsCard>
    </div>
  );
}
