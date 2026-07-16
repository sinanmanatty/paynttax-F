import { ArrowLeft, Home, Maximize, Minimize, RotateCcw, Save } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

type Props = {
  onReset: () => void;
  onSave: () => void;
  saveStatus?: "idle" | "saving" | "saved" | "error";
};

export default function DesignerToolbar({
  onReset,
  onSave,
  saveStatus = "idle",
}: Props) {
  const navigate = useNavigate();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => undefined);
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => undefined);
    }
  };

  return (
    <div className="flex h-[70px] items-center justify-between border-b bg-white px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition hover:bg-slate-100 hover:text-[#0072bc]"
          title="Back"
          aria-label="Back"
        >
          <ArrowLeft size={18} />
        </button>

        <h1 className="text-[16px] font-semibold text-slate-600">
          Template Designer
        </h1>
      </div>

      <div className="flex items-center gap-5">
        {saveStatus !== "idle" && (
          <span
            className={`text-sm font-semibold ${
              saveStatus === "error" ? "text-red-600" : "text-slate-500"
            }`}
          >
            {saveStatus === "saving"
              ? "Saving..."
              : saveStatus === "saved"
                ? "Saved"
                : "Save failed"}
          </span>
        )}

        <button
          type="button"
          onClick={() => navigate("/settings/print/templates")}
          className="text-slate-700 transition hover:text-[#0072bc]"
        >
          <Home size={22} />
        </button>

        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-2 font-semibold text-[#0072bc] transition hover:text-[#005f9e]"
        >
          <RotateCcw size={18} />
          Reset
        </button>

        <button
          type="button"
          onClick={onSave}
          className="flex items-center gap-2 rounded-lg bg-[#0072bc] px-5 py-2 font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#005f9e] hover:shadow-md active:translate-y-0"
        >
          <Save size={18} />
          Save
        </button>

        <button
          type="button"
          onClick={handleFullscreen}
          title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          className="text-slate-700 transition hover:text-[#0072bc]"
        >
          {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
        </button>
      </div>
    </div>
  );
}
