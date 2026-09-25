import { Printer } from "lucide-react";
import { backdropDismiss } from "../../utils/backdropDismiss";

type PrinterType = "regular" | "thermal";

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (type: PrinterType) => void;
};

export default function PrinterTypeDialog({ open, onClose, onSelect }: Props) {
  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-[9997] flex items-center justify-center bg-black/35 backdrop-blur-sm">
      <div className="w-[720px] max-w-[calc(100vw-32px)] rounded-xl bg-white shadow-2xl">
        <div className="px-8 pt-7">
          <h2 className="text-lg font-semibold text-[#1f2d5a]">
            Select Printer Type
          </h2>
        </div>

        <div className="flex flex-wrap justify-center gap-6 px-8 py-12">
          <button
            type="button"
            onClick={() => onSelect("regular")}
            className="inline-flex h-12 items-center justify-center gap-3 rounded-lg bg-[#0b74c4] px-7 text-base font-bold text-white transition hover:bg-[#075f9f]"
          >
            <Printer size={20} />
            A4 Print
          </button>

          <button
            type="button"
            onClick={() => onSelect("thermal")}
            className="inline-flex h-12 items-center justify-center gap-3 rounded-lg bg-[#0b74c4] px-7 text-base font-bold text-white transition hover:bg-[#075f9f]"
          >
            <Printer size={20} />
            Thermal Print
          </button>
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
