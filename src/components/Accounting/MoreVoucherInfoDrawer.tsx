import { useEffect } from "react";
import { X } from "lucide-react";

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
  if (!open) return null;

  const update = <K extends keyof MoreVoucherInfo>(key: K, nextValue: MoreVoucherInfo[K]) => {
    onChange({ ...value, [key]: nextValue });
  };

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  return (
    <div className="fixed inset-0 z-1000 flex justify-end bg-black/30 backdrop-blur-[2px]">
      <aside className="flex h-full w-full max-w-142.5 flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between bg-[#24395d] px-11 py-4 text-white">
          <h2 className="text-lg font-bold">More Info</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-md transition hover:bg-white/10"
          >
            <X size={22} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-11 py-5">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">Date</span>
            <input
              type="date"
              value={value.date}
              onChange={(e) => update("date", e.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">Series</span>
            <select
              value={value.series}
              onChange={(e) => update("series", e.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
            >
              {seriesOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">User</span>
            <div className="relative">
              <input
                value={value.user}
                onChange={(e) => update("user", e.target.value)}
                placeholder="User"
                className="h-10 w-full rounded-md border border-slate-300 px-3 pr-20 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
              />
              {value.user && (
                <button
                  type="button"
                  onClick={() => update("user", "")}
                  className="absolute right-9 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md bg-rose-100 text-rose-500 hover:bg-rose-200"
                >
                  <X size={16} />
                </button>
              )}
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">▾</span>
            </div>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">Employee</span>
            <select
              value={value.employee}
              onChange={(e) => update("employee", e.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
            >
              <option value="">— None —</option>
              {employees.map((e) => (
                <option key={e.id} value={e.name}>{e.name}</option>
              ))}
            </select>
          </label>
        </div>

        <footer className="bg-[#24395d] px-11 py-4">
          <div className="flex items-center justify-between gap-5">
            <button
              type="button"
              onClick={onClose}
              className="h-11 min-w-42.5 rounded-md bg-[#087ec4] text-sm font-bold text-white transition hover:bg-[#056ca9]"
            >
              Done
            </button>
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-white">
              <input
                type="checkbox"
                checked={value.keepSameInfo}
                onChange={(e) => update("keepSameInfo", e.target.checked)}
                className="h-5 w-5 rounded border-white/70"
              />
              Keep the same info for next voucher
            </label>
          </div>
        </footer>
      </aside>
    </div>
  );
}
