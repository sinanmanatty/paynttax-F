// First-time Laundry setup: until it is done, every Laundry page shows this one step instead,
// so no order, price, service or add-on is created without tax choice and order numbering.
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Shirt } from "lucide-react";
import api from "../../api/api";
import { selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { useAuthStore } from "../../store/authStore";
import { apiErrorMessage } from "../../utils/apiError";
import { getTenantId } from "../../utils/tenant";
import { LaundryShell, btnPrimary, cardCls } from "./LaundryCommon";

// Companies already known to be set up, so moving between pages does not flash a loading state.
const readyTenants = new Set<string>();

type GateState = "checking" | "needed" | "ready";

export default function LaundrySetupGate({ children }: { children: ReactNode }) {
  const tenant = String(getTenantId() ?? "");
  const [state, setState] = useState<GateState>(readyTenants.has(tenant) ? "ready" : "checking");

  useEffect(() => {
    if (readyTenants.has(tenant)) return;
    let active = true;
    laundryApi.setupStatus()
      .then((status: LaundryAny) => {
        if (!active) return;
        if (status?.seeded === false) {
          setState("needed");
          return;
        }
        readyTenants.add(tenant);
        setState("ready");
      })
      // The pages and the server still enforce setup, so a failed check must not lock the shop out.
      .catch(() => { if (active) setState("ready"); });
    return () => { active = false; };
  }, [tenant]);

  if (state === "ready") return <>{children}</>;
  if (state === "checking") {
    return <LaundryShell page="laundry" tabs={null} title="Laundry"><p className="text-sm text-slate-500">Loading…</p></LaundryShell>;
  }
  return <SetupStep onDone={() => { readyTenants.add(tenant); setState("ready"); }} />;
}

function SetupStep({ onDone }: { onDone: () => void }) {
  const isAdmin = useAuthStore((s) => s.role) === "admin";
  const navigate = useNavigate();
  const [taxes, setTaxes] = useState<LaundryAny[]>([]);
  const [charge, setCharge] = useState<"none" | "tax" | null>(null);
  const [taxId, setTaxId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    api.get("/tax")
      .then((r) => setTaxes((r.data?.data || r.data || []).filter((t: LaundryAny) => String(t.status ?? "Active").toLowerCase() === "active")))
      .catch(() => setTaxes([]));
  }, [isAdmin]);

  const ready = charge === "none" || (charge === "tax" && !!taxId);
  const start = async () => {
    setBusy(true);
    try {
      await laundryApi.seed(charge === "tax" ? Number(taxId) : null);
      toast.success("Laundry is ready. Now enter your prices.");
      onDone();
      navigate("/laundry/masters/price-list");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Setup failed."));
      setBusy(false);
    }
  };

  const option = (value: "none" | "tax", title: string, help: string) => (
    <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${charge === value ? "border-[#0146AD] bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
      <input type="radio" name="laundry-tax" className="mt-1" checked={charge === value} onChange={() => setCharge(value)} />
      <span><span className="block text-sm font-semibold text-[#102c57]">{title}</span>
        <span className="block text-xs text-slate-500">{help}</span></span>
    </label>
  );

  return (
    <LaundryShell page="laundry" tabs={null} title="Set up your laundry" subtitle="One step, needed once, before you take orders.">
      <div className={`${cardCls} mx-auto max-w-xl space-y-4 p-5`}>
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-blue-50 p-2 text-[#0146AD]"><Shirt size={22} aria-hidden="true" /></span>
          <p className="text-sm text-slate-600">This adds the usual services, garments and add-ons and starts your order numbering. No prices are filled in; you enter them next.</p>
        </div>
        {isAdmin ? (
          <>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold text-[#102c57]">Do you charge tax on laundry services?</legend>
              {option("none", "No tax", "Choose this if your business is not registered for GST / VAT.")}
              {option("tax", "Yes, charge tax", "Choose this if you are registered. Pick the tax from your Tax Master.")}
            </fieldset>
            {charge === "tax" ? (
              taxes.length ? (
                <Select className={selectCls} aria-label="Tax on services" value={taxId} onChange={(e) => setTaxId(e.target.value)}>
                  <option value="">Select tax</option>
                  {taxes.map((t: LaundryAny) => <option key={t.id} value={t.id}>{t.tax_name ?? t.name} ({t.sales_rate ?? t.rate}%)</option>)}
                </Select>
              ) : (
                <p className="text-sm text-amber-700">No tax found. <Link className="font-semibold underline" to="/creation/tax-tax-models">Create one in Tax Master</Link>, then come back.</p>
              )
            ) : null}
            <button type="button" className={`${btnPrimary} w-full`} disabled={!ready || busy} onClick={() => void start()}>
              {busy ? "Setting up…" : "Start using Laundry"}
            </button>
          </>
        ) : (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Laundry setup is not finished yet. Ask your company admin to sign in and complete it.</p>
        )}
      </div>
    </LaundryShell>
  );
}
