import { useEffect, useRef } from "react";
import { Printer } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";
import {
  usePrintSettings,
  type PrintMode,
} from "../../context/PrintSettingsContext";

type PrinterType = PrintMode;

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (type: PrinterType) => void;
  /** Skip the chooser and print straight away in this mode (e.g. POS is always thermal). */
  forceMode?: PrinterType;
};

const OPTIONS: Array<{ value: PrinterType; label: string }> = [
  { value: "regular", label: "A4 Print" },
  { value: "thermal", label: "Thermal Print" },
  { value: "dot_matrix", label: "Dot Matrix Print" },
];

export default function PrinterTypeDialog({ open, onClose, onSelect, forceMode }: Props) {
  const { settings, saveStatus } = usePrintSettings();
  const skipDialog = Boolean(forceMode) || settings.askPrinterType === false;
  const autoSelected = useRef(false);

  // "Ask printer type" is off in Print Settings: print straight away with
  // the saved default mode instead of showing the chooser. Waits for the
  // settings fetch so a stale local copy cannot pick the wrong mode, and
  // fires once per open (StrictMode-safe).
  useEffect(() => {
    if (!open) {
      autoSelected.current = false;
      return;
    }
    if (!skipDialog || (!forceMode && saveStatus === "loading") || autoSelected.current) return;
    autoSelected.current = true;
    onSelect(forceMode ?? settings.printMode);
  }, [open, skipDialog, forceMode, saveStatus, settings.printMode, onSelect]);

  if (!open || skipDialog) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[9997] flex items-center justify-center bg-black/35 backdrop-blur-sm">
      <div className="w-[720px] max-w-[calc(100vw-32px)] rounded-xl bg-white shadow-2xl">
        <div className="px-8 pt-7">
          <h2 className="text-lg font-semibold text-[#1f2d5a]">
            Select Printer Type
          </h2>
        </div>

        <div className="flex flex-wrap justify-center gap-6 px-8 py-12">
          {OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onSelect(option.value)}
              className="inline-flex h-12 items-center justify-center gap-3 rounded-lg bg-[#0b74c4] px-7 text-base font-bold text-white transition hover:bg-[#075f9f]"
            >
              <Printer size={20} />
              {option.label}
              {settings.printMode === option.value && (
                <span className="rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                  Default
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex justify-end px-8 pb-7">
          <button
            type="button"
            onClick={onClose}
            className="text-base font-semibold text-[#0b74c4] transition hover:text-[#075f9f]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
