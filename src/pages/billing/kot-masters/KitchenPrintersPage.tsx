import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";

import api from "../../../api/api";
import Layout from "../../../components/layout/Layout";
import Breadcrumb from "../../../components/common/Breadcrumb";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import ModuleTabs from "../../../components/common/ModuleTabs";
import Select from "../../../components/common/Select";
import Switch from "../../../components/common/Switch";
import { getAllBranches } from "../../../services/creations/branchService";
import {
  deletePrinter, getKitchenPrinting, newPairingCode, removePrintPc, savePrinter, savePrintOutlet, saveStationPrinter, testPrinter,
  type KitchenPrinter, type KitchenPrinting, type PrinterInput, type PrinterStation,
} from "../../../services/creations/kitchenPrinterService";
import { useAuthStore } from "../../../store/authStore";
import { getResponseList } from "../../../utils/apiResponse";
import KitchenPrinterForm from "./KitchenPrinterForm";

const RUN = "python paynttax_print_agent.py run";
const REFRESH_MS = 4000; // the PC comes and goes, and a test slip gets its answer
const WAIT_MINUTES = [5, 10, 15, 20, 30, 45, 60, 90, 120];

const errorText = (e: any): string => {
  const detail = e?.response?.data?.detail;
  if (Array.isArray(detail)) return detail.map((d) => String(d?.msg ?? "").replace(/^Value error, /, "")).filter(Boolean).join(". ");
  return typeof detail === "string" ? detail : "Not saved. Check the connection and try again.";
};
const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function testResult(printer: KitchenPrinter): { text: string; tone: string } {
  const test = printer.last_test;
  if (!test) return { text: "Not tested today", tone: "text-gray-500" };
  if (test.status === "printed") return { text: `Test printed, ${clock(test.printed_at ?? test.created_at)}`, tone: "text-emerald-700" };
  if (test.status === "queued" || test.status === "printing") return { text: test.error ? `Waiting. ${test.error}` : "Waiting for the print PC", tone: "text-amber-700" };
  return { text: test.error || "Test not printed", tone: "text-red-600" };
}

