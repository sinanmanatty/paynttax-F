import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Printer } from "lucide-react";

import CommonModal from "../CommonModal";
import ConfirmDialog from "../../common/ConfirmDialog";
import { useUiClickSound } from "../../../hooks/useUiClickSound";
import { closePrintJob, retryPrintJob } from "../../../services/creations/kotMasterService";
import {
  printSlipPicture, slipEvent, slipReason, slipTitle, type KitchenPrintState, type SlipProblem,
} from "../../../utils/kitchenPrint";

type Props = {
  /** From the floor state; null before its first answer. */
  state: KitchenPrintState | null;
  /** Ask the floor state again. */
  onChanged: () => Promise<void>;
  /** Printable width of this till's paper. A phone has none, so it offers no "Print here". */
  tillPaperMm?: number;
};

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const small = "h-9 rounded-md px-3 text-sm font-semibold disabled:opacity-50";

/** Kitchen slips that need a person: the outlet's print PC is offline, or a slip is not on paper. */
export default function KitchenPrintAlerts({ state, onChanged, tillPaperMm }: Props) {
  const { playNewOrder } = useUiClickSound();
  const [open, setOpen] = useState(false);
  const [askAll, setAskAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const problems = state?.problems ?? [];
  const offline = Boolean(state?.live && !state.online);

  // Loud once for every new slip and every outage, not at every answer.
  const known = useRef<Set<number | "offline">>(new Set());
  useEffect(() => {
    const now = new Set<number | "offline">([...(offline ? (["offline"] as const) : []), ...(state?.problems ?? []).map((p) => p.id)]);
    const isNew = [...now].some((id) => !known.current.has(id));
    known.current = now;
    if (!isNew) return;
    playNewOrder();
    try {
      navigator.vibrate?.([200, 100, 200, 100, 200]);
    } catch {
      // Vibration is a nicety.
    }
  }, [state, offline, playNewOrder]);

  useEffect(() => {
    if (problems.length === 0) setOpen(false); // the next problem rings, it does not throw a window at the cashier
  }, [problems.length]);

  const act = async (run: () => Promise<unknown>, done: string, lost: string) => {
    setBusy(true);
    try {
      await run();
      toast.success(done);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : lost, { duration: 12000 });
    } finally {
      await onChanged();
      setBusy(false);
    }
  };
  const again = (p: SlipProblem) => act(() => retryPrintJob(p.id), `Sent to the ${p.kitchen_name || "kitchen"} printer`, "No answer from the server. Try again.");
  const told = (list: SlipProblem[]) =>
    act(async () => {
      for (const p of list) await closePrintJob(p.id);
    }, "Taken off the list", "No answer from the server. Try again.");
  const here = (p: SlipProblem, mm: number) =>
    act(async () => {
      const { picture } = (await closePrintJob(p.id, mm > 50 ? 80 : 58)).data.data;
      await printSlipPicture(picture, mm);
    }, "Printed here. Take it to the kitchen", `No answer from the server. If it is gone from the list, tell the kitchen: ${slipTitle(p)}`);

  if (!offline && problems.length === 0) return null;
  const count = `${problems.length} kitchen slip${problems.length === 1 ? "" : "s"} not printed`;

  return (
    <>
      <div role="alert" className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 bg-red-700 px-4 py-2.5 text-white">
        <Printer size={20} className="shrink-0 animate-pulse" aria-hidden="true" />
        <p className={`min-w-0 flex-1 text-sm lg:text-base ${offline ? "basis-60" : ""}`}>
          <b>{offline ? "Print agent offline." : count}</b>
          {offline && <span> Kitchen slips are not printing. Start the print PC, or tell the kitchen.</span>}
        </p>
        {problems.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} className={`h-9 shrink-0 rounded-md bg-white px-3 text-sm font-bold text-red-700 hover:bg-red-50 ${offline ? "max-sm:grow" : ""}`}>
            {offline ? count : "Show"}
          </button>
        )}
      </div>

      <CommonModal open={open && problems.length > 0} onClose={() => setOpen(false)} title="Kitchen slips not printed" width="max-w-2xl">
        <ul className="max-h-[60vh] divide-y divide-slate-200 overflow-y-auto">
          {problems.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-bold text-slate-900">{slipTitle(p)}</p>
                <p className="text-sm text-slate-700">{slipEvent(p)}, {time(p.created_at)}</p>
                <p className="text-sm text-red-700">{slipReason(p)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {state?.live && p.status !== "queued" && (
                  <button type="button" disabled={busy} onClick={() => void again(p)} className={`${small} bg-[#0D47A1] text-white hover:bg-[#0b3c89]`}>
                    Print again
                  </button>
                )}
                {tillPaperMm !== undefined && (
                  <button type="button" disabled={busy} onClick={() => void here(p, tillPaperMm)} className={`${small} border border-slate-300 text-slate-800 hover:bg-slate-50`}>
                    Print here
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => void told([p])} className={`${small} border border-slate-300 text-slate-800 hover:bg-slate-50`}>
                  Kitchen told
                </button>
              </div>
            </li>
          ))}
        </ul>
        {problems.length > 1 && (
          <button type="button" disabled={busy} onClick={() => setAskAll(true)} className={`${small} mt-3 border border-slate-300 text-slate-800 hover:bg-slate-50`}>
            Kitchen told about all {problems.length}
          </button>
        )}
      </CommonModal>
      <ConfirmDialog
        open={askAll}
        title="Kitchen told about all?"
        message={`${problems.length} slips leave the list and will not print any more.`}
        confirmLabel="Yes, all told"
        cancelLabel="Back"
        onCancel={() => setAskAll(false)}
        onConfirm={() => {
          setAskAll(false);
          void told(problems);
        }}
      />
    </>
  );
}
