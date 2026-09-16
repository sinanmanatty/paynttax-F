import { ChevronRight, Maximize, Minimize, RotateCcw, Save } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../../../i18n";

type Props = {
  categoryLabel: string;
  onReset: () => void;
  onSave: () => void;
  saveStatus?: "idle" | "saving" | "saved" | "error";
};

// Same Back / Reset / Save / Fullscreen handlers as before — the old
// standalone "Home" icon navigated to the same /settings/print/templates
// route the breadcrumb's "Invoice Templates" link now covers, so it isn't
// repeated as a second control.
export default function DesignerToolbar({
  categoryLabel,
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
    <div className="flex h-[60px] items-center justify-between gap-2 border-b border-gray-100 bg-white px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-1.5 overflow-hidden text-[13px] sm:gap-2">
        <button
          type="button"
          onClick={() => navigate("/settings/print/templates")}
          aria-label={t("Invoice Templates")}
          className="flex shrink-0 items-center gap-1 font-medium text-slate-500 transition hover:text-[#0072bc]"
        >
          <ChevronRight
            size={14}
            className={isRTL ? "" : "rotate-180"}
          />
          <span className="hidden sm:inline">{t("Invoice Templates")}</span>
        </button>

        <ChevronRight
          size={13}
          className={`hidden shrink-0 text-slate-300 sm:block ${isRTL ? "rotate-180" : ""}`}
        />

        <span className="hidden shrink-0 truncate font-semibold text-slate-800 md:inline">
          {t("Template Designer")}
        </span>

        <ChevronRight
          size={13}
          className={`hidden shrink-0 text-slate-300 md:block ${isRTL ? "rotate-180" : ""}`}
        />

        <span className="min-w-0 shrink truncate rounded-md bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-slate-600">
          {t(categoryLabel)}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        {saveStatus !== "idle" && (
          <span
            className={`hidden text-[12px] font-semibold sm:inline ${
              saveStatus === "error" ? "text-red-600" : "text-slate-400"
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
          onClick={onReset}
          aria-label={t("Reset")}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-50 sm:px-3"
        >
          <RotateCcw size={15} />
          <span className="hidden sm:inline">{t("Reset")}</span>
        </button>

        <button
          type="button"
          onClick={handleFullscreen}
          title={isFullscreen ? t("Exit fullscreen") : t("Fullscreen")}
          aria-label={isFullscreen ? t("Exit fullscreen") : t("Fullscreen")}
          className="hidden h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-slate-600 transition hover:bg-slate-50 sm:flex"
        >
          {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
        </button>

        <button
          type="button"
          onClick={onSave}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#0072bc] px-3 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#005f9e] sm:px-4"
        >
          <Save size={15} />
          <span className="hidden sm:inline">{t("Save")}</span>
        </button>
      </div>
    </div>
  );
}
