import {
  ArrowLeft,
  Home,
  Maximize,
  Minimize,
  RotateCcw,
  Save,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../../../i18n";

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
  const { t, isRTL } = useLanguage();
  const navigate = useNavigate();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => undefined);
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(() => undefined);
    }
  };

  return (
    <div className="flex h-[70px] items-center justify-between border-b bg-white px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition hover:bg-slate-100 hover:text-[#0072bc]"
          title={t("Back")}
          aria-label={t("Back")}
        >
          <ArrowLeft size={18} className={isRTL ? "rotate-180" : ""} />
        </button>

        <h1 className="text-[16px] font-semibold text-slate-600">
          {t("Template Designer")}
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
              ? t("Saving...")
              : saveStatus === "saved"
                ? t("Saved")
                : t("Save failed")}
          </span>
        )}

        <button
          type="button"
          onClick={() => navigate("/settings/print/templates")}
          className="text-slate-700 transition hover:text-[#0072bc]"
          title={t("Templates")}
          aria-label={t("Templates")}
        >
          <Home size={22} />
        </button>

        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-2 font-semibold text-[#0072bc] transition hover:text-[#005f9e]"
        >
          <RotateCcw size={18} />
          {t("Reset")}
        </button>

        <button
          type="button"
          onClick={onSave}
          className="flex items-center gap-2 rounded-lg bg-[#0072bc] px-5 py-2 font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#005f9e] hover:shadow-md active:translate-y-0"
        >
          <Save size={18} />
          {t("Save")}
        </button>

        <button
          type="button"
          onClick={handleFullscreen}
          title={isFullscreen ? t("Exit fullscreen") : t("Fullscreen")}
          aria-label={isFullscreen ? t("Exit fullscreen") : t("Fullscreen")}
          className="text-slate-700 transition hover:text-[#0072bc]"
        >
          {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
        </button>
      </div>
    </div>
  );
}