const Card = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section className="rounded-xl bg-white p-4 shadow-sm sm:p-5" aria-label={title}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-bold text-[#0f2440]">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);
const plain = "h-9 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const strong = "h-9 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white disabled:opacity-50";

type Question = { title: string; message: string; confirmLabel: string; run: () => Promise<unknown>; done: string };

/** Kitchen slips straight from the server to the station's printer, through one PC at the outlet. */
export default function KitchenPrintersPage() {
  const isAdmin = useAuthStore((s) => s.role) === "admin";
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [data, setData] = useState<KitchenPrinting | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<KitchenPrinter | "new" | null>(null);
  const [formError, setFormError] = useState("");
  /** `before`: when the PC of today was paired, so a new pairing shows that the code was used. */
  const [code, setCode] = useState<{ code: string; until: number; before: string | null } | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);

  // Only the answer for the outlet on screen counts, and none that was asked before the last change.
  const asked = useRef(0);
  const load = useCallback(async () => {
    const mine = ++asked.current;
    try {
      const fresh = await getKitchenPrinting(branchId);
      if (mine !== asked.current) return;
      setData(fresh);
      setLoadError("");
    } catch (e: any) {
      if (mine === asked.current) setLoadError(e?.response ? errorText(e) : "No connection. Trying again…");
    }
  }, [branchId]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => document.visibilityState !== "hidden" && void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (isAdmin) getAllBranches().then((res) => setBranches(getResponseList(res))).catch(() => setBranches([]));
  }, [isAdmin]);

  useEffect(() => {
    if (code && data && (Date.now() > code.until || data.outlet.paired_at !== code.before)) setCode(null);
  }, [data, code]);

  const change = async (run: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await run();
      if (done) toast.success(done);
      return "";
    } catch (e) {
      return errorText(e);
    } finally {
      await load();
      setBusy(false);
    }
  };
  const changeOrSay = async (run: () => Promise<unknown>, done?: string) => {
    const problem = await change(run, done);
    if (problem) toast.error(problem, { duration: 8000 });
  };

  const save = async (input: PrinterInput) => {
    const problem = await change(() => savePrinter(branchId, form && form !== "new" ? form.id : null, input), "Printer saved");
    setFormError(problem);
    if (!problem) setForm(null);
  };
  const setStation = (s: PrinterStation, changed: Partial<PrinterStation>) => {
    const next = { ...s, ...changed };
    void changeOrSay(() => saveStationPrinter(branchId, s.kitchen_id, {
      printer_id: next.printer_id, copies: next.copies, print_with_kds: next.printer_id !== null && next.print_with_kds,
    }), `${s.kitchen_name} saved`);
  };
  const pair = () => changeOrSay(async () => {
    const answer = await newPairingCode(branchId);
    setCode({ code: answer.code, until: Date.now() + answer.minutes * 60000, before: data?.outlet.paired_at ?? null });
  });

  const tabs = (
    <div className="mb-3 space-y-3">
      <Breadcrumb type="kot" label="Kitchen Printers" />
      <ModuleTabs type="kot" />
    </div>
  );
  const header = (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#0f2440]">Kitchen Printers</h1>
          <p className="text-sm text-slate-600">Orders from the POS and from waiter phones print at the station that cooks them.</p>
        </div>
        {branches.length > 1 && (
          <div className="w-56">
            <label className="label">Outlet</label>
            <Select
              className="input"
              aria-label="Outlet"
              value={String(branchId ?? data?.branch_id ?? "")}
              onChange={(e) => {
                setData(null); // never the buttons of one outlet over the printers of another
                setCode(null);
                setBranchId(Number(e.target.value));
              }}
            >
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </div>
        )}
      </header>
      {loadError && <p role="alert" className="rounded-md bg-red-700 px-3 py-2 text-sm font-semibold text-white">{loadError}</p>}
    </>
  );
  if (!data) {
    return (
      <Layout>
        {tabs}
        <div className="mx-auto max-w-5xl space-y-4 p-3 sm:p-4">
          {header}
          {!loadError && <p className="text-sm text-gray-500">Loading...</p>}
        </div>
      </Layout>
    );
  }

  const { outlet, printers, stations, blockers, kitchen_mode: mode } = data;
  const nameOf = (id: number | null) => printers.find((p) => p.id === id)?.name;

  return (
    <Layout>
      {tabs}
      <div className="mx-auto max-w-5xl space-y-4 p-3 sm:p-4">
        {header}

        <Card
          title="Direct printing"
          action={
            <Switch
              label="Direct printing"
              checked={outlet.live}
              disabled={busy || (!outlet.live && blockers.length > 0)}
              onChange={(on) => setQuestion(on ? {
                title: "Switch on direct printing?",
                message: "From the next order on, kitchen slips come out of the kitchen printers, and the POS stops opening the print window for them. Reload every POS screen that has been open since before the last update.",
                confirmLabel: "Switch on",
                run: () => savePrintOutlet(branchId, { live: true }),
                done: "Direct printing is on",
              } : {
                title: "Switch off direct printing?",
                message: "The POS prints through the browser again. Orders from waiter phones will print nowhere. Slips still waiting do not print any more and stay on the \u201cnot printed\u201d list.",
                confirmLabel: "Switch off",
                run: () => savePrintOutlet(branchId, { live: false }),
                done: "Direct printing is off",
              })}
            />
          }
        >
          {outlet.live ? (
            <p className={`text-sm font-semibold ${outlet.online ? "text-emerald-700" : "text-red-700"}`} role="status">
              {outlet.online ? "On. Kitchen slips print by themselves." : "Print agent offline. Kitchen slips are not printing."}
            </p>
          ) : (
            <p className="text-sm text-slate-600" role="status">Off. The POS prints kitchen slips through the browser. Orders from waiter phones print nowhere.</p>
          )}
          {blockers.length > 0 && (
            <div className={`mt-3 rounded-md border px-3 py-2 text-sm ${outlet.live ? "border-red-300 bg-red-50 text-red-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}>
              <p className="font-semibold">{outlet.live ? "Needs attention" : "Before you can switch it on"}</p>
              <ul className="list-disc ps-5">
                {blockers.map((b) => <li key={b}>{b}</li>)}
              </ul>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-700">
            <span>A slip that could not print within</span>
            <div className="w-32">
              <Select
                className="input"
                aria-label="How long a slip may wait"
                value={String(outlet.stale_minutes)}
                disabled={busy}
                onChange={(e) => void changeOrSay(() => savePrintOutlet(branchId, { stale_minutes: Number(e.target.value) }), "Saved")}
              >
                {[...new Set([...WAIT_MINUTES, outlet.stale_minutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </Select>
            </div>
            <span>does not print by itself any more. Staff decide.</span>
          </div>
        </Card>

        <Card
          title="Print PC"
          action={
            <div className="flex gap-2">
              <button type="button" className={outlet.paired ? plain : strong} disabled={busy} onClick={() => void pair()}>
                {outlet.paired ? "Pair another PC" : "Pair a PC"}
              </button>
              {outlet.paired && (
                <button
                  type="button"
                  className={plain}
                  disabled={busy}
                  onClick={() => setQuestion({
                    title: "Remove this print PC?",
                    message: outlet.live ? "Direct printing is switched off with it, and the PC stops printing at once." : "The PC stops printing at once. It can be paired again with a new code.",
                    confirmLabel: "Remove",
                    run: () => removePrintPc(branchId),
                    done: "Print PC removed",
                  })}
                >
                  Remove
                </button>
              )}
            </div>
          }
        >
          {outlet.paired ? (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${outlet.online ? "bg-emerald-500" : "bg-red-600"}`} />
              <b>{outlet.device_name}</b>
              <span className={outlet.online ? "text-emerald-700" : "text-red-700"}>
                {outlet.online ? "Online" : `Offline${outlet.last_seen_at ? ` since ${clock(outlet.last_seen_at)}` : ""}`}
              </span>
              {!outlet.online && (
                <span className="basis-full text-slate-700">
                  Start the print agent on that PC and leave it running: <code className="rounded bg-slate-900 px-2 py-1 font-mono text-xs text-slate-100">{RUN}</code>
                </span>
              )}
            </p>
          ) : (
            <p className="text-sm text-slate-600">One Windows PC at the counter that stays on during opening hours. It needs Python 3.9 or newer and the print agent program.</p>
          )}
          {code && (
            <div className="mt-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-slate-800" role="status">
              <p>Type this on the PC within 10 minutes. The code works once.</p>
              <p className="my-2 font-mono text-3xl font-bold tracking-widest text-[#0146AD]">{code.code}</p>
              <pre className="overflow-x-auto rounded bg-slate-900 p-3 text-xs leading-6 text-slate-100">
                {`python paynttax_print_agent.py pair --server ${api.defaults.baseURL ?? ""} --code ${code.code}`}
              </pre>
              {outlet.paired && <p className="mt-2">The PC paired now keeps printing until the new one uses this code.</p>}
            </div>
          )}
        </Card>

        <Card title="Printers" action={<button type="button" className={printers.length ? plain : strong} onClick={() => { setFormError(""); setForm("new"); }}>Add printer</button>}>
          {printers.length === 0 ? (
            <p className="text-sm text-slate-600">No printers yet. Add the first one with its IP address.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {printers.map((p) => {
                const result = testResult(p);
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-sm text-slate-600">
                        {p.connection === "lan" ? `${p.address}:${p.port}` : "USB, not supported yet"}, {p.paper_mm} mm
                        {nameOf(p.backup_printer_id) ? `, backup: ${nameOf(p.backup_printer_id)}` : ""}
                      </p>
                      <p className={`text-sm ${result.tone}`}>{result.text}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className={plain} disabled={busy || !outlet.paired} title={outlet.paired ? undefined : "Pair a PC first"} onClick={() => void changeOrSay(() => testPrinter(branchId, p.id))}>
                        Test print
                      </button>
                      <button type="button" className={plain} onClick={() => { setFormError(""); setForm(p); }} aria-label={`Edit ${p.name}`}>Edit</button>
                      <button
                        type="button"
                        className={plain}
                        disabled={busy}
                        aria-label={`Remove ${p.name}`}
                        onClick={() => setQuestion({
                          title: `Remove ${p.name}?`, message: "Slips still waiting for it do not print any more.", confirmLabel: "Remove",
                          run: () => deletePrinter(branchId, p.id), done: "Printer removed",
                        })}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Stations">
          {mode === "screen" && (
            <p className="mb-3 text-sm text-slate-600">This company uses the kitchen screen. A station prints as well only when you switch that on here.</p>
          )}
          {stations.length === 0 ? (
            <p className="text-sm text-slate-600">No kitchen stations yet. Add them under Kitchen Master.</p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {stations.map((s) => (
                <li key={s.kitchen_id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <p className="min-w-0 flex-1 basis-40 font-semibold text-slate-900">{s.kitchen_name}</p>
                  <div className="w-56">
                    <Select
                      className="input"
                      aria-label={`Printer of ${s.kitchen_name}`}
                      value={s.printer_id === null ? "" : String(s.printer_id)}
                      disabled={busy}
                      onChange={(e) => setStation(s, { printer_id: e.target.value ? Number(e.target.value) : null })}
                    >
                      <option value="">No printer</option>
                      {printers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </Select>
                  </div>
                  <div className="w-28">
                    <Select
                      className="input"
                      aria-label={`Copies for ${s.kitchen_name}`}
                      value={String(s.copies)}
                      disabled={busy || s.printer_id === null}
                      onChange={(e) => setStation(s, { copies: Number(e.target.value) })}
                    >
                      {[1, 2, 3].map((n) => <option key={n} value={n}>{n === 1 ? "1 copy" : `${n} copies`}</option>)}
                    </Select>
                  </div>
                  {mode === "screen" && (
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <Switch
                        label={`Print for ${s.kitchen_name} too`}
                        checked={s.print_with_kds}
                        disabled={busy || s.printer_id === null}
                        onChange={(on) => setStation(s, { print_with_kds: on })}
                      />
                      Print too
                    </label>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {form && (
        <KitchenPrinterForm
          printer={form === "new" ? null : form}
          others={printers.filter((p) => form === "new" || p.id !== form.id)}
          saving={busy}
          error={formError}
          onSave={(input) => void save(input)}
          onClose={() => setForm(null)}
        />
      )}
      <ConfirmDialog
        open={question !== null}
        title={question?.title}
        message={question?.message ?? ""}
        confirmLabel={question?.confirmLabel}
        cancelLabel="Cancel"
        onCancel={() => setQuestion(null)}
        onConfirm={() => {
          const q = question;
          setQuestion(null);
          if (q) void changeOrSay(q.run, q.done);
        }}
      />
    </Layout>
  );
}
