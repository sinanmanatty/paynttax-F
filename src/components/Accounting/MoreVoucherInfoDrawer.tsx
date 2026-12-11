import { useEffect } from "react";
import { X } from "lucide-react";
import Select from "../common/Select";

export type MoreVoucherInfo = {
  date: string;
  series: string;
  user: string;
  employee: string;
  keepSameInfo: boolean;
};

type Props = {
  open: boolean;
  value: MoreVoucherInfo;
  onChange: (value: MoreVoucherInfo) => void;
  onClose: () => void;
  employees?: { id: number; name: string }[];
  seriesOptions?: string[];
};

export default function MoreVoucherInfoDrawer({
  open,
  value,
  onChange,
  onClose,
  employees = [],
  seriesOptions = ["PAYMENT", "RECEIPT", "JOURNAL", "CONTRA"],
}: Props) {
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const update = <K extends keyof MoreVoucherInfo>(key: K, nextValue: MoreVoucherInfo[K]) => {
    onChange({ ...value, [key]: nextValue });
  };

  return (
    <>
      <button
        type="button"
        aria-label="Close more info"
        onClick={onClose}
        className="fixed inset-0 z-40 cursor-default bg-black/30 backdrop-blur-sm"
      />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-[470px] max-w-full flex-col bg-white font-sans shadow-xl">
        <header className="flex h-13 items-center justify-between bg-[#24395d] px-4 text-white">
          <h2 className="text-base font-semibold">More Info</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Date</label>
            <input
              type="date"
              value={value.date}
              onChange={(e) => update("date", e.target.value)}
              className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#263955] outline-none focus:border-[#0146AD] bg-white"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Series</label>
            <Select
              value={value.series}
              onChange={(e) => update("series", e.target.value)}
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#0146AD]"
            >
              {seriesOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">User ID</label>
            <input
              readOnly
              value={value.user}
              className="h-9 w-full rounded-md border border-slate-300 bg-gray-50 px-3 text-sm text-gray-400 cursor-not-allowed outline-none"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Employee</label>
            <Select
              value={value.employee}
              onChange={(e) => update("employee", e.target.value)}
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-gray-700 outline-none focus:border-[#0146AD]"
            >
              <option value="">— None —</option>
              {employees.map((e) => (
                <option key={e.id} value={e.name}>{e.name}</option>
              ))}
            </Select>
          </div>
        </div>

        <footer className="flex items-center gap-4 bg-[#24395d] p-4 text-white">
          <button
            type="button"
            onClick={onClose}
            className="h-10 min-w-40 rounded-md bg-[#0146AD] px-6 text-sm font-semibold hover:bg-[#003f98]"
          >
            Done
          </button>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={value.keepSameInfo}
              onChange={(e) => update("keepSameInfo", e.target.checked)}
              className="h-4 w-4 accent-[#0146AD]"
            />
            Keep the same info for next voucher
          </label>
        </footer>
      </aside>
    </>
  );
}
