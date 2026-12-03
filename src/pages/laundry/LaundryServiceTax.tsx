// Tax on all Laundry services (Settings > Pricing). Applies at once, with its own confirm step;
// the page's Save button is not involved. Saved orders and bills keep the tax they were made with.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { selectCls } from "../../components/Billing/billingStyles";
import Select from "../../components/common/Select";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { btnPrimary, btnSecondary } from "./LaundryCommon";

// "" = nothing picked yet (the services do not share one active tax), "none" = no tax.
const currentChoice = (state: LaundryAny): string => {
  if (state.mode === "none") return "none";
  if (state.mode === "tax" && state.taxes.some((t: LaundryAny) => t.id === state.tax_id)) return String(state.tax_id);
  return "";
};

export default function LaundryServiceTax() {
  const [state, setState] = useState<LaundryAny>(null);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const loaded = (value: LaundryAny) => { setState(value); setChoice(currentChoice(value)); setConfirming(false); };

  useEffect(() => {
    laundryApi.serviceTax().then(loaded).catch(() => setFailed(true));
  }, []);

  const apply = async () => {
    setBusy(true);
    try {
      const result = await laundryApi.applyServiceTax(choice === "none" ? null : Number(choice));
      loaded(result);
      toast.success(`${result.label}: ${result.changed} item(s) changed. New orders only.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not change the tax."));
    } finally {
      setBusy(false);
    }
  };

  const chosen = choice === "none" ? "No tax" : state?.taxes.find((t: LaundryAny) => String(t.id) === choice)?.label;
  const canApply = !!state && state.items > 0 && choice !== "" && choice !== currentChoice(state);

  return (
    <div className="space-y-2 py-3">
      <div>
        <p className="text-sm font-medium text-slate-800">Tax on all laundry services</p>
        <p className="text-xs text-slate-500">Covers services, add-ons and the minimum charge. New orders only: saved orders and bills keep their tax.</p>
      </div>
      {failed ? <p className="text-xs text-red-600">Could not load the current tax. Reload the page.</p> : null}
      {!failed && !state ? <p className="text-xs text-slate-500">Loading…</p> : null}
      {state ? (
        <>
          <p className="text-xs text-slate-600">Now: <span className="font-semibold">{state.label}</span> ({state.items} items)</p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-72">
              <Select className={selectCls} aria-label="Tax on all laundry services" value={choice}
                onChange={(e) => { setChoice(e.target.value); setConfirming(false); }}>
                <option value="" disabled>Choose a tax</option>
                <option value="none">No tax</option>
                {state.taxes.map((t: LaundryAny) => <option key={t.id} value={String(t.id)}>{t.label}</option>)}
              </Select>
            </div>
            <button type="button" className={btnSecondary} disabled={!canApply || busy || confirming} onClick={() => setConfirming(true)}>
              Apply to all services
            </button>
            <Link className="text-xs font-semibold text-[#0146AD] hover:underline" to="/creation/tax-tax-models">Tax Master</Link>
          </div>
          {confirming ? (
            <div role="group" aria-label="Confirm tax change" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="text-sm text-slate-800">
                Change <span className="font-semibold">{state.label}</span> to <span className="font-semibold">{chosen}</span> on {state.items} items?
                Any different tax on single items is replaced.
              </p>
              {choice === "none" ? <p className="text-xs text-amber-800">A shop registered for GST or VAT normally has to charge tax. Check with your accountant first.</p> : null}
              <div className="flex gap-2">
                <button type="button" className={btnPrimary} disabled={busy} onClick={() => void apply()}>Yes, apply</button>
                <button type="button" className={btnSecondary} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
