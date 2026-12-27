import { useEffect, useMemo, useState } from "react";
import { X, Store, ArrowDownToLine, ArrowUpFromLine, Lock, Printer, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { formatMoney, currencyCode } from "../../../utils/currency";
import { utcDate, type TillShift } from "../../../services/billing/tillService";
import { rememberedCounterId, type TillState } from "./useTill";
import { ZReportView, printZReport } from "./ZReport";

export const tillError = (error: any, fallback: string) => {
  const detail = error?.response?.data?.detail;
  return typeof detail === "string" ? detail : error?.message && !error?.response ? error.message : fallback;
};

const amountOf = (text: string) => {
  const n = Number(String(text).replace(/,/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

function Shell({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4" role="dialog" aria-label={title}>
      <div className={`flex max-h-[92vh] w-full ${wide ? "max-w-3xl" : "max-w-md"} flex-col overflow-hidden rounded-xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <Store className="text-blue-600" size={18} />
            <h3 className="text-base font-semibold text-gray-800">{title}</h3>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded p-1 text-gray-500 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

/** Pick this computer's counter and open it with the cash in the drawer. */
export function OpenCounterModal({ till, open, onClose }: { till: TillState; open: boolean; onClose: () => void }) {
  const [counterId, setCounterId] = useState<number | null>(null);
  const [cash, setCash] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    void till.refresh();
    setCash("");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const free = till.activeCounters.filter((c) => !c.open_shift);
    const remembered = rememberedCounterId();
    setCounterId((current) => {
      if (current && free.some((c) => c.id === current)) return current;
      if (remembered && free.some((c) => c.id === remembered)) return remembered;
      return free.length === 1 ? free[0].id : null;
    });
  }, [open, till.activeCounters]);

  if (!open) return null;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const amount = cash.trim() === "" ? 0 : amountOf(cash);
    if (!counterId) return toast.error("Choose your counter");
    if (!Number.isFinite(amount) || amount < 0) return toast.error("Enter the cash in the drawer (0 or more)");
    setBusy(true);
    try {
      const shift = await till.open(counterId, amount);
      toast.success(`${shift.counter_name} is open`);
      onClose();
    } catch (error) {
      toast.error(tillError(error, "Could not open the counter. Try again."));
      void till.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Open your counter" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-sm">
        <p className="text-gray-600">Choose the counter you bill on and count the cash in its drawer.</p>
        <div className="space-y-2" role="radiogroup" aria-label="Counter">
          {till.activeCounters.length === 0 && <p className="text-gray-500">No counters are set up for your branch.</p>}
          {till.activeCounters.map((c) => {
            const busyBy = c.open_shift;
            const opened = busyBy ? utcDate(busyBy.opened_at) : null;
            return (
              <label
                key={c.id}
                className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 ${
                  busyBy ? "cursor-not-allowed bg-gray-50 text-gray-400" : counterId === c.id ? "border-blue-500 bg-blue-50" : "hover:bg-gray-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="counter"
                    disabled={Boolean(busyBy)}
                    checked={counterId === c.id}
                    onChange={() => setCounterId(c.id)}
                  />
                  <span className="font-medium">{c.name}</span>
                  <span className="rounded bg-gray-100 px-1.5 font-mono text-xs text-gray-600">{c.code}</span>
                </span>
                {busyBy && (
                  <span className="text-xs">
                    In use by {busyBy.opened_by}
                    {opened ? ` since ${opened.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                  </span>
                )}
              </label>
            );
          })}
        </div>
        <div>
          <label className="mb-1 block font-medium" htmlFor="till-opening">Cash in the drawer now</label>
          <input
            id="till-opening"
            className="input"
            inputMode="decimal"
            placeholder="0.00"
            value={cash}
            autoFocus
            onChange={(e) => setCash(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-md border px-4 py-2" onClick={onClose}>Later</button>
          <button type="submit" disabled={busy || !counterId} className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            {busy ? "Opening..." : "Open counter"}
          </button>
        </div>
      </form>
    </Shell>
  );
}

const DENOMINATIONS: Record<string, number[]> = {
  INR: [2000, 500, 200, 100, 50, 20, 10, 5, 2, 1],
  AED: [1000, 500, 200, 100, 50, 20, 10, 5, 1, 0.5, 0.25],
  SAR: [500, 200, 100, 50, 10, 5, 2, 1, 0.5, 0.25],
};

function DenominationCounter({ onTotal }: { onTotal: (total: number) => void }) {
  const notes = DENOMINATIONS[currencyCode()] ?? [500, 200, 100, 50, 20, 10, 5, 2, 1];
  const [counts, setCounts] = useState<Record<string, string>>({});
  const total = useMemo(
    () => Math.round(notes.reduce((sum, n) => sum + n * (parseInt(counts[n] || "0", 10) || 0), 0) * 100) / 100,
    [counts, notes],
  );
  useEffect(() => onTotal(total), [total]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg border bg-gray-50 p-3 sm:grid-cols-3">
      {notes.map((n) => (
        <label key={n} className="flex items-center justify-between gap-2 text-xs">
          <span className="w-12 text-right tabular-nums">{n} ×</span>
          <input
            className="w-16 rounded border px-1 py-0.5 text-right"
            inputMode="numeric"
            aria-label={`Count of ${n}`}
            value={counts[n] ?? ""}
            onChange={(e) => setCounts((prev) => ({ ...prev, [n]: e.target.value.replace(/\D/g, "") }))}
          />
        </label>
      ))}
    </div>
  );
}

type PanelView = "summary" | "payin" | "drop" | "close" | "closed";

/** The open counter: its money so far, cash in, cash out to the safe, and closing with the cash count. */
export function TillPanel({ till, open, onClose, companyName }: { till: TillState; open: boolean; onClose: () => void; companyName?: string }) {
  const [view, setView] = useState<PanelView>("summary");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [countByNotes, setCountByNotes] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState<TillShift | null>(null);

  useEffect(() => {
    if (!open) return;
    setView("summary");
    setAmount("");
    setReason("");
    setCountByNotes(false);
    setClosed(null);
    void till.reloadShift().catch(() => undefined);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // The counter was closed elsewhere (for example by the admin): nothing left to show here.
  useEffect(() => {
    if (open && !till.shift && view !== "closed") {
      toast("Your counter is closed. Open a counter to bill again.");
      onClose();
    }
  }, [open, till.shift, view]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;
  const shift = till.shift;
  if (view === "closed" && closed) {
    return (
      <Shell title={`${closed.counter_name} closed`} onClose={onClose} wide>
        <ZReportView shift={closed} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="flex items-center gap-1 rounded-md border px-4 py-2" onClick={() => void printZReport(closed, companyName)}>
            <Printer size={16} /> Print Z report
          </button>
          <button type="button" className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white" onClick={onClose}>Done</button>
        </div>
      </Shell>
    );
  }
  if (!shift) return null;
  const expected = shift.running_expected_cash;
  const counted = amountOf(amount);
  const difference = Number.isFinite(counted) && amount.trim() !== "" ? Math.round((counted - expected) * 100) / 100 : null;

  const moveCash = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = amountOf(amount);
    if (!Number.isFinite(value) || value <= 0) return toast.error("Enter an amount more than 0");
    if (view === "drop" && value > expected) return toast.error(`The drawer should hold only ${formatMoney(expected)}`);
    setBusy(true);
    try {
      await till.moveCash(view === "payin" ? "payin" : "drop", value, reason.trim() || undefined);
      toast.success(view === "payin" ? "Cash in recorded" : "Cash out to safe recorded");
      setView("summary");
      setAmount("");
      setReason("");
    } catch (error) {
      toast.error(tillError(error, "Could not record the cash. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const closeCounter = async (event: React.FormEvent) => {
    event.preventDefault();
    if (till.closeBlockedReason) return toast.error(till.closeBlockedReason);
    const value = amountOf(amount);
    if (amount.trim() === "" || !Number.isFinite(value) || value < 0) return toast.error("Enter the cash you counted in the drawer");
    setBusy(true);
    try {
      const result = await till.close(value, reason.trim() || undefined);
      setClosed(result);
      setView("closed");
    } catch (error) {
      toast.error(tillError(error, "Could not close the counter. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title={`${shift.counter_name} (${shift.counter_code})`} onClose={onClose} wide={view === "summary"}>
      {view === "summary" && (
        <>
          <ZReportView shift={shift} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" className="flex items-center gap-1 rounded-md border px-3 py-2 text-sm" onClick={() => void till.reloadShift()}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="flex items-center gap-1 rounded-md border px-3 py-2 text-sm" onClick={() => void printZReport(shift, companyName)}>
              <Printer size={15} /> Print X report
            </button>
            <button type="button" className="flex items-center gap-1 rounded-md border px-3 py-2 text-sm" onClick={() => setView("payin")}>
              <ArrowDownToLine size={15} /> Cash in
            </button>
            <button type="button" className="flex items-center gap-1 rounded-md border px-3 py-2 text-sm" onClick={() => setView("drop")}>
              <ArrowUpFromLine size={15} /> Cash out to safe
            </button>
            <button
              type="button"
              className="flex items-center gap-1 rounded-md bg-gray-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
              title={till.closeBlockedReason ?? undefined}
              onClick={() => (till.closeBlockedReason ? toast.error(till.closeBlockedReason) : setView("close"))}
            >
              <Lock size={15} /> Close counter
            </button>
          </div>
        </>
      )}
      {(view === "payin" || view === "drop") && (
        <form onSubmit={moveCash} className="space-y-4 text-sm">
          <p className="text-gray-600">
            {view === "payin"
              ? "Cash put into this drawer, for example change from the safe."
              : `Cash taken from this drawer to the safe. The drawer should hold ${formatMoney(expected)} now.`}
          </p>
          <div>
            <label className="mb-1 block font-medium" htmlFor="till-amount">Amount</label>
            <input id="till-amount" className="input" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block font-medium" htmlFor="till-reason">Note (optional)</label>
            <input id="till-reason" className="input" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-md border px-4 py-2" onClick={() => setView("summary")}>Back</button>
            <button type="submit" disabled={busy} className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              {busy ? "Saving..." : view === "payin" ? "Record cash in" : "Record cash out"}
            </button>
          </div>
        </form>
      )}
      {view === "close" && (
        <form onSubmit={closeCounter} className="space-y-4 text-sm">
          <p className="text-gray-600">Count the cash in the drawer and enter it. The difference is saved with the shift.</p>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={countByNotes} onChange={(e) => setCountByNotes(e.target.checked)} />
            Count by notes and coins
          </label>
          {countByNotes && <DenominationCounter onTotal={(total) => setAmount(total ? String(total) : "")} />}
          <div>
            <label className="mb-1 block font-medium" htmlFor="till-counted">Cash counted</label>
            <input id="till-counted" className="input" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <div className="flex justify-between"><span>Cash expected</span><span className="tabular-nums">{formatMoney(expected)}</span></div>
            {difference !== null && (
              <div className={`flex justify-between font-semibold ${difference === 0 ? "text-green-700" : difference < 0 ? "text-red-600" : "text-amber-600"}`}>
                <span>{difference === 0 ? "Matches" : difference < 0 ? "Short" : "Extra"}</span>
                <span className="tabular-nums">{formatMoney(Math.abs(difference))}</span>
              </div>
            )}
          </div>
          <div>
            <label className="mb-1 block font-medium" htmlFor="till-close-note">Note (optional)</label>
            <input id="till-close-note" className="input" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-md border px-4 py-2" onClick={() => setView("summary")}>Back</button>
            <button type="submit" disabled={busy} className="rounded-md bg-gray-900 px-4 py-2 font-semibold text-white disabled:opacity-50">
              {busy ? "Closing..." : "Close counter"}
            </button>
          </div>
        </form>
      )}
    </Shell>
  );
}
